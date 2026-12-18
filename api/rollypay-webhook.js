const crypto = require('crypto');
const { neon } = require('@neondatabase/serverless');

function database() {
  const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Postgres database is not connected.');
  return neon(connectionString);
}

async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS securewave_orders (
    order_id TEXT PRIMARY KEY,
    payment_id TEXT UNIQUE,
    user_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    currency TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'created',
    is_test BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at TIMESTAMPTZ,
    notified_at TIMESTAMPTZ,
    notified_status TEXT
  )`;
  await sql`ALTER TABLE securewave_orders ADD COLUMN IF NOT EXISTS notified_status TEXT`;
  await sql`CREATE TABLE IF NOT EXISTS securewave_subscriptions (
    user_id TEXT PRIMARY KEY,
    plan_id TEXT NOT NULL,
    duration_days INTEGER NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
}

function verifySignature(rawBody, timestamp, signature, signingSecret) {
  if (!rawBody || !timestamp || !signature || !signingSecret) return false;
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return false;
  const timestampSeconds = seconds > 1e12 ? Math.floor(seconds / 1000) : seconds;
  // Accept legitimate provider retries for up to 24 hours, but reject old replays.
  if (Math.abs(Date.now() / 1000 - timestampSeconds) > 24 * 60 * 60) return false;

  const expected = crypto
    .createHmac('sha256', signingSecret)
    .update(String(timestamp) + '.' + rawBody)
    .digest('hex');

  const expectedBuffer = Buffer.from(expected, 'hex');
  let receivedBuffer;
  try {
    receivedBuffer = Buffer.from(String(signature), 'hex');
  } catch {
    return false;
  }
  return expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (typeof req.body === 'string') return req.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024) throw new Error('Webhook body is too large.');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function sendTelegramMessage(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('Telegram bot token is not configured.');
  const response = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.description || 'Telegram notification failed.');
}

function moneyEquals(left, right) {
  const a = Number(left);
  const b = Number(right);
  return Number.isFinite(a) && Number.isFinite(b) && Math.round(a * 100) === Math.round(b * 100);
}

