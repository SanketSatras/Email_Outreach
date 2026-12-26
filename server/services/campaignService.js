import Campaign from '../models/Campaign.js';
import Company from '../models/Company.js';
import { generateCampaignQueries } from './queryGenerator.js';
import { isDirectoryOrAggregator, crawlBusinessWebsite } from './crawler.js';
import { getCompanyByDomain, upsertCompany } from './companyService.js';
import { getUserExclusionCompanyIds, recordLeadDelivery } from './leadHistoryService.js';

/**
 * Get or create a Campaign document for a user, keyword, and country
 */
export const getOrCreateCampaign = async (userId, keyword, country) => {
  const cleanKw = keyword.trim().toLowerCase();
  const cleanCountry = country.trim().toLowerCase();
  const campaignIdSlug = `${cleanKw.replace(/\s+/g, '_')}_${cleanCountry.replace(/\s+/g, '_')}`;

  let campaign = await Campaign.findOne({ userId, campaignId: campaignIdSlug });

  if (!campaign) {
    console.log(`[Campaign Engine] Creating new campaign for "${keyword}" in "${country}"`);
    const generatedQueries = generateCampaignQueries(keyword, country);

    campaign = await Campaign.create({
      campaignId: campaignIdSlug,
      userId,
      keyword: keyword.trim(),
      country: country.trim(),
      generatedQueries,
      completedQueries: [],
      discoveredDomains: [],
      returnedCompanies: [],
      nextQueryIndex: 0,
      status: 'Active'
    });
  }

  return campaign;
};

/**
 * Execute the next query batch from the campaign queue
 */
export const executeCampaignBatch = async (userId, keyword, country, queriesPerBatch = 4) => {
  const campaign = await getOrCreateCampaign(userId, keyword, country);
  const exclusionCompanyIds = await getUserExclusionCompanyIds(userId);

  const totalQueries = campaign.generatedQueries.length;
  let currentIndex = campaign.nextQueryIndex;

  // Check if campaign is exhausted
  if (currentIndex >= totalQueries) {
    return {
      campaignExhausted: true,
      campaignStats: {
        campaignId: campaign.campaignId,
        keyword: campaign.keyword,
        country: campaign.country,
        totalQueries,
        queriesCompleted: campaign.completedQueries.length,
        remainingQueries: 0,
        companiesFound: campaign.discoveredDomains.length,
        companiesReturned: campaign.returnedCompanies.length,
        newLeadsInBatch: 0,
        alreadyKnownCount: exclusionCompanyIds.size,
        skippedCount: 0
      },
      results: []
    };
  }

  // Get next batch of queries to run
  const queriesToRun = campaign.generatedQueries.slice(currentIndex, currentIndex + queriesPerBatch);
  console.log(`[Campaign Engine] Running query batch index ${currentIndex} to ${currentIndex + queriesToRun.length} of ${totalQueries}`);

  const batchCandidateUrls = new Set();

  for (const queryStr of queriesToRun) {
    try {
      const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(queryStr)}`;
      console.log(`[Campaign Engine] Executing Query: "${queryStr}"`);
      
      const response = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        }
      });
      const html = await response.text();

      const linkRegex = /class="result__url" href="([^"]+)"/gi;
      let match;

      while ((match = linkRegex.exec(html)) !== null) {
        const url = match[1];
        if (url.includes('uddg=')) {
          try {
            const uddgMatch = url.match(/uddg=([^&]+)/);
            if (uddgMatch) {
              const decodedUrl = decodeURIComponent(uddgMatch[1]);
              const parsed = new URL(decodedUrl);
              const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');

              if (domain && !isDirectoryOrAggregator(domain)) {
                batchCandidateUrls.add(decodedUrl);
              }
            }
          } catch (e) {
            // ignore url parse
          }
        }
      }
    } catch (err) {
      console.warn(`[Campaign Engine] Query search failed for "${queryStr}":`, err.message);
    }
  }

  const candidateArray = Array.from(batchCandidateUrls);
  console.log(`[Campaign Engine] Candidate websites harvested in batch: ${candidateArray.length}`);

  let newLeadsInBatch = 0;
  let alreadyKnownCount = 0;
  let skippedCount = 0;
  const returnedCompanies = [];

  for (const candidateUrl of candidateArray) {
    try {
      const parsed = new URL(candidateUrl);
      const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');

      // Check if domain already exists in global Company DB
      let company = await getCompanyByDomain(domain);

      if (company) {
        console.log(`[Campaign Engine] Domain ${domain} found in global DB. Reusing company profile.`);
      } else {
        // Crawl website
        const crawledData = await crawlBusinessWebsite(candidateUrl, keyword);
        if (!crawledData) {
          skippedCount++;
          continue;
        }

        company = await upsertCompany({
          companyName: crawledData.companyName,
          website: candidateUrl,
          domain,
          emails: crawledData.emails,
          phones: crawledData.phones,
          country: country,
          category: keyword,
          buyerScore: crawledData.buyerScore,
          buyerScoreBreakdown: crawledData.buyerScoreBreakdown,
          source: 'Campaign Engine'
        });
      }

      if (!company || !company._id) continue;

      // Track discovered domain in Campaign
      if (!campaign.discoveredDomains.includes(domain)) {
        campaign.discoveredDomains.push(domain);
      }

      // Check if company was ALREADY delivered to this user
      const compIdStr = company._id.toString();
      if (exclusionCompanyIds.has(compIdStr)) {
        alreadyKnownCount++;
        continue;
      }

      // Record lead delivery for user
      await recordLeadDelivery(userId, company._id, campaign._id);
      exclusionCompanyIds.add(compIdStr);

      if (!campaign.returnedCompanies.includes(company._id)) {
        campaign.returnedCompanies.push(company._id);
      }

      returnedCompanies.push(company);
      newLeadsInBatch++;

      // Batch size limit per search response
      if (returnedCompanies.length >= 10) break;

    } catch (err) {
      console.error(`[Campaign Engine] Error processing candidate ${candidateUrl}:`, err.message);
    }
  }

  // Update Campaign queue state
  queriesToRun.forEach(q => {
    if (!campaign.completedQueries.includes(q)) {
      campaign.completedQueries.push(q);
    }
  });

  campaign.nextQueryIndex = currentIndex + queriesToRun.length;
  if (campaign.nextQueryIndex >= totalQueries) {
    campaign.status = 'Completed';
  }

  await campaign.save();

  // Sort batch highest buyerScore first
  returnedCompanies.sort((a, b) => b.buyerScore - a.buyerScore);

  return {
    campaignExhausted: campaign.nextQueryIndex >= totalQueries && returnedCompanies.length === 0,
    campaignStats: {
      campaignId: campaign.campaignId,
      keyword: campaign.keyword,
      country: campaign.country,
      totalQueries,
      queriesCompleted: campaign.completedQueries.length,
      remainingQueries: Math.max(0, totalQueries - campaign.completedQueries.length),
      companiesFound: campaign.discoveredDomains.length,
      companiesReturned: campaign.returnedCompanies.length,
      newLeadsInBatch,
      alreadyKnownCount,
      skippedCount
    },
    results: returnedCompanies
  };
};
