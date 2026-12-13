const APP_URL = process.env.WEB_APP_URL || 'https://securewave-vpn-site.vercel.app';
const SUPPORT_USERNAME = String(process.env.SUPPORT_USERNAME || 'dodoaef').replace(/^@/, '').trim() || 'dodoaef';

function apiUrl(token, method) {
  return `https://api.telegram.org/bot${token}/${method}`;
}

async function telegram(token, method, payload) {
  const response = await fetch(apiUrl(token, method), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.description || `Telegram API ${method} failed`);
  return data.result;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function mainKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '🚀 Открыть SecureWave', web_app: { url: APP_URL } }],
      [
        { text: '💎 Тарифы', callback_data: 'plans' },
        { text: '🛡 О сервисе', callback_data: 'about' },
      ],
      [
        { text: '🎬 TikTok-бонусы', callback_data: 'referral' },
        { text: '❓ FAQ', callback_data: 'faq' },
      ],
      [{ text: '📄 Политика (внеш.)', url: 'https://telegra.ph/Politika-konfidencialnosti-12-07-89' }, { text: '📑 Соглашение (внеш.)', url: 'https://telegra.ph/Polzovatelskoe-soglashenie-12-07-64' }],
      [{ text: '✉️ Поддержка', url: `https://t.me/${SUPPORT_USERNAME}` }],
    ],
  };
}

const backKeyboard = {
  inline_keyboard: [[{ text: '⬅️ Главное меню', callback_data: 'home' }]],
};

async function sendMessage(token, chatId, text, replyMarkup = mainKeyboard()) {
  return telegram(token, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    reply_markup: replyMarkup,
  });
}

async function answerCallback(token, callbackId, text = '') {
  return telegram(token, 'answerCallbackQuery', {
    callback_query_id: callbackId,
    text: text || undefined,
    show_alert: false,
  });
}

function isTikTokUrl(text) {
  return /https?:\/\/(?:www\.)?tiktok\.com\/|https?:\/\/vm\.tiktok\.com\//i.test(text || '');
}

async function onMessage(token, message) {
  const chatId = message.chat.id;
  const text = (message.text || '').trim();
  const user = message.from || {};

  if (text.startsWith('/start')) {
    const name = escapeHtml(user.first_name || 'друг');
    return sendMessage(token, chatId,
      `Привет, ${name}! 👋\n\nЭто <b>SecureWave</b> — твой центр управления VPN-сервисом. Здесь можно посмотреть тарифы, узнать о возможностях, открыть сайт прямо в Telegram и отправить TikTok-видео на проверку бонуса.\n\nДокументы по ссылкам ниже — внешние материалы, предоставленные администрацией; их применимость к SecureWave необходимо проверить.\n\nВыбери действие ниже:`,
      mainKeyboard());
  }

  if (text === '/myid') {
    return sendMessage(token, chatId,
      `Твой Telegram user ID: <code>${user.id}</code>\nChat ID: <code>${chatId}</code>\n\nДля личного бота обычно оба значения совпадают.`,
      backKeyboard);
  }

  if (text === '/help') {
    return sendMessage(token, chatId,
      '<b>Команды SecureWave</b>\n/start — главное меню\n/plans — тарифы\n/referral — TikTok-бонусы\n/faq — частые вопросы\n/site — открыть сайт\n/myid — показать твой Telegram ID',
      mainKeyboard());
  }

  if (text === '/plans') return showSection(token, chatId, 'plans');
  if (text === '/referral') return showSection(token, chatId, 'referral');
  if (text === '/faq') return showSection(token, chatId, 'faq');
  if (text === '/site') {
    return sendMessage(token, chatId, 'Открой полную версию SecureWave прямо в Telegram:', {
      inline_keyboard: [[{ text: '🚀 Открыть SecureWave', web_app: { url: APP_URL } }]],
    });
  }

  if (isTikTokUrl(text)) {
    const adminChatId = process.env.ADMIN_CHAT_ID;
    if (!adminChatId) {
      return sendMessage(token, chatId,
        'Приём заявок на TikTok-бонус ещё не настроен. Администратору нужно добавить ADMIN_CHAT_ID в переменные проекта Vercel. Пока можешь посмотреть правила программы в разделе «TikTok-бонусы».',
        backKeyboard);
    }

    const displayName = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Без имени';
    const username = user.username ? `@${escapeHtml(user.username)}` : 'не указан';
    const adminText = [
      '🎬 <b>Новая заявка SecureWave TikTok</b>',
      `От: ${escapeHtml(displayName)} (${username})`,
      `Telegram ID: <code>${user.id}</code>`,
      `Ссылка: ${escapeHtml(text)}`,
      '',
      'Проверь, что это отдельное публичное рекламное видео SecureWave и на нём 10 000+ просмотров.',
    ].join('\n');

    await sendMessage(token, adminChatId, adminText, {
      inline_keyboard: [[
        { text: '✅ Подтвердить (месяц вручную)', callback_data: `approve:${user.id}` },
        { text: '❌ Отклонить', callback_data: `reject:${user.id}` },
      ]],
    });
    return sendMessage(token, chatId,
      '✅ Ссылка отправлена администратору на проверку. После проверки он сообщит результат.\n\nВажно: подтверждение в боте пока не продлевает VPN автоматически — администратору нужно вручную начислить месяц в панели VPN.',
      backKeyboard);
  }

  return sendMessage(token, chatId,
    'Я пока не распознал команду. Используй кнопки меню или отправь публичную ссылку на TikTok-видео для проверки бонуса.',
    mainKeyboard());
}

