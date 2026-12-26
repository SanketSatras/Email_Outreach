import EmailTracking from '../models/EmailTracking.js';
import Contact from '../models/Contact.js';
import EmailLog from '../models/EmailLog.js';
import { 
  getTransparentPixelBuffer, 
  extractClientIp, 
  parseLocationFromIp, 
  parseUserAgent 
} from '../utils/trackingUtil.js';
import { calculateAndUpdateLeadScore } from '../services/leadScoringService.js';
import { emitEmailOpened } from '../utils/socket.js';
import { scheduleClusterDumpSave } from '../config/db.js';

/**
 * GET /api/tracking/open/:token.png
 * Public pixel tracking endpoint
 */
export const trackEmailOpen = async (req, res) => {
  // Always set non-caching headers for transparent pixel
  res.set({
    'Content-Type': 'image/png',
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
    'Pragma': 'no-cache',
    'Expires': '0',
    'Surrogate-Control': 'no-store'
  });

  const { token } = req.params;
  const rawToken = token ? token.replace(/\.png$/i, '') : '';

  // Fast response return of transparent PNG buffer
  const pixelBuffer = getTransparentPixelBuffer();

  if (!rawToken) {
    return res.status(200).send(pixelBuffer);
  }

  // Non-blocking processing of tracking event
  (async () => {
    try {
      const trackingRecord = await EmailTracking.findOne({ trackingToken: rawToken });

      if (trackingRecord) {
        const ipAddress = extractClientIp(req);
        const { country, region, city } = parseLocationFromIp(ipAddress);
        const { browser, operatingSystem, deviceType } = parseUserAgent(req.headers['user-agent']);
        const now = new Date();

        // Update tracking document
        const isFirstOpen = !trackingRecord.opened || !trackingRecord.firstOpenedAt;

        trackingRecord.opened = true;
        trackingRecord.openCount += 1;
        if (isFirstOpen) {
          trackingRecord.firstOpenedAt = now;
        }
        trackingRecord.lastOpenedAt = now;
        trackingRecord.ipAddress = ipAddress;
        trackingRecord.country = country;
        trackingRecord.region = region;
        trackingRecord.city = city;
        trackingRecord.browser = browser;
        trackingRecord.operatingSystem = operatingSystem;
        trackingRecord.deviceType = deviceType;
        trackingRecord.userAgent = req.headers['user-agent'] || '';

        await trackingRecord.save();
        scheduleClusterDumpSave();

        // Recalculate lead score
        const updatedScore = await calculateAndUpdateLeadScore(trackingRecord.leadId);

        // Fetch contact details for live socket notification
        const contact = await Contact.findById(trackingRecord.leadId);

        // Broadcast live websocket event
        const notificationPayload = {
          trackingId: trackingRecord._id,
          leadId: trackingRecord.leadId,
          company: contact?.companyName || trackingRecord.company || 'Lead Company',
          recipientEmail: trackingRecord.recipientEmail,
          country,
          city,
          browser,
          operatingSystem,
          deviceType,
          openedAt: now.toISOString(),
          openCount: trackingRecord.openCount,
          leadScore: updatedScore?.score || contact?.leadScore || 20,
          leadStatus: updatedScore?.status || contact?.leadStatus || 'Warm'
        };

        emitEmailOpened(notificationPayload);
        console.log(`[EmailTracking] Open recorded for ${trackingRecord.recipientEmail} (${country}, ${browser})`);
      }
    } catch (err) {
      console.error('[EmailTracking] Exception during pixel tracking execution:', err.message);
    }
  })();

  // Synchronously send image buffer immediately
  return res.status(200).send(pixelBuffer);
};
