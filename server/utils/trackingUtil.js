import crypto from 'crypto';
import geoip from 'geoip-lite';
import { UAParser } from 'ua-parser-js';

// Base64 string representation of 1x1 transparent PNG
const TRANSPARENT_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSU5EUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

/**
 * Generate cryptographically secure tracking token
 */
export const generateTrackingToken = () => {
  return crypto.randomBytes(24).toString('hex');
};

/**
 * Return 1x1 transparent PNG buffer
 */
export const getTransparentPixelBuffer = () => {
  return TRANSPARENT_PNG_BUFFER;
};

/**
 * Extract client IP address from request headers with cloud proxy fallback
 */
export const extractClientIp = (req) => {
  let ip = req.headers['x-forwarded-for'] || 
           req.headers['x-real-ip'] || 
           req.socket?.remoteAddress || 
           req.connection?.remoteAddress || 
           '';
           
  if (typeof ip === 'string' && ip.includes(',')) {
    ip = ip.split(',')[0].trim();
  }
  
  // Normalize IPv6 localhost
  if (ip === '::1' || ip === '::ffff:127.0.0.1') {
    ip = '127.0.0.1';
  }
  
  return ip;
};

/**
 * Geolocation parser using geoip-lite
 */
export const parseLocationFromIp = (ip) => {
  if (!ip || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return {
      country: 'USA',
      region: 'California',
      city: 'San Francisco'
    };
  }

  const geo = geoip.lookup(ip);
  if (!geo) {
    return {
      country: 'Unknown',
      region: 'Unknown',
      city: 'Unknown'
    };
  }

  return {
    country: geo.country || 'Unknown',
    region: geo.region || 'Unknown',
    city: geo.city || 'Unknown'
  };
};

/**
 * Parse browser, OS, and device type from User-Agent header
 */
export const parseUserAgent = (userAgentString = '') => {
  const parser = new UAParser(userAgentString);
  const result = parser.getResult();

  const browser = result.browser.name ? `${result.browser.name} ${result.browser.major || ''}`.trim() : 'Unknown Browser';
  const operatingSystem = result.os.name ? `${result.os.name} ${result.os.version || ''}`.trim() : 'Unknown OS';
  
  let deviceType = 'Desktop';
  if (result.device.type) {
    deviceType = result.device.type.charAt(0).toUpperCase() + result.device.type.slice(1);
  } else if (/mobile/i.test(userAgentString)) {
    deviceType = 'Mobile';
  } else if (/tablet|ipad/i.test(userAgentString)) {
    deviceType = 'Tablet';
  }

  return {
    browser,
    operatingSystem,
    deviceType
  };
};

/**
 * Inject invisible tracking pixel into HTML body before ending </body> or at the end
 */
export const injectTrackingPixel = (html, token, baseUrl) => {
  if (!html || !token) return html || '';
  
  const host = baseUrl || process.env.TRACKING_DOMAIN || process.env.APP_URL || process.env.FRONTEND_URL || 'http://localhost:5000';
  const cleanHost = host.trim().replace(/\/$/, '');
  const pixelUrl = `${cleanHost}/api/tracking/open/${token}.png`;
  const pixelTag = `<img src="${pixelUrl}" width="1" height="1" style="display:none !important; min-height:1px !important; min-width:1px !important; border:0 !important; margin:0 !important; padding:0 !important;" alt="" />`;

  if (html.includes('</body>')) {
    return html.replace('</body>', `${pixelTag}</body>`);
  }
  return `${html}${pixelTag}`;
};