async function getProviderPayment(event) {
  const apiKey = process.env.ROLLYPAY_API_KEY;
  if (!apiKey) throw new Error('ROLLYPAY_API_KEY is not configured.');
  const response = await fetch(
    'https://rollypay.io/api/v1/payments/' + encodeURIComponent(event.payment_id),
    {
      headers: {
        'X-API-Key': apiKey,
        'X-Nonce': crypto.randomUUID(),
      },
    },
  );
  const payment = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payment.message || payment.error || 'Could not verify payment with RollyPay.');
  return payment;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).send('Method not allowed');

  const signingSecret = process.env.ROLLYPAY_SIGNING_SECRET;
  if (!signingSecret || !process.env.ROLLYPAY_API_KEY) {
    return res.status(503).send('RollyPay is not configured');
  }

  try {
    const rawBody = await readRawBody(req);
    const timestamp = req.headers['x-timestamp'];
    const signature = req.headers['x-signature'];
    if (!verifySignature(rawBody, timestamp, signature, signingSecret)) {
      return res.status(403).send('Invalid signature');
    }

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return res.status(400).send('Invalid JSON');
    }

    const eventType = String(event.event_type || '');
    const status = String(event.status || '');
    if (eventType === 'payment.created' || eventType === 'payment.underpaid') {
      return res.status(200).send('OK');
    }

    const supported = new Set([
      'payment.paid',
      'payment.canceled',
      'payment.expired',
      'payment.chargeback',
      'payment.refunded',
      'refund_request.completed',
    ]);
    if (!supported.has(eventType) || !event.payment_id || !event.order_id) {
      return res.status(200).send('Ignored');
    }

    const sql = database();
    await ensureSchema(sql);

    const orders = await sql`SELECT * FROM securewave_orders WHERE order_id = ${String(event.order_id)} LIMIT 1`;
    const order = orders[0];
    if (!order) return res.status(404).send('Unknown order');
    if (String(order.payment_id || '') !== String(event.payment_id)) {
      return res.status(403).send('Payment does not match order');
    }
    if (!moneyEquals(order.amount, event.amount) ||
        String(order.currency) !== String(event.currency || 'RUB') ||
        Boolean(order.is_test) !== (event.test === true)) {
      return res.status(403).send('Payment details do not match order');
    }

    // Independently ask RollyPay for the current payment state.
    const providerPayment = await getProviderPayment(event);
    const providerCurrency = providerPayment.payment_currency || providerPayment.currency || 'RUB';
    if (String(providerPayment.payment_id || '') !== String(event.payment_id) ||
        String(providerPayment.order_id || '') !== String(event.order_id) ||
        String(providerPayment.status || '') !== status ||
        !moneyEquals(providerPayment.amount, order.amount) ||
        String(providerCurrency) !== String(order.currency)) {
      return res.status(403).send('Provider payment verification failed');
    }

    if (status === 'paid' && eventType === 'payment.paid') {
      if (order.is_test) {
        await sql`UPDATE securewave_orders
          SET status = 'paid_test', paid_at = COALESCE(paid_at, NOW())
          WHERE order_id = ${order.order_id} AND payment_id = ${event.payment_id}
            AND status NOT IN ('paid_test', 'paid', 'refunded', 'chargeback')`;
      } else {
        // This single statement marks an order paid and extends the user's term atomically.
        await sql`WITH paid_order AS (
          UPDATE securewave_orders
          SET status = 'paid', paid_at = COALESCE(paid_at, NOW())
          WHERE order_id = ${order.order_id}
            AND payment_id = ${event.payment_id}
            AND status IN ('creating', 'created', 'pending', 'processing', 'expired', 'canceled')
          RETURNING user_id, plan_id, duration_days
        ),
        extended AS (
          INSERT INTO securewave_subscriptions
            (user_id, plan_id, duration_days, expires_at, updated_at)
          SELECT user_id, plan_id, duration_days,
            NOW() + make_interval(days => duration_days), NOW()
          FROM paid_order
          ON CONFLICT (user_id) DO UPDATE SET
            plan_id = EXCLUDED.plan_id,
            duration_days = EXCLUDED.duration_days,
            expires_at = GREATEST(securewave_subscriptions.expires_at, NOW())
              + make_interval(days => EXCLUDED.duration_days),
            updated_at = NOW()
          RETURNING user_id
        )
        SELECT user_id FROM extended`;
      }
    } else if (['canceled', 'expired', 'refunded', 'chargeback'].includes(status)) {
      await sql`UPDATE securewave_orders
        SET status = ${status}
        WHERE order_id = ${order.order_id} AND payment_id = ${event.payment_id}
          AND status NOT IN ('refunded', 'chargeback')`;
    } else {
      return res.status(200).send('No action');
    }

    const latestRows = await sql`SELECT * FROM securewave_orders WHERE order_id = ${order.order_id} LIMIT 1`;
    const latest = latestRows[0];
    if (latest && latest.notified_status !== latest.status) {
      let message;
      if (latest.status === 'paid_test') {
        message = '<b>SECUREWAVE · ТЕСТОВАЯ ОПЛАТА ПОДТВЕРЖДЕНА</b>\n\nТестовый платёж прошёл. Реальные деньги не списаны, VPN-подписка не активирована. Это проверка связи с RollyPay.';
      } else if (latest.status === 'paid') {
        const subscriptions = await sql`SELECT expires_at FROM securewave_subscriptions WHERE user_id = ${latest.user_id} LIMIT 1`;
        const expiry = subscriptions[0]?.expires_at
          ? new Date(subscriptions[0].expires_at).toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })
          : 'обновлён';
        message = '<b>SECUREWAVE · ОПЛАТА ПОДТВЕРЖДЕНА</b>\n\nТариф: <b>' +
          String(latest.plan_id).toUpperCase() + '</b>\nСумма: <b>' +
          Number(latest.amount).toFixed(2) + ' ₽</b>\nПодписка учтена до: <b>' + expiry +
          '</b>\n\n<i>Автоматическая выдача VPN-конфигурации пока не подключена. Для активации доступа обратитесь в поддержку.</i>';
      } else if (latest.status === 'refunded' || latest.status === 'chargeback') {
        message = '<b>SECUREWAVE · ИЗМЕНЕНИЕ СТАТУСА ПЛАТЕЖА</b>\n\nПо заказу <code>' +
          String(latest.order_id) + '</code> получен статус <b>' + latest.status +
          '</b>. Напишите в поддержку для уточнения дальнейших действий: @' +
          String(process.env.SUPPORT_USERNAME || 'dodoaef').replace(/^@/, '') + '.';
      } else {
        message = '<b>SECUREWAVE · ПЛАТЁЖ НЕ ЗАВЕРШЁН</b>\n\nСтатус заказа: <b>' +
          latest.status + '</b>. Вы можете вернуться в бота и создать новый счёт.';
      }
      await sendTelegramMessage(latest.user_id, message);
      await sql`UPDATE securewave_orders SET notified_at = NOW(), notified_status = ${latest.status}
        WHERE order_id = ${latest.order_id} AND notified_status IS DISTINCT FROM ${latest.status}`;
    }

    return res.status(200).send('OK');
  } catch (error) {
    console.error('RollyPay webhook error:', error.message);
    return res.status(500).send('Webhook processing failed');
  }
};

module.exports.config = { api: { bodyParser: false } };
