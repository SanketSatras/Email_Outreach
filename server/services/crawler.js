import axios from 'axios';
import * as cheerio from 'cheerio';
import { getCachedWebsite, setCachedWebsite } from './cacheService.js';
import { extractEmailsFromHtml, extractPhonesFromHtml } from './emailExtractor.js';
import { calculateBuyerScore } from './buyerScore.js';
import { cleanCompanyName } from '../utils/cleaner.js';

const axiosInstance = axios.create({
  timeout: 6000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
  }
});

const DIRECTORY_PATTERN = /youtube\.com|facebook\.com|instagram\.com|linkedin\.com|wikipedia\.org|pinterest\.com|yelp\.com|tripadvisor\.|urbanpro\.com|lbb\.in|justdial\.com|yellowpages\.com|mapquest\.com|indiamart\.com|twitter\.com|reddit\.com|glassdoor\.|5bestincity\.com|fitpass\.co\.in|sulekha\.com|nearbuy\.com|groupon\.com|yahoo\.com|google\.com|uservoice\.com/i;

const TARGET_SUBPAGES = [
  'contact', 'contact-us', 'about', 'about-us', 'team', 'staff',
  'teachers', 'services', 'retreats', 'healing', 'wellness'
];

/**
 * Check if a domain is an aggregator / social directory to skip
 */
export const isDirectoryOrAggregator = (domain) => {
  if (!domain) return true;
  return DIRECTORY_PATTERN.test(domain);
};

/**
 * Crawl official business website and sub-pages to extract public business profile
 */
export const crawlBusinessWebsite = async (siteUrl, keywordCategory = 'General') => {
  try {
    if (!siteUrl.startsWith('http://') && !siteUrl.startsWith('https://')) {
      siteUrl = `https://${siteUrl}`;
    }

    const parsed = new URL(siteUrl);
    const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');

    if (isDirectoryOrAggregator(domain)) {
      return null;
    }

    // 1. Check website cache first
    const cached = await getCachedWebsite(domain);
    if (cached) {
      return {
        companyName: cached.companyName || domain.split('.')[0],
        website: siteUrl,
        domain,
        emails: cached.emails || [],
        phones: cached.phones || [],
        buyerScore: cached.buyerScore || 0,
        buyerScoreBreakdown: cached.buyerScoreBreakdown || {},
        isCached: true
      };
    }

    // 2. Fetch homepage
    console.log(`[Crawler] Crawling target website: ${siteUrl}`);
    let homepageHtml = '';
    try {
      const res = await axiosInstance.get(siteUrl);
      homepageHtml = typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
    } catch (fetchErr) {
      console.warn(`[Crawler] Failed to reach ${siteUrl}: ${fetchErr.message}`);
      return null;
    }

    const $ = cheerio.load(homepageHtml);
    let extractedEmails = extractEmailsFromHtml(homepageHtml);
    let extractedPhones = extractPhonesFromHtml(homepageHtml);

    // Extract Title / Company Name
    let companyName = '';
    const titleText = $('title').text().trim();
    if (titleText) {
      companyName = cleanCompanyName(titleText);
    }
    if (!companyName || companyName.length < 2) {
      companyName = domain.split('.')[0];
      companyName = companyName.charAt(0).toUpperCase() + companyName.slice(1);
    }

    // 3. Find subpage links to crawl
    const subpageLinks = new Set();
    const rootUrl = siteUrl.endsWith('/') ? siteUrl.slice(0, -1) : siteUrl;

    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (!href) return;
      const lowerHref = href.toLowerCase();
      if (TARGET_SUBPAGES.some(sub => lowerHref.includes(sub))) {
        if (href.startsWith('http://') || href.startsWith('https://')) {
          if (href.startsWith(rootUrl)) subpageLinks.add(href);
        } else if (href.startsWith('/')) {
          subpageLinks.add(`${rootUrl}${href}`);
        }
      }
    });

    // Crawl top 3 subpages
    const subpageArray = Array.from(subpageLinks).slice(0, 3);
    let combinedText = homepageHtml;

    for (const subLink of subpageArray) {
      try {
        const subRes = await axiosInstance.get(subLink);
        const subHtml = typeof subRes.data === 'string' ? subRes.data : JSON.stringify(subRes.data);
        combinedText += ' ' + subHtml;

        const subEmails = extractEmailsFromHtml(subHtml);
        const subPhones = extractPhonesFromHtml(subHtml);

        subEmails.forEach(e => extractedEmails.push(e));
        subPhones.forEach(p => extractedPhones.push(p));
      } catch (err) {
        // ignore subpage fetch failure
      }
    }

    const uniqueEmails = Array.from(new Set(extractedEmails));
    const uniquePhones = Array.from(new Set(extractedPhones));

    // Calculate buyer score
    const scoring = calculateBuyerScore({
      text: combinedText,
      emails: uniqueEmails,
      category: keywordCategory
    });

    // Save lightweight data to Cache
    await setCachedWebsite({
      domain,
      url: siteUrl,
      emails: uniqueEmails,
      phones: uniquePhones,
      companyName,
      buyerScore: scoring.score,
      buyerScoreBreakdown: scoring.breakdown
    });

    return {
      companyName,
      website: siteUrl,
      domain,
      emails: uniqueEmails,
      phones: uniquePhones,
      buyerScore: scoring.score,
      buyerScoreBreakdown: scoring.breakdown,
      isCached: false
    };

  } catch (err) {
    console.error(`[Crawler] Unexpected error crawling ${siteUrl}:`, err.message);
    return null;
  }
};
