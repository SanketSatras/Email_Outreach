import cron from 'node-cron';
import EmailLog from '../models/EmailLog.js';
import User from '../models/User.js';
import Contact from '../models/Contact.js';
import EmailTracking from '../models/EmailTracking.js';
import { getMailTransport, sendEmail, interpolateTemplate } from './emailService.js';
import { generateTrackingToken, injectTrackingPixel } from '../utils/trackingUtil.js';
import { scheduleClusterDumpSave } from '../config/db.js';

/**
 * Sends a single pending/scheduled email log
 */
export const processEmailLog = async (log) => {
  try {
    // Atomically claim the log if it's pending/scheduled/failed to prevent double dispatch by background job & scheduler cron
    const claimedLog = await EmailLog.findOneAndUpdate(
      { _id: log._id, status: { $in: ['Pending', 'Scheduled', 'Failed'] } },
      { status: 'Processing' },
      { new: true }
    );

    if (!claimedLog) {
      // Already claimed or processed by another task
      return false;
    }

    const user = await User.findById(claimedLog.userId);
    const contact = await Contact.findById(claimedLog.contactId);

    if (!user) throw new Error('User account not found');
    if (!contact) throw new Error('Recipient contact not found');

    // Create dynamic content (in case variables need last-minute evaluation)
    const personalHtml = interpolateTemplate(claimedLog.body, contact);
    const personalSubject = interpolateTemplate(claimedLog.subject, contact);

    // Generate cryptographically secure tracking token and inject pixel
    const trackingToken = generateTrackingToken();
    claimedLog.trackingToken = trackingToken;

    // Pre-create EmailTracking document
    await EmailTracking.create({
      leadId: contact._id,
      campaignId: claimedLog.templateId || null,
      emailLogId: claimedLog._id,
      trackingToken,
      recipientEmail: contact.email,
      company: contact.companyName || ''
    });

    // Inject invisible pixel tag
    const pixelHtml = injectTrackingPixel(personalHtml, trackingToken);

    const transport = await getMailTransport(user);
    const fromAddress = user.smtpSettings?.user || user.email;

    await sendEmail({
      transport,
      from: fromAddress,
      to: contact.email,
      subject: personalSubject,
      html: pixelHtml,
      attachments: claimedLog.attachments
    });

    claimedLog.status = 'Sent';
    claimedLog.sentAt = new Date();
    claimedLog.error = '';
    await claimedLog.save();

    // Automatically transition contact status from 'Active' to 'Contacted' upon first email sent
    if (contact.status === 'Active') {
      contact.status = 'Contacted';
    }
    await contact.save();
    scheduleClusterDumpSave();

    console.log(`Successfully dispatched email to ${contact.email}`);
    return true;
  } catch (err) {
    console.error(`Failed to send email ID ${log._id}:`, err.message);
    const currentCount = log.retryCount || 0;
    const finalStatus = currentCount >= 2 ? 'Permanently_Failed' : 'Failed';
    await EmailLog.findByIdAndUpdate(log._id, {
      status: finalStatus,
      error: err.message,
      $inc: { retryCount: 1 }
    });
    return false;
  }
};

/**
 * Start the background jobs
 */
export const initScheduler = () => {
  const checkAndProcessEmails = async () => {
    try {
      const now = new Date();
      const pendingOrScheduled = await EmailLog.find({
        $or: [
          { status: 'Pending' },
          { status: 'Scheduled', scheduledFor: { $lte: now } }
        ]
      });

      if (pendingOrScheduled.length > 0) {
        console.log(`[Scheduler] Found ${pendingOrScheduled.length} pending/scheduled email(s) due for dispatch. Processing...`);
        for (const log of pendingOrScheduled) {
          await processEmailLog(log);
          // 1 second throttle delay to prevent SMTP server ECONNRESET / rate-limit drops
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      }
    } catch (error) {
      console.error('[Scheduler] Error processing pending/scheduled emails:', error.message);
    }
  };

  // Reset any orphan 'Processing' emails from unexpected server restart/crash back to 'Pending'
  EmailLog.updateMany({ status: 'Processing' }, { status: 'Pending' })
    .then((res) => {
      if (res.modifiedCount > 0) {
        console.log(`[Scheduler] Recovered ${res.modifiedCount} stuck 'Processing' email(s) back to 'Pending'.`);
      }
    })
    .catch((err) => console.error('[Scheduler] Failed to reset stuck emails:', err.message));

  // Run check immediately when server starts
  checkAndProcessEmails();

  // Check every 30 seconds for new pending or scheduled emails
  cron.schedule('*/30 * * * * *', checkAndProcessEmails);

  // Check every hour to retry failed emails (up to 3 attempts)
  cron.schedule('0 * * * *', async () => {
    console.log('[Scheduler] Executing hourly retry for failed outreach campaigns...');
    try {
      const failedEmails = await EmailLog.find({ status: 'Failed', retryCount: { $lt: 3 } }).limit(10);
      for (const log of failedEmails) {
        console.log(`[Scheduler] Retrying email delivery for log: ${log._id} (Retry count: ${log.retryCount || 0})`);
        await processEmailLog(log);
      }
    } catch (err) {
      console.error('[Scheduler] Error in retry cron:', err.message);
    }
  });

  console.log('[Scheduler] Background email dispatch and retry service active.');
};
