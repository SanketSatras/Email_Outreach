import nodemailer from 'nodemailer';
import { google } from 'googleapis';

/**
 * Replace placeholders like {{company}}, {{name}}, {{country}} with contact details.
 */
export const interpolateTemplate = (text, contact) => {
  if (!text) return '';
  return text
    .replace(/\{\{company\}\}/gi, contact.companyName || '')
    .replace(/\{\{name\}\}/gi, contact.contactPerson || '')
    .replace(/\{\{country\}\}/gi, contact.country || '')
    .replace(/\{\{email\}\}/gi, contact.email || '')
    .replace(/\{\{category\}\}/gi, contact.category || '')
    .replace(/\{\{website\}\}/gi, contact.website || '');
};

/**
 * Initialize mail transport based on user preferences.
 * Supports standard SMTP or Gmail OAuth2.
 */
export const getMailTransport = async (user) => {
  const settings = user.smtpSettings;
  const oAuthTokens = user.googleTokens;

  // 1. Check if OAuth2 is available & configured
  if (oAuthTokens && oAuthTokens.refreshToken) {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/auth/google/callback'
    );

    oauth2Client.setCredentials({
      refresh_token: oAuthTokens.refreshToken
    });

    const accessTokenRes = await oauth2Client.getAccessToken();
    const accessToken = accessTokenRes.token;

    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user: user.email,
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        refreshToken: oAuthTokens.refreshToken,
        accessToken
      }
    });
  }

  // 2. Fall back to user-configured SMTP
  if (settings && settings.host && settings.user && settings.pass) {
    return nodemailer.createTransport({
      host: settings.host,
      port: settings.port || 587,
      secure: settings.secure || false, // true for 465, false for other ports
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      auth: {
        user: settings.user,
        pass: settings.pass
      }
    });
  }

  // 3. Fall back to global Gmail App Password configured in .env
  if (process.env.GMAIL_USER && process.env.GMAIL_USER !== 'your_gmail_address@gmail.com' && process.env.GMAIL_APP_PASSWORD && process.env.GMAIL_APP_PASSWORD !== 'your_16_char_app_password') {
    return nodemailer.createTransport({
      service: 'gmail',
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD
      }
    });
  }

  // 4. Development mode fallback: simulate sending so local testing & demo outreach queues don't hang
  if (process.env.NODE_ENV === 'development' || !process.env.NODE_ENV) {
    console.log('[EmailService] SMTP credentials not set. Using simulated mailer for development testing...');
    return nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
      buffer: true
    });
  }

  throw new Error('Email configuration missing. Configure SMTP or connect your Google Account in Settings.');
};

/**
 * Send email logic
 */
export const sendEmail = async ({ transport, from, to, subject, html, attachments }) => {
  const mailOptions = {
    from,
    to,
    subject,
    html,
    attachments: attachments?.map(att => ({
      filename: att.filename,
      path: att.path // Relative or absolute path on disk
    }))
  };

  return transport.sendMail(mailOptions);
};
