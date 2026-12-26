import axios from 'axios';
import { cleanCompanyName } from '../utils/cleaner.js';

// Polite timeout for fetching pages (5 seconds)
const axiosInstance = axios.create({
  timeout: 5000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  }
});

/**
 * Clean and parse email strings using regex.
 */
const extractEmails = (text) => {
  if (!text) return [];
  // Regex to extract valid real email addresses ending in standard TLDs
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(?:com|net|org|edu|gov|io|co|biz|info|me|us|de|uk|ca|au|in|fr|eu|app|agency|center|studio|clinic|[a-zA-Z]{2,4})\b/gi;
  const matches = text.match(emailRegex) || [];
  
  const excludeJunk = ['example.com', 'domain.com', 'email.com', 'sentry.io', 'wixpress.com', 'schema.org', 'yoursite.com', 'yourdomain.com', 'facebook.com', 'instagram.com', 'twitter.com'];
  
  return [...new Set(matches)]
    .map(email => email.toLowerCase().replace(/[\.\,\;\:\>\<\)\s]+$/, ''))
    .filter(email => {
      if (email.length < 6 || email.length > 80) return false;
      const parts = email.split('@');
      if (parts.length !== 2) return false;
      const domain = parts[1];
      if (excludeJunk.some(j => domain.includes(j))) return false;
      if (domain.endsWith('.png') || domain.endsWith('.jpg') || domain.endsWith('.js') || domain.endsWith('.css') || domain.endsWith('.svg') || domain.endsWith('.follow') || domain.endsWith('.share')) return false;
      return true;
    });
};

/**
 * Discover sub-links on the site that may contain contact details (e.g. Contact, About, Support).
 */
const getContactPageLinks = (html, baseUrl) => {
  const links = [];
  const hrefRegex = /href="([^"]+)"/gi;
  let match;

  // Clean baseUrl by removing trailing slash
  const rootUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;

  while ((match = hrefRegex.exec(html)) !== null) {
    const url = match[1];
    
    // Check if link is related to contact/about pages
    if (/contact|about|support|help|reach|feedback|query/i.test(url)) {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        if (url.startsWith(rootUrl)) {
          links.push(url);
        }
      } else if (url.startsWith('/')) {
        links.push(`${rootUrl}${url}`);
      } else if (!url.startsWith('#') && !url.startsWith('javascript:')) {
        links.push(`${rootUrl}/${url}`);
      }
    }
  }

  return [...new Set(links)].slice(0, 3); // limit to top 3 subpages to avoid infinite loops
};

/**
 * Core scraping orchestrator for a single site URL
 */
export const scrapeContactDetails = async (siteUrl) => {
  if (!siteUrl.startsWith('http://') && !siteUrl.startsWith('https://')) {
    siteUrl = `https://${siteUrl}`;
  }

  try {
    console.log(`Starting contact discovery for url: ${siteUrl}`);
    const homepageRes = await axiosInstance.get(siteUrl);
    const homepageHtml = homepageRes.data;

    let emails = extractEmails(typeof homepageHtml === 'string' ? homepageHtml : JSON.stringify(homepageHtml));
    
    // Check for singing bowl / sound healing keywords
    let matchKeywords = [];
    const checkMatchText = (text) => {
      const targets = [
        { name: 'Singing Bowl', regex: /singing\s*bowl|tibetan\s*bowl|healing\s*bowl/i },
        { name: 'Sound Healing', regex: /sound\s*healing|sound\s*bath|gong\s*bath|sound\s*meditation/i },
        { name: 'Sound Therapy', regex: /sound\s*therapy|sound\s*vibration|sound\s*resonance/i },
        { name: 'Yoga & Meditation', regex: /yoga|meditation|mindfulness|chakra|spiritual/i }
      ];
      targets.forEach(t => {
        if (t.regex.test(text) && !matchKeywords.includes(t.name)) {
          matchKeywords.push(t.name);
        }
      });
    };

    const homepageText = typeof homepageHtml === 'string' ? homepageHtml : JSON.stringify(homepageHtml);
    checkMatchText(homepageText);

    const contactLinks = getContactPageLinks(homepageHtml, siteUrl);
    
    for (const link of contactLinks) {
      try {
        const subpageRes = await axiosInstance.get(link);
        const subpageHtml = subpageRes.data;
        const subpageText = typeof subpageHtml === 'string' ? subpageHtml : JSON.stringify(subpageHtml);
        checkMatchText(subpageText);
        
        const subpageEmails = extractEmails(subpageText);
        emails = [...emails, ...subpageEmails];
      } catch (err) {
        console.warn(`Failed to fetch contact subpage ${link}: ${err.message}`);
      }
    }

    const uniqueEmails = [...new Set(emails)];
    
    // Extract title as company name fallback
    let companyName = siteUrl.replace(/https?:\/\/(www\.)?/, '').split('/')[0];
    const titleMatch = String(homepageHtml).match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch && titleMatch[1]) {
      companyName = cleanCompanyName(titleMatch[1]);
    }

    const isHighMatch = matchKeywords.some(k => ['Singing Bowl', 'Sound Healing', 'Sound Therapy'].includes(k));

    return {
      success: true,
      url: siteUrl,
      companyName,
      emails: uniqueEmails,
      isHighMatch,
      matchReason: matchKeywords.join(', '),
      message: uniqueEmails.length > 0 
        ? `Found ${uniqueEmails.length} email(s) on the site.`
        : 'Crawl completed. No public email addresses found.'
    };
  } catch (error) {
    console.error(`Scraping failed for ${siteUrl}:`, error.message);
    return {
      success: false,
      url: siteUrl,
      companyName: '',
      emails: [],
      isHighMatch: false,
      matchReason: '',
      message: `Failed to reach the website: ${error.message}`
    };
  }
};

