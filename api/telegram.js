const APP_URL = process.env.WEB_APP_URL || 'https://securewave-vpn-site.vercel.app';
const SUPPORT_USERNAME = String(process.env.SUPPORT_USERNAME || 'dodoaef').replace(/^@/, '').trim() || 'dodoaef';
const PRIVACY_URL = 'https://telegra.ph/Politika-konfidencialnosti-12-07-89';
const AGREEMENT_URL = 'https://telegra.ph/Polzovatelskoe-soglashenie-12-07-64';

function apiUrl(token, method) {
  return 'https://api.telegram.org/bot' + token + '/' + method;
}

async function telegram(token, method, payload) {
  const response = await fetch(apiUrl(token, method), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.description || ('Telegram API ' + method + ' failed'));
  return data.result;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function linkButton(label, callback) {
  return '<tg-button type="callback_data" style="link" data="' + callback + '">' + label + '</tg-button>';
}

function backButton() {
  return '<tg-button-row align="center">' + linkButton('← ГЛАВНОЕ МЕНЮ', 'home') + '</tg-button-row>';
}

function homeHtml(firstName = '') {
  const greeting = firstName ? ', ' + firstName : '';
  return [
    '<h2>SECUREWAVE</h2>',
    '<p><i>PRIVATE NETWORK EXPERIENCE</i></p>',
    '<blockquote>Приватность. Свобода. Контроль.<br>Цифровое пространство, где всё под рукой.</blockquote>',
    '<hr/>',
    '<h4>ВАШЕ ПРОСТРАНСТВО' + escapeHtml(greeting) + '</h4>',
    '<p>Управляйте знакомством с сервисом, изучайте тарифы и получайте помощь — прямо в Telegram.</p>',
    '<tg-button-row align="center"><tg-button type="web_app" url="' + APP_URL + '">ОТКРЫТЬ SECUREWAVE ↗</tg-button></tg-button-row>',
    '<tg-button-row>' + linkButton('01 · ТАРИФЫ', 'plans') + linkButton('02 · О СЕРВИСЕ', 'about') + '</tg-button-row>',
    '<tg-button-row>' + linkButton('03 · TIKTOK', 'referral') + linkButton('04 · FAQ', 'faq') + '</tg-button-row>',
    '<tg-button-row>' + linkButton('05 · ДОКУМЕНТЫ', 'documents') + linkButton('06 · ПОДДЕРЖКА', 'support') + '</tg-button-row>',
    '<hr/>',
    '<footer>SecureWave · Официальный бот сервиса<br>Тарифы и функции в текущей версии демонстрационные. Оплата и автоматическая выдача VPN-доступа пока не подключены.</footer>',
  ].join('\\n');
}

function pageHtml(section) {
  const pages = {
    plans: [
      '<h2>ТАРИФЫ</h2>',
      '<p><i>Выберите подходящий формат использования.</i></p>',
      '<hr/>',
      '<h3>01 · START</h3>',
      '<p><b>199 ₽ / месяц</b><br/>1 устройство · базовые возможности · знакомство с сервисом.</p>',
      '<h3>02 · PLUS</h3>',
      '<p><b>349 ₽ / месяц</b><br/>До 5 устройств · оптимальный вариант на каждый день.</p>',
      '<h3>03 · PRO</h3>',
      '<p><b>599 ₽ / месяц</b><br/>До 10 устройств · расширенные возможности.</p>',
      '<blockquote>Цены и состав тарифов на сайте — демонстрационные. Покупка, платёжная обработка и выдача VPN-доступа ещё не активированы.</blockquote>',
      '<tg-button-row align="center"><tg-button type="web_app" url="' + APP_URL + '#pricing">СМОТРЕТЬ НА САЙТЕ ↗</tg-button></tg-button-row>',
      backButton(),
    ].join('\\n'),
    about: [
      '<h2>О SECUREWAVE</h2>',
      '<p><i>Privacy first. Simple by design.</i></p>',
      '<hr/>',
      '<p>SecureWave — проект VPN-сервиса с фокусом на приватность, понятный интерфейс и удобное управление.</p>',
      '<h4>КОНЦЕПЦИЯ</h4>',
      '<p>• Единый центр управления<br/>• Несколько вариантов подписки<br/>• Поддержка пользователей<br/>• Доступ к сервису через Telegram Mini App</p>',
      '<blockquote>Реальная VPN-инфраструктура, подключение серверов и автоматическая выдача конфигураций пока не запущены.</blockquote>',
      backButton(),
    ].join('\\n'),
    referral: [
      '<h2>TIKTOK · CREATOR PROGRAM</h2>',
      '<p><i>Создавай контент о SecureWave и получай бонусы.</i></p>',
      '<hr/>',
      '<h3>+ 1 МЕСЯЦ</h3>',
      '<p>За каждое отдельное публичное рекламное видео о SecureWave, набравшее <b>10 000+ просмотров</b>, предусмотрен один бесплатный месяц.</p>',
      '<h4>КАК УЧАСТВОВАТЬ</h4>',
      '<p><b>01</b> Опубликуй отдельное видео о SecureWave.<br/><b>02</b> Собери не менее 10 000 просмотров.<br/><b>03</b> Отправь публичную ссылку боту.<br/><b>04</b> Дождись проверки администратора.</p>',
      '<blockquote>Проверка и начисление бонуса выполняются вручную. Автоматическое продление VPN-подписки пока не подключено.</blockquote>',
      '<tg-button-row align="center">' + linkButton('ОТПРАВИТЬ ВИДЕО ↗', 'submit_video') + '</tg-button-row>',
      backButton(),
    ].join('\\n'),
    faq: [
      '<h2>ЦЕНТР ПОМОЩИ</h2>',
      '<p><i>Коротко о главном.</i></p>',
      '<hr/>',
      '<h4>ЧТО ТАКОЕ VPN?</h4>',
      '<p>VPN создаёт защищённый туннель между устройством и VPN-сервером. Уровень защиты зависит от корректно настроенной инфраструктуры.</p>',
      '<h4>СКОЛЬКО УСТРОЙСТВ МОЖНО ПОДКЛЮЧИТЬ?</h4>',
      '<p>В демонстрационных тарифах: Start — 1, Plus — до 5, Pro — до 10 устройств.</p>',
      '<h4>МОЖНО ЛИ УЖЕ ОПЛАТИТЬ ПОДПИСКУ?</h4>',
      '<p>Пока нет. Платёжная система и автоматическая выдача VPN-доступа не подключены.</p>',
      '<h4>ГДЕ ПОЛУЧИТЬ ПОМОЩЬ?</h4>',
      '<p>Напишите в <a href="https://t.me/' + SUPPORT_USERNAME + '">@' + escapeHtml(SUPPORT_USERNAME) + '</a>.</p>',
      backButton(),
    ].join('\\n'),
    documents: [
      '<h2>ДОКУМЕНТЫ</h2>',
      '<p><i>Материалы, предоставленные администрацией.</i></p>',
      '<hr/>',
      '<p><b>01 · Политика конфиденциальности</b><br/><a href="' + PRIVACY_URL + '">Открыть документ ↗</a></p>',
      '<p><b>02 · Пользовательское соглашение</b><br/><a href="' + AGREEMENT_URL + '">Открыть документ ↗</a></p>',
      '<blockquote>Это внешние документы. Их содержание и соответствие деятельности SecureWave необходимо проверить перед использованием.</blockquote>',
      backButton(),
    ].join('\\n'),
    support: [
      '<h2>ПОДДЕРЖКА</h2>',
      '<p><i>Мы на связи.</i></p>',
      '<hr/>',
      '<p>По вопросам работы бота и проекта напишите в службу поддержки.</p>',
      '<tg-button-row align="center"><tg-button type="url" url="https://t.me/' + SUPPORT_USERNAME + '">НАПИСАТЬ @' + escapeHtml(SUPPORT_USERNAME) + ' ↗</tg-button></tg-button-row>',
      backButton(),
    ].join('\\n'),
    submit_video: [
      '<h2>ОТПРАВКА ВИДЕО</h2>',
      '<p>Пришлите следующим сообщением <b>публичную ссылку на TikTok</b>.</p>',
      '<p>Проверьте, что видео посвящено SecureWave и набрало не менее 10 000 просмотров.</p>',
      '<blockquote>Заявка будет отправлена администратору на ручную проверку.</blockquote>',
      backButton(),
    ].join('\\n'),
    site: [
      '<h2>SECUREWAVE MINI APP</h2>',
      '<p>Откройте интерфейс сервиса прямо внутри Telegram.</p>',
      '<tg-button-row align="center"><tg-button type="web_app" url="' + APP_URL + '">ЗАПУСТИТЬ ПРИЛОЖЕНИЕ ↗</tg-button></tg-button-row>',
      backButton(),
    ].join('\\n'),
  };
  return pages[section] || pages.faq;
}

async function sendPremiumMessage(token, chatId, html) {
  return telegram(token, 'sendRichMessage', {
    chat_id: chatId,
    rich_message: { html },
    disable_notification: false,
  });
}

async function editPremiumMessage(token, chatId, messageId, html) {
  try {
    return await telegram(token, 'editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      rich_message: { html },
    });
  } catch (error) {
    if (/message is not modified/i.test(error.message || '')) return null;
    throw error;
  }
}

