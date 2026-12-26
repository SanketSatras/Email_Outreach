import LeadHistory from '../models/LeadHistory.js';

/**
 * Fetch all companyIds previously returned/delivered to this user
 */
export const getUserExclusionCompanyIds = async (userId) => {
  if (!userId) return new Set();
  const records = await LeadHistory.find({ userId }).select('companyId');
  return new Set(records.map(r => r.companyId.toString()));
};

/**
 * Record a company as returned/delivered to a user
 */
export const recordLeadDelivery = async (userId, companyId, campaignId = null) => {
  try {
    if (!userId || !companyId) return;

    await LeadHistory.findOneAndUpdate(
      { userId, companyId },
      {
        userId,
        companyId,
        campaignId,
        discoveredAt: new Date(),
        viewed: true
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    // Ignore duplicate key warnings if already recorded
  }
};
