module.exports = function handler(req, res) {
  return res.status(200).json({
    service: 'SecureWave Telegram Bot',
    configured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_WEBHOOK_SECRET),
    adminReviewConfigured: Boolean(process.env.ADMIN_CHAT_ID && process.env.ADMIN_USER_ID),
    appUrl: process.env.WEB_APP_URL || 'https://securewave-vpn-site.vercel.app',
  });
};
