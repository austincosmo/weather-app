import { useEffect, useState } from 'react';
import { PHOTO_PROXY_BASE } from '../utils/env';

/** Curated static photos in public/cities/ (Wikimedia Commons), served by
 *  whichever host serves the app (Phoenix or Amplify) so the Amplify
 *  deployment is standalone. Other cities fall back to the Phoenix proxy. */
const STATIC_CITIES = new Set([
  'shanghai', 'beijing', 'shenzhen', 'guangzhou', 'chengdu', 'hangzhou',
  'xian', 'chongqing', 'wuhan', 'nanjing', 'hong-kong', 'taipei', 'tokyo',
  'seoul', 'singapore', 'bangkok', 'london', 'paris', 'new-york',
  'los-angeles', 'san-francisco', 'sydney',
]);

const citySlug = (city: string) =>
  city.split(',')[0].trim().toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');


/** Reverse-geocoded addresses can be very long ("Shenzheng Automotive
 *  Maintenance Tower, 42, Maling, ..., Shenzhen, Guangdong, 518000, China").
 *  Extract the city segment for photo lookup: a curated static city found
 *  anywhere in the address wins; otherwise a long/digit-bearing first
 *  segment falls back to the city position (3rd from end, postal removed). */
const photoCityName = (city: string): string => {
  const segments = city.split(',').map((x) => x.trim()).filter(Boolean);
  for (const seg of segments) {
    if (STATIC_CITIES.has(citySlug(seg))) return seg;
  }
  const first = segments[0] ?? city;
  if (first.length <= 40 && !/\d/.test(first)) return city;
  const noPostal = segments.filter((x) => !/^\d+$/.test(x));
  return noPostal[Math.max(0, noPostal.length - 3)] ?? first;
};

interface CityPhotoProps {
  /** Display name, e.g. "Beijing, China" or "San Jose". */
  city: string;
  /** Localized credit line, e.g. "Photo: Wikimedia Commons". */
  credit: string;
  /** Fires whenever the card visibility changes (loading placeholder or photo both count). */
  onShownChange?: (visible: boolean) => void;
}

/**
 * City photo via our own proxy on Phoenix: the server does the Wikipedia
 * lookup + image fetch and caches it, so the browser only talks to
 * weather.digitalenergy.work (Wikimedia is blocked in mainland China).
 * 404 from the proxy = no photo, card hides.
 */
export const CityPhoto = ({ city, credit, onShownChange }: CityPhotoProps) => {
  const [loaded, setLoaded] = useState(false);
  const [visible, setVisible] = useState(true);
  const photoName = photoCityName(city);
  const slug = citySlug(photoName);
  const [src, setSrc] = useState(
    STATIC_CITIES.has(slug)
      ? `/cities/${slug}.jpg`
      : `/city-photo?name=${encodeURIComponent(photoName)}`,
  );

  useEffect(() => {
    onShownChange?.(visible);
  }, [visible, onShownChange]);

  if (!visible) return null;

  return (
    <div className="relative w-full h-full min-h-[160px] lg:min-h-[200px] rounded-3xl border border-white/25 bg-white/10 overflow-hidden">
      {!loaded && (
        <div className="absolute inset-0 bg-white/15 backdrop-blur-sm animate-pulse" aria-hidden="true" />
      )}
      <img
        src={src}
        alt={city}
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (src.startsWith('/cities/')) {
            setSrc(`/city-photo?name=${encodeURIComponent(photoName)}`);
          } else if (src.startsWith('/city-photo')) {
            setSrc(`${PHOTO_PROXY_BASE}/city-photo?name=${encodeURIComponent(photoName)}`);
          } else {
            setVisible(false);
          }
        }}
      />
      {loaded && (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent" aria-hidden="true" />
          <div className="absolute bottom-4 left-4 right-4">
            <h3 className="text-white font-semibold text-sm sm:text-base leading-tight">{city}</h3>
            <p className="text-white/90 text-[10px] sm:text-xs">{credit}</p>
          </div>
        </>
      )}
    </div>
  );
};