async function sendBasicMessage(token, chatId, text, replyMarkup) {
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
    const name = escapeHtml(user.first_name || '');
    return sendPremiumMessage(token, chatId, homeHtml(name));
  }

  if (text === '/myid') {
    return sendBasicMessage(token, chatId,
      '<b>Ваш Telegram ID</b>\\n\\nUser ID: <code>' + user.id + '</code>\\nChat ID: <code>' + chatId + '</code>',
      { inline_keyboard: [[{ text: '← Главное меню', callback_data: 'home' }]] });
  }

  if (text === '/help') {
    return sendPremiumMessage(token, chatId, [
      '<h2>КОМАНДЫ SECUREWAVE</h2>',
      '<p><code>/start</code> — главное меню<br/><code>/plans</code> — тарифы<br/><code>/referral</code> — TikTok-бонусы<br/><code>/faq</code> — центр помощи<br/><code>/site</code> — открыть Mini App<br/><code>/myid</code> — ваш Telegram ID</p>',
      backButton(),
    ].join('\\n'));
  }

  if (text === '/plans') return sendPremiumMessage(token, chatId, pageHtml('plans'));
  if (text === '/referral') return sendPremiumMessage(token, chatId, pageHtml('referral'));
  if (text === '/faq') return sendPremiumMessage(token, chatId, pageHtml('faq'));
  if (text === '/site') return sendPremiumMessage(token, chatId, pageHtml('site'));

  if (isTikTokUrl(text)) {
    const adminChatId = process.env.ADMIN_CHAT_ID;
    if (!adminChatId) {
      return sendPremiumMessage(token, chatId, [
        '<h2>ПРИЁМ ЗАЯВОК</h2>',
        '<p>Отправка заявок временно не настроена. Попробуйте позже или обратитесь в <a href="https://t.me/' + SUPPORT_USERNAME + '">поддержку</a>.</p>',
        backButton(),
      ].join('\\n'));
    }

    const displayName = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Без имени';
    const username = user.username ? '@' + escapeHtml(user.username) : 'не указан';
    const adminText = [
      '<b>НОВАЯ ЗАЯВКА · SECUREWAVE</b>',
      '',
      '<b>Автор:</b> ' + escapeHtml(displayName) + ' (' + username + ')',
      '<b>Telegram ID:</b> <code>' + user.id + '</code>',
      '<b>Видео:</b> ' + escapeHtml(text),
      '',
      '<i>Проверьте, что ролик публичный, посвящён SecureWave и набрал 10 000+ просмотров.</i>',
    ].join('\\n');

    await sendBasicMessage(token, adminChatId, adminText, {
      inline_keyboard: [[
        { text: 'Подтвердить', callback_data: 'approve:' + user.id, style: 'success' },
        { text: 'Отклонить', callback_data: 'reject:' + user.id, style: 'danger' },
      ]],
    });

    return sendPremiumMessage(token, chatId, [
      '<h2>ЗАЯВКА ПРИНЯТА</h2>',
      '<blockquote>Ссылка отправлена администратору на проверку.</blockquote>',
      '<p>После проверки вы получите уведомление. Начисление месяца пока выполняется вручную.</p>',
      backButton(),
    ].join('\\n'));
  }

  return sendPremiumMessage(token, chatId, [
    '<h2>SECUREWAVE</h2>',
    '<p>Не удалось распознать команду.</p>',
    '<p>Используйте меню ниже или отправьте публичную ссылку на TikTok-видео для проверки бонуса.</p>',
    backButton(),
  ].join('\\n'));
}

