import * as cheerio from 'cheerio';

const JUNK_DOMAINS = [
  'example.com', 'domain.com', 'email.com', 'sentry.io', 'wixpress.com', 'schema.org',
  'yoursite.com', 'yourdomain.com', 'facebook.com', 'instagram.com', 'twitter.com',
  'google.com', 'sentry-cdn.com', 'gravatar.com'
];

const ASSET_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.css', '.js', '.woff', '.woff2', '.pdf', '.eps'];

/**
 * Extracts clean, public, verified email addresses from raw HTML / cheerio document.
 */
export const extractEmailsFromHtml = (html) => {
  if (!html || typeof html !== 'string') return [];

  const emails = new Set();
  const $ = cheerio.load(html);

  // 1. Extract from mailto: hrefs
  $('a[href^="mailto:"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href) {
      const email = href.replace(/^mailto:/i, '').split('?')[0].trim();
      if (email) emails.add(email.toLowerCase());
    }
  });

  // 2. Extract from raw page text and HTML
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(?:com|net|org|edu|gov|io|co|biz|info|me|us|de|uk|ca|au|in|fr|eu|app|agency|center|studio|clinic|[a-zA-Z]{2,4})\b/gi;
  
  const textContent = $.text();
  const matches = (html.match(emailRegex) || []).concat(textContent.match(emailRegex) || []);

  matches.forEach(m => {
    const cleaned = m.toLowerCase().replace(/[\.\,\;\:\>\<\)\s]+$/, '').trim();
    emails.add(cleaned);
  });

  // Filter out invalid/junk emails
  return Array.from(emails).filter(email => {
    if (email.length < 6 || email.length > 80) return false;
    const parts = email.split('@');
    if (parts.length !== 2) return false;

    const [user, domain] = parts;
    if (!user || !domain) return false;

    // Check junk domain list
    if (JUNK_DOMAINS.some(j => domain.includes(j))) return false;

    // Check asset file extensions
    if (ASSET_EXTENSIONS.some(ext => domain.endsWith(ext))) return false;

    return true;
  });
};

/**
 * Extracts public phone numbers from HTML.
 */
export const extractPhonesFromHtml = (html) => {
  if (!html || typeof html !== 'string') return [];

  const phones = new Set();
  const $ = cheerio.load(html);

  // 1. Extract from tel: hrefs
  $('a[href^="tel:"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href) {
      const phone = href.replace(/^tel:/i, '').trim();
      if (phone && phone.length >= 7) phones.add(phone);
    }
  });

  // 2. Extract with regex
  const phoneRegex = /(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
  const textContent = $.text();
  const matches = textContent.match(phoneRegex) || [];

  matches.forEach(m => {
    const cleaned = m.trim();
    if (cleaned.length >= 10 && cleaned.length <= 20) {
      phones.add(cleaned);
    }
  });

  return Array.from(phones).slice(0, 3);
};
