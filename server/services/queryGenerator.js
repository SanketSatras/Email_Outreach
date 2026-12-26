/**
 * Query Generator Service
 * Generates hundreds/thousands of unique targeted search queries for a keyword and country.
 * Utilizes major states, cities, provinces, synonyms, and buyer category variations.
 */

const LOCATION_MAP = {
  USA: [
    'California', 'Texas', 'Florida', 'New York', 'Pennsylvania', 'Illinois', 'Ohio', 'Georgia',
    'North Carolina', 'Michigan', 'New Jersey', 'Virginia', 'Washington', 'Arizona', 'Massachusetts',
    'Tennessee', 'Indiana', 'Missouri', 'Maryland', 'Wisconsin', 'Colorado', 'Minnesota', 'South Carolina',
    'Alabama', 'Louisiana', 'Kentucky', 'Oregon', 'Oklahoma', 'Connecticut', 'Utah', 'Iowa', 'Nevada',
    'Arkansas', 'Mississippi', 'Kansas', 'New Mexico', 'Nebraska', 'Idaho', 'Hawaii', 'New Hampshire',
    'Maine', 'Rhode Island', 'Montana', 'Delaware', 'South Dakota', 'North Dakota', 'Alaska', 'Vermont',
    'Wyoming', 'Los Angeles', 'San Francisco', 'San Diego', 'Seattle', 'Chicago', 'New York City',
    'Austin', 'Dallas', 'Houston', 'Miami', 'Orlando', 'Denver', 'Portland', 'Boston', 'Phoenix', 'Atlanta'
  ],
  GERMANY: [
    'Bavaria', 'Berlin', 'Hamburg', 'Baden-Württemberg', 'North Rhine-Westphalia', 'Hesse', 'Saxony',
    'Lower Saxony', 'Munich', 'Cologne', 'Frankfurt', 'Stuttgart', 'Düsseldorf', 'Dortmund', 'Essen',
    'Leipzig', 'Bremen', 'Dresden', 'Hanover', 'Nuremberg'
  ],
  UK: [
    'London', 'Manchester', 'Birmingham', 'Leeds', 'Glasgow', 'Liverpool', 'Bristol', 'Edinburgh',
    'Sheffield', 'Belfast', 'Brighton', 'Oxford', 'Cambridge', 'Scotland', 'Wales', 'Cornwall', 'Surrey'
  ],
  CANADA: [
    'Ontario', 'Quebec', 'British Columbia', 'Alberta', 'Toronto', 'Vancouver', 'Montreal', 'Calgary',
    'Ottawa', 'Edmonton', 'Quebec City', 'Winnipeg', 'Victoria'
  ],
  AUSTRALIA: [
    'New South Wales', 'Victoria', 'Queensland', 'Western Australia', 'Sydney', 'Melbourne', 'Brisbane',
    'Perth', 'Adelaide', 'Gold Coast', 'Canberra', 'Byron Bay'
  ],
  INDIA: [
    'Maharashtra', 'Delhi', 'Karnataka', 'Tamil Nadu', 'Kerala', 'Goa', 'Uttarakhand', 'Rishikesh',
    'Mumbai', 'Bengaluru', 'Chennai', 'Pune', 'Hyderabad', 'Dharamshala', 'Mysore'
  ],
  NEPAL: [
    'Kathmandu', 'Pokhara', 'Patan', 'Bhaktapur', 'Lumbini', 'Thamel'
  ],
  GLOBAL: [
    'USA', 'California', 'London', 'Berlin', 'Toronto', 'Sydney', 'New York', 'Los Angeles',
    'Europe', 'Asia', 'Australia', 'United Kingdom', 'Canada'
  ]
};

const BUYER_CATEGORY_VARIATIONS = [
  'yoga studio',
  'yoga center',
  'meditation center',
  'sound healing center',
  'wellness retreat',
  'holistic healing center',
  'ayurveda center',
  'reiki center',
  'spiritual retreat',
  'mindfulness center',
  'therapy center',
  'alternative healing clinic',
  'sound bath studio',
  'tibetan singing bowl practitioner',
  'vibrational sound therapy'
];

/**
 * Generate 200–1000+ unique search queries for a given keyword and country
 */
export const generateCampaignQueries = (keyword, country) => {
  const queries = new Set();
  const cleanKeyword = keyword.trim();
  const cleanCountry = country.trim().toUpperCase();

  // Normalize location key
  let locations = LOCATION_MAP[cleanCountry] || LOCATION_MAP['GLOBAL'];
  if (!locations || locations.length === 0) {
    locations = [cleanCountry, 'major cities', 'region'];
  }

  // 1. Direct combinations with base keyword
  queries.add(`${cleanKeyword} in ${country}`);
  queries.add(`${cleanKeyword} directory ${country}`);
  queries.add(`best ${cleanKeyword} ${country}`);
  queries.add(`top ${cleanKeyword} places ${country}`);
  queries.add(`${cleanKeyword} contact email ${country}`);
  queries.add(`${cleanKeyword} official site ${country}`);

  // 2. Combine base keyword with states and cities
  for (const loc of locations) {
    queries.add(`${cleanKeyword} ${loc}`);
    queries.add(`${cleanKeyword} center ${loc}`);
    queries.add(`best ${cleanKeyword} in ${loc}`);
    queries.add(`${cleanKeyword} studio ${loc}`);
    queries.add(`${cleanKeyword} contact email ${loc}`);
  }

  // 3. Combine buyer category variations with location
  for (const cat of BUYER_CATEGORY_VARIATIONS) {
    queries.add(`${cat} ${country}`);
    for (const loc of locations.slice(0, 15)) {
      queries.add(`${cat} ${loc}`);
    }
  }

  // 4. Combine base keyword with singing bowl specific buy-intent keywords
  const buyIntentTerms = [
    'singing bowl practitioner',
    'sound bath healing',
    'tibetan bowls therapy',
    'meditation equipment buyer',
    'sound therapy workshop',
    'holistic wellness sanctuary'
  ];

  for (const term of buyIntentTerms) {
    queries.add(`${term} ${cleanCountry}`);
    for (const loc of locations.slice(0, 10)) {
      queries.add(`${term} ${loc}`);
    }
  }

  return Array.from(queries);
};