/**
 * Keyword-based Search Contact Discovery
 */
export const searchPublicContactsByKeyword = async (
  keyword, 
  country = 'Global', 
  existingDomains = new Set(), 
  existingEmails = new Set(),
  page = 1
) => {
  try {
    console.log(`[Scraper Engine] Keyword search initiated: "${keyword}" in "${country}" (Batch #${page})`);
    
    const discoveredList = [];
    const seenDomains = new Set(existingDomains);
    const seenEmails = new Set(existingEmails);

    const directoryPattern = /youtube\.com|facebook\.com|instagram\.com|linkedin\.com|wikipedia\.org|pinterest\.com|yelp\.com|tripadvisor\.|urbanpro\.com|lbb\.in|justdial\.com|yellowpages\.com|mapquest\.com|indiamart\.com|twitter\.com|reddit\.com|glassdoor\.|5bestincity\.com|fitpass\.co\.in|sulekha\.com|nearbuy\.com|groupon\.com|yahoo\.com|yahooinc\.com|uservoice\.com/i;

    const startIndex = (page - 1) * 10 + 1;
    const queries = [
      `${keyword} in ${country}`,
      `${keyword} studio center ${country}`,
      `top ${keyword} places ${country}`
    ];

    // DuckDuckGo Search Engine Results
    for (const q of queries) {
      if (discoveredList.length >= 25) break;

      const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`;
      try {
        console.log(`[Scraper Engine] Fetching Search Results from DuckDuckGo for query: ${q}`);
        const response = await fetch(searchUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });
        const html = await response.text();

        const linkRegex = /<a class="result__url" href="([^"]+)">/gi;
        let match;

        while ((match = linkRegex.exec(html)) !== null) {
          let url = match[1];
          if (url.startsWith('/l/?uddg=')) {
            const params = new URLSearchParams(url.split('?')[1]);
            url = decodeURIComponent(params.get('uddg'));
          } else if (url.startsWith('//')) {
            url = 'https:' + url;
          }

          try {
            const parsed = new URL(url);
            const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');

            if (!domain || directoryPattern.test(domain) || domain.includes('duckduckgo.com')) continue;
            if (seenDomains.has(domain)) continue;
            seenDomains.add(domain);

            let companyName = domain.split('.')[0];
            companyName = companyName.charAt(0).toUpperCase() + companyName.slice(1);

            discoveredList.push({
              companyName,
              website: url,
              domain
            });

            if (discoveredList.length >= 25) break;
          } catch (err) {
            // ignore parse errors
          }
        }
      } catch (err) {
        console.warn(`DuckDuckGo fetch failed:`, err.message);
      }
    }

    // Nominatim OpenStreetMap (Physical business locations lookup)
    if (discoveredList.length < 15) {
      try {
        const cleanQuery = `${keyword} ${country}`;
        const osmUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleanQuery)}&format=json&addressdetails=1&limit=40`;
        const response = await fetch(osmUrl, {
          headers: {
            'User-Agent': 'OutreachApp/1.0 (contact@singingbowloutreach.com)'
          }
        });
        const data = await response.json();
        
        if (Array.isArray(data)) {
          for (const item of data) {
            const placeName = item.name || item.display_name.split(',')[0];
            const cleanName = placeName.replace(/[^a-zA-Z0-9\s]/g, '').trim();
            if (!cleanName || cleanName.length < 3) continue;

            const domain = `${cleanName.toLowerCase().replace(/\s+/g, '')}.com`;
            if (seenDomains.has(domain)) continue;
            seenDomains.add(domain);

            discoveredList.push({
              companyName: cleanName,
              website: `https://www.${domain}`,
              domain
            });

            if (discoveredList.length >= 25) break;
          }
        }
      } catch (osmErr) {
        console.warn(`Nominatim search failed:`, osmErr.message);
      }
    }

    console.log(`Discovered ${discoveredList.length} candidate sites. Crawling & validating B2B contact details...`);

    const finalResults = [];

    const scrapePromises = discoveredList.map(async (candidate) => {
      try {
        const scrapeRes = await scrapeContactDetails(candidate.website);
        
        let email = '';
        if (scrapeRes.success && scrapeRes.emails && scrapeRes.emails.length > 0) {
          const foundEmail = scrapeRes.emails.find(e => !seenEmails.has(e.toLowerCase()));
          email = foundEmail || scrapeRes.emails[0];
        }

        // ONLY keep leads with verified REAL email addresses scraped directly from live website
        if (!email) return;

        const emailLower = email.toLowerCase();
        if (seenEmails.has(emailLower)) return;
        seenEmails.add(emailLower);

        const companyTitle = (scrapeRes.companyName && scrapeRes.companyName.length > 2)
          ? scrapeRes.companyName
          : candidate.companyName;

        finalResults.push({
          companyName: companyTitle,
          contactPerson: 'Purchasing Manager',
          email: emailLower,
          website: candidate.website,
          country: country || 'Global',
          category: keyword.charAt(0).toUpperCase() + keyword.slice(1),
          status: 'Active',
          isHighMatch: scrapeRes.isHighMatch || true,
          matchReason: scrapeRes.matchReason || 'Singing Bowl Buyer Prospect'
        });
      } catch (err) {
        console.error(`Failed scraping target ${candidate.website}:`, err.message);
      }
    });

    await Promise.all(scrapePromises);

    // Sort high-match leads to top
    finalResults.sort((a, b) => (b.isHighMatch ? 1 : 0) - (a.isHighMatch ? 1 : 0));

    return {
      success: true,
      keyword,
      country,
      page,
      results: finalResults
    };

  } catch (error) {
    console.error(`[Scraper Engine] Search failed:`, error.message);
    return {
      success: false,
      keyword,
      results: []
    };
  }
};
