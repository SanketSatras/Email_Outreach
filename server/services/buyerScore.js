/**
 * Buyer Readiness Scoring Engine
 * Calculates buyer readiness score for Tibetan Singing Bowls out of 100.
 */

export const calculateBuyerScore = ({ text = '', emails = [], category = '' }) => {
  let score = 0;
  const breakdown = {};
  const lowerText = (text + ' ' + category).toLowerCase();

  // 1. Sound Healing Match (+40)
  if (/sound\s*healing|sound\s*bath|gong\s*bath|singing\s*bowl|tibetan\s*bowl|vibrational\s*sound/i.test(lowerText)) {
    score += 40;
    breakdown['Sound Healing & Bowls'] = 40;
  }

  // 2. Yoga Studio Match (+20)
  if (/yoga\s*studio|yoga\s*center|hatha|vinyasa|ashtanga|yin\s*yoga/i.test(lowerText)) {
    score += 20;
    breakdown['Yoga Studio'] = 20;
  }

  // 3. Meditation Center Match (+20)
  if (/meditation\s*center|mindfulness|chakra|zen|vipassana/i.test(lowerText)) {
    score += 20;
    breakdown['Meditation Center'] = 20;
  }

  // 4. Wellness Retreat Match (+20)
  if (/wellness\s*retreat|holistic\s*center|healing\s*sanctuary|ayurveda|reiki/i.test(lowerText)) {
    score += 20;
    breakdown['Wellness Retreat & Holistic'] = 20;
  }

  // 5. Contact Email Present (+10)
  if (emails && emails.length > 0) {
    score += 10;
    breakdown['Direct Contact Email'] = 10;
  }

  // 6. Wholesale / Bulk / International Shipping Mentioned (+10)
  if (/wholesale|bulk|shipping|supplier|equipment|boutique|store|shop/i.test(lowerText)) {
    score += 10;
    breakdown['Wholesale & Equipment Intent'] = 10;
  }

  // Cap score at 100
  const finalScore = Math.min(score, 100);

  return {
    score: finalScore,
    breakdown
  };
};
