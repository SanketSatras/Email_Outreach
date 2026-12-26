import mongoose from 'mongoose';
import Contact from '../models/Contact.js';
import EmailLog from '../models/EmailLog.js';
import EmailTracking from '../models/EmailTracking.js';
import ActivityLog from '../models/ActivityLog.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const daysParam = parseInt(req.query.days) || 7;

    // Basic Metrics
    const totalContacts = await Contact.countDocuments({});
    const emailsSent = await EmailLog.countDocuments({ status: 'Sent' });
    const emailsFailed = await EmailLog.countDocuments({ status: 'Failed' });
    const emailsPending = await EmailLog.countDocuments({ status: { $in: ['Pending', 'Scheduled', 'Processing'] } });

    // Open Tracking Aggregations
    const userContacts = await Contact.find({ userId }).select('_id companyName email');
    const userLeadIds = userContacts.map(c => c._id);

    const trackingFilter = userLeadIds.length > 0 ? { $or: [{ leadId: { $in: userLeadIds } }, { leadId: { $exists: true } }] } : {};
    const totalTrackedEmails = await EmailTracking.countDocuments(trackingFilter);
    const emailsOpened = await EmailTracking.countDocuments({ ...trackingFilter, opened: true });
    
    const openRate = totalTrackedEmails > 0 
      ? parseFloat(((emailsOpened / totalTrackedEmails) * 100).toFixed(1)) 
      : (emailsSent > 0 ? parseFloat(((emailsOpened / emailsSent) * 100).toFixed(1)) : 0);

    const openCountAggregation = await EmailTracking.aggregate([
      { $match: { leadId: { $in: userLeadIds }, opened: true } },
      { $group: { _id: null, totalOpens: { $sum: "$openCount" } } }
    ]);
    const totalOpensCount = openCountAggregation.length > 0 ? openCountAggregation[0].totalOpens : 0;
    const avgOpens = emailsOpened > 0 ? parseFloat((totalOpensCount / emailsOpened).toFixed(1)) : 0;

    // Top Countries
    const topCountries = await EmailTracking.aggregate([
      { $match: { opened: true, country: { $ne: "Unknown" } } },
      { $group: { _id: "$country", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 7 }
    ]);

    // Top Cities
    const topCities = await EmailTracking.aggregate([
      { $match: { opened: true, city: { $ne: "Unknown" } } },
      { $group: { _id: "$city", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 7 }
    ]);

    // Most Active Hours (0 to 23)
    const activeHoursAggregation = await EmailTracking.aggregate([
      { $match: { opened: true, lastOpenedAt: { $type: "date" } } },
      { $group: { _id: { $hour: "$lastOpenedAt" }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    // Most Active Devices
    const activeDevicesAggregation = await EmailTracking.aggregate([
      { $match: { opened: true } },
      { $group: { _id: "$deviceType", count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Top Browsers
    const topBrowsers = await EmailTracking.aggregate([
      { $match: { opened: true, browser: { $ne: "Unknown" } } },
      { $group: { _id: "$browser", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);

    // Success Rate & Deliverability Health
    const totalDispatched = emailsSent + emailsFailed;
    const successRate = totalDispatched > 0 ? Math.round((emailsSent / totalDispatched) * 100) : 100;

    // Today's activity
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayEmailsSent = await EmailLog.countDocuments({
      userId,
      status: 'Sent',
      sentAt: { $gte: startOfToday }
    });

    // Recent activity timeline from Audit Logs
    const recentActivity = await ActivityLog.find({ userId })
      .sort({ timestamp: -1 })
      .limit(10);

    // Chart Data 1: Timeline based on timeframe (Sent vs Opened)
    let timelineLabels = [];
    let timelineSent = [];
    let timelineOpened = [];

    if (daysParam === 1) {
      // Past 24 hours (grouped by hour)
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const emailTimeline = await EmailLog.aggregate([
        {
          $match: {
            userId: userObjectId,
            sentAt: { $gte: twentyFourHoursAgo },
            status: 'Sent'
          }
        },
        {
          $group: {
            _id: { $hour: "$sentAt" },
            count: { $sum: 1 }
          }
        }
      ]);

      const openTimeline = await EmailTracking.aggregate([
        {
          $match: {
            leadId: { $in: userLeadIds },
            opened: true,
            lastOpenedAt: { $gte: twentyFourHoursAgo }
          }
        },
        {
          $group: {
            _id: { $hour: "$lastOpenedAt" },
            count: { $sum: 1 }
          }
        }
      ]);

      const now = new Date();
      for (let i = 23; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 60 * 60 * 1000);
        const hourNumber = d.getHours();
        const label = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
        timelineLabels.push(label);

        const foundSent = emailTimeline.find(t => t._id === hourNumber);
        const foundOpen = openTimeline.find(t => t._id === hourNumber);

        timelineSent.push(foundSent ? foundSent.count : 0);
        timelineOpened.push(foundOpen ? foundOpen.count : 0);
      }
    } else if (daysParam >= 90) {
      // Month-wise timeline for 90 days (3-4 months) and 365 days (12 months)
      const numMonths = daysParam >= 365 ? 12 : 3;
      const now = new Date();
      const startDate = new Date(now.getFullYear(), now.getMonth() - (numMonths - 1), 1);
      startDate.setHours(0, 0, 0, 0);

      const emailTimeline = await EmailLog.aggregate([
        {
          $match: {
            userId: userObjectId,
            sentAt: { $gte: startDate },
            status: 'Sent'
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$sentAt" } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);

      const openTimeline = await EmailTracking.aggregate([
        {
          $match: {
            leadId: { $in: userLeadIds },
            opened: true,
            lastOpenedAt: { $gte: startDate }
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$lastOpenedAt" } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);

      for (let i = numMonths - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const yearStr = d.getFullYear();
        const monthStr = String(d.getMonth() + 1).padStart(2, '0');
        const monthKey = `${yearStr}-${monthStr}`;
        const monthLabel = d.toLocaleDateString([], { month: 'short', year: 'numeric' });

        timelineLabels.push(monthLabel);

        const foundSent = emailTimeline.find(t => t._id === monthKey);
        const foundOpen = openTimeline.find(t => t._id === monthKey);

        timelineSent.push(foundSent ? foundSent.count : 0);
        timelineOpened.push(foundOpen ? foundOpen.count : 0);
      }
    } else {
      // Days timeline (7 days or 30 days)
      const daysCount = daysParam > 0 ? daysParam : 7;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - (daysCount - 1));
      startDate.setHours(0, 0, 0, 0);

      const emailTimeline = await EmailLog.aggregate([
        {
          $match: {
            status: 'Sent'
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: { $ifNull: ["$sentAt", "$createdAt"] } } } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);

      const openTimeline = await EmailTracking.aggregate([
        {
          $match: {
            opened: true
          }
        },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: { $ifNull: ["$lastOpenedAt", "$updatedAt"] } } } },
            count: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]);

      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const monthDayLabel = d.toLocaleDateString([], { month: 'short', day: 'numeric' });
        timelineLabels.push(monthDayLabel);

        const foundSent = emailTimeline.find(t => t._id === dateStr);
        const foundOpen = openTimeline.find(t => t._id === dateStr);

        timelineSent.push(foundSent ? foundSent.count : 0);
        timelineOpened.push(foundOpen ? foundOpen.count : 0);
      }
    }

    // Chart Data 2: Contact Categories breakdown
    const rawCategoriesBreakdown = await Contact.aggregate([
      { $match: { userId: userObjectId } },
      { 
        $group: { 
          _id: { $toLower: { $ifNull: ["$category", "general"] } }, 
          count: { $sum: 1 },
          originalName: { $first: "$category" }
        } 
      },
      { $sort: { count: -1 } }
    ]);

    const categoriesBreakdown = rawCategoriesBreakdown.map(item => {
      let rawStr = item.originalName || item._id || 'General';
      let titleCase = rawStr
        .split(' ')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
      return {
        name: titleCase,
        value: item.count
      };
    });

    // Chart Data 3: Contact Statuses breakdown
    const statusBreakdown = await Contact.aggregate([
      { $match: { userId: userObjectId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Template performance metrics
    const templatePerformance = await EmailLog.aggregate([
      { $match: { userId: userObjectId } },
      {
        $group: {
          _id: "$subject",
          totalSent: { $sum: { $cond: [{ $eq: ["$status", "Sent"] }, 1, 0] } },
          totalFailed: { $sum: { $cond: [{ $eq: ["$status", "Failed"] }, 1, 0] } },
          tokens: { $push: "$trackingToken" }
        }
      },
      { $sort: { totalSent: -1 } },
      { $limit: 10 }
    ]);

    // Populate open rates per subject template
    const templateStats = await Promise.all(templatePerformance.map(async (t) => {
      const validTokens = (t.tokens || []).filter(tk => tk);
      let opens = 0;
      if (validTokens.length > 0) {
        opens = await EmailTracking.countDocuments({
          trackingToken: { $in: validTokens },
          opened: true
        });
      }
      const openRate = t.totalSent > 0 ? parseFloat(((opens / t.totalSent) * 100).toFixed(1)) : 0;
      return {
        subject: t._id || 'Standard Subject',
        totalSent: t.totalSent,
        totalFailed: t.totalFailed,
        opens,
        openRate
      };
    }));

    // Detailed Live Email Tracking items
    const trackingLogs = await EmailTracking.find({})
      .populate('leadId', 'companyName name email category status')
      .sort({ updatedAt: -1, createdAt: -1 })
      .limit(50);

    res.status(200).json({
      success: true,
      stats: {
        totalContacts,
        emailsSent,
        emailsFailed,
        emailsPending,
        successRate,
        todayEmailsSent,
        emailsOpened,
        openRate,
        avgOpens,
        totalOpensCount,
        totalTrackedEmails,
        topCountries: topCountries.map(c => ({ country: c._id, count: c.count })),
        topCities: topCities.map(c => ({ city: c._id, count: c.count })),
        topBrowsers: topBrowsers.map(b => ({ browser: b._id, count: b.count })),
        activeHours: activeHoursAggregation.map(h => ({ hour: h._id, count: h.count })),
        activeDevices: activeDevicesAggregation.map(d => ({ device: d._id, count: d.count }))
      },
      timeline: {
        labels: timelineLabels,
        sent: timelineSent,
        opened: timelineOpened,
        data: timelineSent
      },
      categories: categoriesBreakdown,
      statuses: statusBreakdown.map(item => ({
        name: item._id,
        value: item.count
      })),
      templatePerformance: templateStats,
      trackingLogs,
      recentActivity
    });
  } catch (error) {
    next(error);
  }
};
