import WebsiteCache from '../models/WebsiteCache.js';

const CACHE_TTL_DAYS = 14;
const memoryCache = new Map();
const MAX_MEMORY_ITEMS = 500;

/**
 * Get valid cached website data if crawled within TTL period.
 */
export const getCachedWebsite = async (domain) => {
  try {
    if (!domain) return null;
    const cleanDomain = domain.toLowerCase().trim();

    // Check memory cache first
    if (memoryCache.has(cleanDomain)) {
      const memEntry = memoryCache.get(cleanDomain);
      if (Date.now() - memEntry.timestamp < CACHE_TTL_DAYS * 24 * 3600 * 1000) {
        console.log(`[Cache System] Memory Cache HIT for domain: ${cleanDomain}`);
        return memEntry.data;
      }
      memoryCache.delete(cleanDomain);
    }

    const cacheEntry = await WebsiteCache.findOne({ domain: cleanDomain });
    if (!cacheEntry) return null;

    const cacheAgeMs = Date.now() - new Date(cacheEntry.lastCrawled).getTime();
    const maxAgeMs = CACHE_TTL_DAYS * 24 * 60 * 60 * 1000;

    if (cacheAgeMs < maxAgeMs) {
      console.log(`[Cache System] Database Cache HIT for domain: ${cleanDomain}`);
      // Populate memory cache
      if (memoryCache.size > MAX_MEMORY_ITEMS) {
        const firstKey = memoryCache.keys().next().value;
        memoryCache.delete(firstKey);
      }
      memoryCache.set(cleanDomain, { timestamp: Date.now(), data: cacheEntry });
      return cacheEntry;
    }

    console.log(`[Cache System] Cache EXPIRED for domain: ${cleanDomain}`);
    return null;
  } catch (err) {
    console.warn(`[Cache System] Cache read error:`, err.message);
    return null;
  }
};

/**
 * Save or update website cache entry (lightweight data only: no raw megabyte HTML strings).
 */
export const setCachedWebsite = async ({ domain, url, emails = [], phones = [], companyName = '', buyerScore = 0, buyerScoreBreakdown = {} }) => {
  try {
    if (!domain) return;
    const cleanDomain = domain.toLowerCase().trim();

    const cacheObject = {
      domain: cleanDomain,
      url,
      emails,
      phones,
      companyName,
      buyerScore,
      buyerScoreBreakdown,
      lastCrawled: new Date()
    };

    // Update memory cache
    if (memoryCache.size > MAX_MEMORY_ITEMS) {
      const firstKey = memoryCache.keys().next().value;
      memoryCache.delete(firstKey);
    }
    memoryCache.set(cleanDomain, { timestamp: Date.now(), data: cacheObject });

    // Persist to MongoDB lightweight entry
    await WebsiteCache.findOneAndUpdate(
      { domain: cleanDomain },
      cacheObject,
      { upsert: true, new: true }
    );
  } catch (err) {
    console.warn(`[Cache System] Cache write error (non-fatal):`, err.message);
  }
};