async function showSection(token, chatId, section) {
  const pages = {
    plans: {
      text: '<b>💎 Тарифы SecureWave</b>\n\n<b>Free — 0 ₽</b>\nДля знакомства с сервисом.\n\n<b>Plus — 299 ₽/мес.</b>\nДо 5 устройств, высокая скорость, серверы в разных странах.\n\n<b>Pro — 599 ₽/мес.</b>\nДо 10 устройств, максимальная скорость и расширенная поддержка.\n\n<i>Это демонстрационные тарифы из макета сайта. Реальная оплата и выдача VPN-доступа пока не подключены.</i>',
      keyboard: { inline_keyboard: [[{ text: '🚀 Открыть тарифы на сайте', web_app: { url: `${APP_URL}#pricing` } }], ...backKeyboard.inline_keyboard] },
    },
    about: {
      text: '<b>🛡 О SecureWave</b>\n\nSecureWave — концепт VPN-сервиса с тёмным современным интерфейсом. Планируемые возможности: защищённое соединение, выбор серверов, поддержка нескольких устройств и помощь пользователям.\n\nЧтобы сервис реально подключал VPN, нужны серверная инфраструктура, панель управления пользователями и механизм выдачи конфигураций.',
      keyboard: backKeyboard,
    },
    referral: {
      text: '<b>🎬 TikTok-бонусы</b>\n\nЗа каждое отдельное публичное рекламное видео о SecureWave, которое набрало <b>10 000 просмотров или больше</b>, полагается <b>1 бесплатный месяц</b>.\n\n1. Опубликуй отдельное видео в TikTok.\n2. Убедись, что видео публичное и набрало 10 000+ просмотров.\n3. Отправь ссылку сюда через кнопку ниже.\n4. Администратор проверит заявку.\n\nБонус пока начисляется администратором вручную: автоматическая выдача VPN-подписки ещё не подключена.',
      keyboard: { inline_keyboard: [[{ text: '📨 Отправить TikTok-ссылку', callback_data: 'submit_video' }], ...backKeyboard.inline_keyboard] },
    },
    faq: {
      text: '<b>❓ Частые вопросы</b>\n\n<b>Что делает VPN?</b>\nVPN создаёт защищённый туннель между устройством и VPN-сервером. Реальная защита зависит от корректно настроенной инфраструктуры.\n\n<b>Можно ли пользоваться на нескольких устройствах?</b>\nЛимиты в макете: Plus — до 5, Pro — до 10 устройств.\n\n<b>Как получить бонус?</b>\nОтправь публичную ссылку на отдельное видео TikTok с 10 000+ просмотров.\n\n<b>Можно ли уже купить подписку?</b>\nНет. Платёжная система и выдача VPN-доступа ещё не подключены.',
      keyboard: backKeyboard,
    },
    support: {
      text: `Нужна помощь? Напиши в поддержку: <a href="https://t.me/${SUPPORT_USERNAME}">@${escapeHtml(SUPPORT_USERNAME)}</a>`,
      keyboard: {
        inline_keyboard: [
          [{ text: '✉️ Написать в поддержку', url: `https://t.me/${SUPPORT_USERNAME}` }],
          ...backKeyboard.inline_keyboard,
        ],
      },
    },
    submit_video: {
      text: '📨 Отправь следующим сообщением публичную ссылку на TikTok-видео.\n\nКаждое отдельное рекламное видео должно набрать не менее 10 000 просмотров.',
      keyboard: backKeyboard,
    },
  };
  const page = pages[section] || pages.faq;
  return sendMessage(token, chatId, page.text, page.keyboard);
}

async function onCallback(token, query) {
  const data = query.data || '';
  const fromId = String(query.from.id);
  const adminUserId = process.env.ADMIN_USER_ID;

  if (data.startsWith('approve:') || data.startsWith('reject:')) {
    if (!adminUserId || fromId !== String(adminUserId)) {
      return answerCallback(token, query.id, 'Эта кнопка доступна только администратору.');
    }
    const [action, targetUserId] = data.split(':');
    await answerCallback(token, query.id, action === 'approve' ? 'Заявка подтверждена' : 'Заявка отклонена');
    if (action === 'approve') {
      await sendMessage(token, targetUserId,
        '✅ Администратор подтвердил твоё TikTok-видео. За это видео полагается 1 бесплатный месяц. Администратор должен вручную продлить срок в VPN-панели — автоматическое начисление пока не подключено.',
        backKeyboard);
      return telegram(token, 'sendMessage', {
        chat_id: query.message.chat.id,
        text: 'Подтверждено. Не забудь вручную начислить 1 месяц в панели VPN.',
        reply_to_message_id: query.message.message_id,
      });
    }
    await sendMessage(token, targetUserId,
      'К сожалению, видео не прошло проверку. Проверь, что это отдельное публичное рекламное видео SecureWave и на нём не менее 10 000 просмотров.');
    return telegram(token, 'sendMessage', {
      chat_id: query.message.chat.id,
      text: 'Заявка отклонена.',
      reply_to_message_id: query.message.message_id,
    });
  }

  await answerCallback(token, query.id);
  const chatId = query.message.chat.id;
  if (data === 'home') {
    return sendMessage(token, chatId, 'Главное меню SecureWave. Что будем делать?', mainKeyboard());
  }
  return showSection(token, chatId, data);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret) return res.status(503).json({ ok: false, error: 'Bot is not configured' });
  if (req.headers['x-telegram-bot-api-secret-token'] !== secret) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }

  try {
    const update = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (update?.message) await onMessage(token, update.message);
    if (update?.callback_query) await onCallback(token, update.callback_query);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Telegram webhook error:', error.message);
    // Return 200 to avoid an endless Telegram retry loop for one malformed update.
    return res.status(200).json({ ok: false });
  }
};
