import EmailLog from '../models/EmailLog.js';
import Contact from '../models/Contact.js';
import User from '../models/User.js';
import EmailTracking from '../models/EmailTracking.js';
import { getMailTransport, sendEmail, interpolateTemplate } from '../services/emailService.js';
import { processEmailLog } from '../services/scheduler.js';
import ActivityLog from '../models/ActivityLog.js';
import { BadRequestError, NotFoundError } from '../middleware/errorHandler.js';

/**
 * Get email logs with pagination and full tracking details
 */
export const getEmailLogs = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status = '', search = '' } = req.query;

    const query = { userId: req.user.id };
    if (status) query.status = status;
    
    if (search) {
      query.$or = [
        { subject: { $regex: search, $options: 'i' } },
        { body: { $regex: search, $options: 'i' } }
      ];
    }

    const count = await EmailLog.countDocuments(query);
    const logs = await EmailLog.find(query)
      .populate('contactId', 'companyName email contactPerson leadScore leadStatus country')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Fetch tracking records corresponding to these logs or contacts
    const logIds = logs.map(l => l._id);
    const logIdStrings = logIds.map(id => id.toString());
    const trackingRecords = await EmailTracking.find({ 
      $or: [
        { emailLogId: { $in: logIds } },
        { emailLogId: { $in: logIdStrings } }
      ]
    });

    const leadIds = logs.map(l => l.contactId?._id).filter(Boolean);
    const leadIdStrings = leadIds.map(id => id.toString());
    const leadTrackings = await EmailTracking.find({ 
      $or: [
        { leadId: { $in: leadIds } },
        { leadId: { $in: leadIdStrings } }
      ]
    });

    const trackingMap = {};
    trackingRecords.forEach(t => {
      if (t.emailLogId) {
        trackingMap[t.emailLogId.toString()] = t;
      }
    });

    leadTrackings.forEach(t => {
      if (t.leadId) {
        const key = `lead_${t.leadId.toString()}`;
        if (!trackingMap[key] || t.opened) {
          trackingMap[key] = t;
        }
      }
    });

    const logsWithTracking = logs.map(l => {
      const obj = l.toObject();
      const tr = trackingMap[l._id.toString()] || trackingMap[`lead_${l.contactId?._id?.toString()}`];
      if (tr) {
        obj.tracking = {
          opened: tr.opened || false,
          openCount: tr.openCount || 0,
          firstOpenedAt: tr.firstOpenedAt || null,
          lastOpenedAt: tr.lastOpenedAt || null,
          ipAddress: tr.ipAddress || '',
          country: tr.country || 'Unknown',
          city: tr.city || 'Unknown',
          region: tr.region || 'Unknown',
          browser: tr.browser || 'Unknown',
          operatingSystem: tr.operatingSystem || 'Unknown',
          deviceType: tr.deviceType || 'Desktop'
        };
      } else {
        obj.tracking = {
          opened: false,
          openCount: 0,
          firstOpenedAt: null,
          lastOpenedAt: null,
          ipAddress: '',
          country: 'Unknown',
          city: 'Unknown',
          region: 'Unknown',
          browser: 'Unknown',
          operatingSystem: 'Unknown',
          deviceType: 'Desktop'
        };
      }
      return obj;
    });

    res.status(200).json({
      success: true,
      logs: logsWithTracking,
      pagination: {
        total: count,
        pages: Math.ceil(count / limit),
        currentPage: Number(page),
        limit: Number(limit)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Send a Test Email
 */
export const sendTestEmail = async (req, res, next) => {
  try {
    const { toEmail } = req.body;
    if (!toEmail) {
      return next(new BadRequestError('Destination test email address is required.'));
    }

    const user = await User.findById(req.user.id);
    const transport = await getMailTransport(user);
    const fromAddress = user.smtpSettings?.user || user.email;

    await sendEmail({
      transport,
      from: fromAddress,
      to: toEmail,
      subject: 'Global Buyer Outreach - Connection Test',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #2563EB;">Connection Configured Successfully!</h2>
          <p>Hello <strong>${user.username}</strong>,</p>
          <p>This is a test email confirming that your email configuration (SMTP/Google OAuth2) for the <strong>Global Buyer Outreach Automation System</strong> is fully verified and functional.</p>
          <p style="font-size: 12px; color: #64748b; margin-top: 20px;">Sent at: ${new Date().toLocaleString()}</p>
        </div>
      `
    });

    res.status(200).json({
      success: true,
      message: `Test email successfully dispatched to ${toEmail}`
    });
  } catch (error) {
    next(new BadRequestError(`Test email sending failed: ${error.message}`));
  }
};

/**
 * Dispatch Individual Email immediately or save as draft
 */
export const sendIndividualEmail = async (req, res, next) => {
  try {
    const { contactId, subject, body, status = 'Pending' } = req.body;
    const files = req.files || [];

    if (!contactId || !subject || !body) {
      return next(new BadRequestError('Recipient, Subject, and Body are required.'));
    }

    const contact = await Contact.findOne({ _id: contactId, userId: req.user.id });
    if (!contact) {
      return next(new NotFoundError('Recipient contact not found.'));
    }

    const attachments = files.map(f => ({
      filename: f.originalname,
      path: f.path,
      mimetype: f.mimetype
    }));

    const log = await EmailLog.create({
      userId: req.user.id,
      contactId,
      subject,
      body,
      attachments,
      status: status === 'Draft' ? 'Draft' : 'Pending'
    });

    if (status !== 'Draft') {
      // Process right away
      await processEmailLog(log);
    }

    res.status(201).json({ success: true, log });
  } catch (error) {
    next(error);
  }
};

/**
 * Dispatch Bulk Email Campaign
 */
export const sendBulkEmail = async (req, res, next) => {
  try {
    let { contactIds, templateId, subject, body, scheduledFor } = req.body;
    const files = req.files || [];

    // FormData sends a single value as a string, not an array — normalize it
    if (typeof contactIds === 'string') contactIds = [contactIds];

    if (!contactIds || !Array.isArray(contactIds) || contactIds.length === 0) {
      return next(new BadRequestError('Recipients list is required.'));
    }

    if (!templateId && (!subject || !body)) {
      return next(new BadRequestError('Specify a template or provide subject and body.'));
    }

    const attachments = files.map(f => ({
      filename: f.originalname,
      path: f.path,
      mimetype: f.mimetype
    }));

    const isScheduled = !!scheduledFor;
    const scheduledDate = isScheduled ? new Date(scheduledFor) : null;

    // Deduplicate contacts by recipient email address to prevent multiple emails to the same address
    const uniqueContactIds = [...new Set(contactIds)];
    const contacts = await Contact.find({ _id: { $in: uniqueContactIds }, userId: req.user.id });
    
    const uniqueContactsByEmail = [];
    const seenEmails = new Set();
    for (const c of contacts) {
      const emailLower = c.email ? c.email.toLowerCase().trim() : '';
      if (emailLower && !seenEmails.has(emailLower)) {
        seenEmails.add(emailLower);
        uniqueContactsByEmail.push(c);
      }
    }

    const logsCreated = [];

    for (const contact of uniqueContactsByEmail) {
      const log = await EmailLog.create({
        userId: req.user.id,
        contactId: contact._id,
        templateId: templateId || null,
        subject: subject || '',
        body: body || '',
        attachments,
        status: isScheduled ? 'Scheduled' : 'Pending',
        scheduledFor: scheduledDate
      });
      logsCreated.push(log);
    }

    await ActivityLog.create({
      userId: req.user.id,
      action: isScheduled ? 'CAMPAIGN_SCHEDULED' : 'CAMPAIGN_STARTED',
      details: `${isScheduled ? 'Scheduled' : 'Started'} campaign targeting ${contactIds.length} contact(s)`
    });

    // If not scheduled, dispatch them in the background (non-blocking)
    if (!isScheduled) {
      // Async process
      (async () => {
        try {
          console.log(`[Campaign Queue] Starting processing of ${logsCreated.length} emails...`);
          for (const log of logsCreated) {
            // Polite delay (e.g. 800ms) to simulate server sending rates and prevent triggers
            await new Promise(resolve => setTimeout(resolve, 800));
            await processEmailLog(log);
          }
          console.log(`[Campaign Queue] Campaign processing completed.`);
        } catch (queueErr) {
          console.error(`[Campaign Queue] Error in background email processing:`, queueErr.message);
        }
      })();
    }

    res.status(200).json({
      success: true,
      message: isScheduled 
        ? `Successfully scheduled ${logsCreated.length} emails.` 
        : `Campaign initiated. Dispatching ${logsCreated.length} emails in background.`,
      logsCount: logsCreated.length
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Retry Failed Email Delivery
 */
export const retryFailedEmail = async (req, res, next) => {
  try {
    const { id } = req.params;
    const log = await EmailLog.findOne({ _id: id, userId: req.user.id, status: 'Failed' });

    if (!log) {
      return next(new NotFoundError('Failed email log record not found.'));
    }

    log.status = 'Pending';
    await log.save();

    // Trigger process
    const result = await processEmailLog(log);

    if (result) {
      res.status(200).json({ success: true, message: 'Email redelivered successfully.', log });
    } else {
      res.status(400).json({ success: false, message: 'Redelivery attempt failed.', error: log.error });
    }
  } catch (error) {
    next(error);
  }
};

/**
 * Reset any stuck 'Processing' logs back to 'Pending'
 */
export const clearStuckLogs = async (req, res, next) => {
  try {
    const result = await EmailLog.updateMany(
      { userId: req.user.id, status: 'Processing' },
      { status: 'Pending' }
    );
    res.status(200).json({ success: true, message: `Reset ${result.modifiedCount} stuck log(s) to Pending.` });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete Email Log
 */
export const deleteLog = async (req, res, next) => {
  try {
    const { id } = req.params;
    const log = await EmailLog.findOneAndDelete({ _id: id, userId: req.user.id });

    if (!log) {
      return next(new NotFoundError('Log record not found.'));
    }

    res.status(200).json({ success: true, message: 'Log record deleted.' });
  } catch (error) {
    next(error);
  }
};