async function onCallback(token, query) {
  const data = query.data || '';
  const fromId = String(query.from.id);
  const adminUserId = process.env.ADMIN_USER_ID;

  if (data.startsWith('approve:') || data.startsWith('reject:')) {
    if (!adminUserId || fromId !== String(adminUserId)) {
      return answerCallback(token, query.id, 'Эта кнопка доступна только администратору.');
    }
    const parts = data.split(':');
    const action = parts[0];
    const targetUserId = parts[1];

    await answerCallback(token, query.id, action === 'approve' ? 'Заявка подтверждена' : 'Заявка отклонена');
    if (action === 'approve') {
      await sendPremiumMessage(token, targetUserId, [
        '<h2>ВИДЕО ПОДТВЕРЖДЕНО</h2>',
        '<blockquote>Ваша заявка прошла проверку.</blockquote>',
        '<p>За видео полагается один бесплатный месяц. Администратор должен вручную продлить срок в VPN-панели.</p>',
        backButton(),
      ].join('\\n'));
      return sendBasicMessage(token, query.message.chat.id,
        '<b>Заявка подтверждена.</b> Не забудьте вручную начислить 1 месяц в панели VPN.',
        { inline_keyboard: [] });
    }

    await sendPremiumMessage(token, targetUserId, [
      '<h2>РЕЗУЛЬТАТ ПРОВЕРКИ</h2>',
      '<p>К сожалению, видео не прошло проверку. Убедитесь, что оно публичное, посвящено SecureWave и набрало не менее 10 000 просмотров.</p>',
      backButton(),
    ].join('\\n'));
    return sendBasicMessage(token, query.message.chat.id,
      '<b>Заявка отклонена.</b>',
      { inline_keyboard: [] });
  }

  await answerCallback(token, query.id);
  const chatId = query.message.chat.id;
  const messageId = query.message.message_id;
  if (data === 'home') {
    return editPremiumMessage(token, chatId, messageId, homeHtml());
  }
  return editPremiumMessage(token, chatId, messageId, pageHtml(data));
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
