import Contact from '../models/Contact.js';
import EmailTracking from '../models/EmailTracking.js';

/**
 * Calculate Lead Score & Status
 * - Opened email = +20
 * - Opened multiple times = +15
 * - Max score = 100
 * Classification:
 * < 30: Cold
 * 30 - 69: Warm
 * >= 70: Hot
 */
export const calculateAndUpdateLeadScore = async (leadId) => {
  if (!leadId) return null;

  try {
    const contact = await Contact.findById(leadId);
    if (!contact) return null;

    // Get all tracking records for this contact
    const trackings = await EmailTracking.find({ leadId });

    let score = 0;
    let openedAny = false;
    let openedMultipleCount = 0;

    trackings.forEach(tr => {
      if (tr.opened) {
        openedAny = true;
        if (tr.openCount > 1) {
          openedMultipleCount += 1;
        }
      }
    });

    if (openedAny) {
      score += 20; // Base score for opening an email
    }

    if (openedMultipleCount > 0) {
      score += 15 * openedMultipleCount; // +15 for each email opened multiple times
    }

    // Additional status boost if contact is marked Contacted, Follow Up, or Follow Up Sent
    if (contact.status === 'Contacted' || contact.status === 'Follow Up' || contact.status === 'Follow Up Sent') {
      score += 10;
    }

    // Cap maximum score at 100
    const finalScore = Math.min(score, 100);

    let statusLabel = 'Cold';
    if (finalScore >= 70) {
      statusLabel = 'Hot';
    } else if (finalScore >= 30) {
      statusLabel = 'Warm';
    }

    contact.leadScore = finalScore;
    contact.leadStatus = statusLabel;
    await contact.save();

    return { score: finalScore, status: statusLabel };
  } catch (error) {
    console.error(`[LeadScoring] Error calculating lead score for ${leadId}:`, error.message);
    return null;
  }
};
