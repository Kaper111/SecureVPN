const APP_URL = process.env.WEB_APP_URL || 'https://securewave-vpn-site.vercel.app';

async function callTelegram(token, method, payload) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!result.ok) throw new Error(`${method}: ${result.description || 'Telegram API error'}`);
  return result.result;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Use POST' });
  const setupSecret = process.env.SETUP_SECRET;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!setupSecret || !token || !webhookSecret) {
    return res.status(503).json({ ok: false, error: 'Set SETUP_SECRET, TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET in Vercel first.' });
  }
  if (req.headers.authorization !== `Bearer ${setupSecret}`) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  try {
    const me = await callTelegram(token, 'getMe', {});
    const webhook = await callTelegram(token, 'setWebhook', {
      url: `${APP_URL}/api/telegram`,
      secret_token: webhookSecret,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false,
    });
    await callTelegram(token, 'setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'Открыть SecureWave',
        web_app: { url: APP_URL },
      },
    });
    await callTelegram(token, 'setMyCommands', {
      commands: [
        { command: 'start', description: 'Главное меню SecureWave' },
        { command: 'plans', description: 'Посмотреть тарифы' },
        { command: 'referral', description: 'TikTok-бонусы' },
        { command: 'faq', description: 'Частые вопросы' },
        { command: 'site', description: 'Открыть сайт внутри Telegram' },
        { command: 'myid', description: 'Показать мой Telegram ID' },
        { command: 'help', description: 'Список команд' },
      ],
    });
    await callTelegram(token, 'setMyDescription', {
      description: 'SecureWave — VPN-сервис: тарифы, сайт внутри Telegram, FAQ и TikTok-бонусы за отдельные видео от 10 000 просмотров.',
    });
    return res.status(200).json({
      ok: true,
      bot: `@${me.username}`,
      webhook: `${APP_URL}/api/telegram`,
      miniApp: APP_URL,
      menuButton: 'configured',
    });
  } catch (error) {
    console.error('Telegram setup error:', error.message);
    return res.status(502).json({ ok: false, error: error.message });
  }
};
