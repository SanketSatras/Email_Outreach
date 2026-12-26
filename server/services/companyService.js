import Company from '../models/Company.js';

/**
 * Get existing global Company profile by domain name
 */
export const getCompanyByDomain = async (domain) => {
  if (!domain) return null;
  const cleanDomain = domain.toLowerCase().trim();
  return await Company.findOne({ domain: cleanDomain });
};

/**
 * Create or update global Company record
 */
export const upsertCompany = async (companyData) => {
  if (!companyData || !companyData.domain) return null;
  const cleanDomain = companyData.domain.toLowerCase().trim();

  const updateFields = {
    companyName: companyData.companyName || cleanDomain.split('.')[0],
    website: companyData.website || `https://www.${cleanDomain}`,
    domain: cleanDomain,
    emails: companyData.emails || [],
    phones: companyData.phones || [],
    city: companyData.city || '',
    state: companyData.state || '',
    country: companyData.country || '',
    category: companyData.category || 'General',
    buyerScore: companyData.buyerScore || 0,
    buyerScoreBreakdown: companyData.buyerScoreBreakdown || {},
    lastCrawled: new Date(),
    source: companyData.source || 'Search Campaign'
  };

  const company = await Company.findOneAndUpdate(
    { domain: cleanDomain },
    { $set: updateFields },
    { new: true, upsert: true }
  );

  return company;
};
