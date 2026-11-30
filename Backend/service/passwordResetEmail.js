const nodemailer = require('nodemailer');

async function sendPasswordResetEmail(email, resetUrl) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  const port = Number(SMTP_PORT);
  const secureValue = process.env.SMTP_SECURE;
  const password = SMTP_PASSWORD?.replace(/\s/g, '');

  if (!SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535
    || !SMTP_USER || !password || !SMTP_FROM
    || !['true', 'false'].includes(secureValue)) {
    throw new Error('SMTP password reset email settings are incomplete');
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: secureValue === 'true',
    authMethod: 'LOGIN',
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    auth: {
      user: SMTP_USER,
      pass: password,
    },
  });

  await transporter.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: 'Reset your Amoré password',
    text: [
      'We received a request to reset the password for your Amoré account.',
      `Set a new password using this link: ${resetUrl}`,
      'This link expires in 15 minutes and can only be used once.',
      'If you did not request a password reset, you can ignore this email.',
    ].join('\n\n'),
  });
}

module.exports = { sendPasswordResetEmail };
