const { neon } = require('@neondatabase/serverless');

module.exports = async function handler(req, res) {
  const databaseUrl = process.env.POSTGRES_URL || process.env.DATABASE_URL;
  let databaseConnected = false;
  let databaseError = null;

  if (databaseUrl) {
    try {
      const sql = neon(databaseUrl);
      const result = await sql`SELECT 1 AS ok`;
      databaseConnected = result?.[0]?.ok === 1;
    } catch (error) {
      databaseError = error.message;
      console.error('Database health check failed:', error.message);
    }
  }

  return res.status(200).json({
    service: 'SecureWave Telegram Bot',
    configured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_WEBHOOK_SECRET),
    adminReviewConfigured: Boolean(process.env.ADMIN_CHAT_ID && process.env.ADMIN_USER_ID),
    rollyPayConfigured: Boolean(process.env.ROLLYPAY_API_KEY && process.env.ROLLYPAY_SIGNING_SECRET),
    databaseConfigured: Boolean(databaseUrl),
    databaseConnected,
    databaseError: databaseError ? 'Connection failed' : undefined,
    paymentTestMode: String(process.env.ROLLYPAY_TEST_MODE || 'true').toLowerCase() !== 'false',
    appUrl: process.env.WEB_APP_URL || 'https://securewave-vpn-site.vercel.app',
  });
};
