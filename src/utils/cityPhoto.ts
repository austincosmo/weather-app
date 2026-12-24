/** Curated static cities served from /cities/<slug>.jpg (Wikimedia Commons). */
export const STATIC_CITIES = new Set([
  'shanghai', 'beijing', 'shenzhen', 'guangzhou', 'chengdu', 'hangzhou',
  'xian', 'chongqing', 'wuhan', 'nanjing', 'hong-kong', 'taipei', 'tokyo',
  'seoul', 'singapore', 'bangkok', 'london', 'paris', 'new-york',
  'los-angeles', 'san-francisco', 'sydney',
]);

export const citySlug = (city: string) =>
  city.trim().toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Curated city -> expected country tokens (2-letter codes, names, common
// abbreviations). Used to avoid showing the wrong city's curated photo when
// an address shares a city name with another country (e.g. "Paris, Texas").
export const CURATED_COUNTRY: Record<string, string[]> = {
  shanghai: ['cn', 'china'],
  beijing: ['cn', 'china'],
  shenzhen: ['cn', 'china'],
  guangzhou: ['cn', 'china'],
  chengdu: ['cn', 'china'],
  hangzhou: ['cn', 'china'],
  xian: ['cn', 'china'],
  chongqing: ['cn', 'china'],
  wuhan: ['cn', 'china'],
  nanjing: ['cn', 'china'],
  'hong-kong': ['cn', 'china', 'hong kong'],
  taipei: ['tw', 'taiwan'],
  tokyo: ['jp', 'japan'],
  seoul: ['kr', 'korea', 'south korea'],
  singapore: ['sg', 'singapore'],
  bangkok: ['th', 'thailand'],
  london: ['gb', 'uk', 'united kingdom', 'england'],
  paris: ['fr', 'france'],
  'new-york': ['us', 'united states', 'usa'],
  'los-angeles': ['us', 'united states', 'usa'],
  'san-francisco': ['us', 'united states', 'usa'],
  sydney: ['au', 'australia'],
};

/**
 * Reverse-geocoded addresses can be very long ("Shenzheng Automotive
 * Maintenance Tower, 42, Maling, ..., Shenzhen, Guangdong, 518000, China").
 *
 * Curated static photos match ONLY the first address segment, and only when
 * the address's country (where available) agrees with the curated city's
 * country: "Paris, Texas" must not show the Paris, France photo, and
 * "Rochester, New York" must not show the New York City photo. When the
 * country is not available in the address, the first-segment match stands.
 * Otherwise a long/digit-bearing first segment falls back to the city
 * position (3rd from end, postal removed).
 */
export const photoCityName = (city: string): string => {
  const segments = city.split(',').map((x) => x.trim()).filter(Boolean);
  const first = segments[0] ?? city;

  if (STATIC_CITIES.has(citySlug(first))) {
    const expected = CURATED_COUNTRY[citySlug(first)];
    const rest = segments.slice(1).join(' ').toLowerCase();
    // Country check where available: an explicit country/region that doesn't
    // belong to the curated city rejects the curated photo.
    if (expected && rest) {
      const flat = rest.replace(/[^a-z0-9]+/g, ' ');
      const countryOk =
        expected.some((token) => flat.includes(token)) ||
        segments.slice(1).some((seg) => expected.includes(citySlug(seg)));
      if (!countryOk) return city; // fall through: let the proxy resolve the actual city
    }
    return first;
  }

  if (first.length <= 40 && !/\d/.test(first)) return city;
  const noPostal = segments.filter((x) => !/^\d+$/.test(x));
  return noPostal[Math.max(0, noPostal.length - 3)] ?? first;
};
