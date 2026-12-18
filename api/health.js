module.exports = function handler(req, res) {
  return res.status(200).json({
    service: 'SecureWave Telegram Bot',
    configured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_WEBHOOK_SECRET),
    adminReviewConfigured: Boolean(process.env.ADMIN_CHAT_ID && process.env.ADMIN_USER_ID),
    rollyPayConfigured: Boolean(process.env.ROLLYPAY_API_KEY && process.env.ROLLYPAY_SIGNING_SECRET),
    databaseConfigured: Boolean(process.env.POSTGRES_URL || process.env.DATABASE_URL),
    paymentTestMode: String(process.env.ROLLYPAY_TEST_MODE || 'true').toLowerCase() !== 'false',
    appUrl: process.env.WEB_APP_URL || 'https://securewave-vpn-site.vercel.app',
  });
};
