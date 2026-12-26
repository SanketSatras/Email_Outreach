/**
 * Clean up scraped company names to remove web UI boilerplate and noise
 */
export const cleanCompanyName = (name) => {
  if (!name || typeof name !== 'string') return '';

  let cleaned = name
    // 1. Remove HTML tags if present
    .replace(/<[^>]*>/g, '')
    // 2. Unescape HTML entities
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ');

  // 3. Remove common web scraping UI boilerplate terms (concatenated or separate)
  // Handles: ExpandExpandExpand, SearchToggle, Menu, ContinueContinue, CloseSearch, Skip to content, etc.
  const noiseRegex = /(?:Expand|SearchToggle|CloseSearch|Menu|Continue|ToggleNav|Toggle|Navigation|Skip\s*to\s*content|Close)+/gi;
  cleaned = cleaned.replace(noiseRegex, ' ');

  // 4. Remove common website tagline suffixes like "| Home", "- Official Site", ":: Welcome"
  cleaned = cleaned.replace(/\s*[\-\|::]\s*(Home|Official Site|Website|Contact Us|Welcome|Main Page|About Us)\s*$/gi, '');

  // 5. Collapse extra whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // 6. If company name is excessively long (> 70 chars) and contains concatenated title sentences, trim nicely
  if (cleaned.length > 70) {
    const clauses = cleaned.split(/[\-\|:]/);
    if (clauses.length > 1 && clauses[0].trim().length >= 3) {
      cleaned = clauses[0].trim();
    } else {
      const truncated = cleaned.slice(0, 65);
      const lastSpace = truncated.lastIndexOf(' ');
      cleaned = (lastSpace > 30 ? truncated.slice(0, lastSpace) : truncated) + '...';
    }
  }

  return cleaned || name;
};

/**
 * Format website URL for clean display (removes http://, https://, www., and trailing slashes)
 */
export const formatWebsiteUrl = (url) => {
  if (!url) return '';
  return url
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
};
