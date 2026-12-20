import { useEffect, useRef, useState } from 'react';
import { photoCache, readStoredPhoto, writeStoredPhoto } from '../utils/cityPhotoCache';

interface CityPhotoProps {
  /** Display name, e.g. "Beijing, China" or "San Jose". */
  city: string;
  /** Localized credit line, e.g. "Photo: Wikimedia Commons". */
  credit: string;
  /** Fires whenever the card visibility changes (loading placeholder or photo both count). */
  onShownChange?: (visible: boolean) => void;
}

/**
 * Wikipedia pageimages API, no key required.
 * Tries the full city string first, then the part before the first comma.
 * Returns a thumbnail source URL or null.
 */
const fetchCityPhoto = async (name: string): Promise<string | null> => {
  const lookup = async (titles: string): Promise<string | null> => {
    const response = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(titles)}&prop=pageimages&format=json&pithumbsize=800&origin=*`,
    );
    if (!response.ok) return null;
    const data = await response.json();
    const pages = data?.query?.pages;
    if (!pages || typeof pages !== 'object') return null;
    for (const pageId of Object.keys(pages)) {
      const page = (pages as Record<string, { thumbnail?: { source?: string } }>)[pageId];
      if (page?.thumbnail?.source) return page.thumbnail.source;
    }
    return null;
  };

  let source = await lookup(name);
  if (!source) {
    const beforeComma = name.split(',')[0].trim();
    if (beforeComma && beforeComma !== name) {
      source = await lookup(beforeComma);
    }
  }
  if (!source) {
    // Title lookup misses disambiguation pages (e.g. "San Jose" has no image;
    // "San Jose, California" does). Fall back to Wikipedia search.
    try {
      const q = encodeURIComponent(name.replace(/,/g, ' '));
      const res = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${q}&gsrlimit=3&prop=pageimages&format=json&pithumbsize=800&origin=*`,
      );
      if (res.ok) {
        const data = await res.json();
        const pages = Object.values(data?.query?.pages ?? {}) as Array<{
          index?: number;
          title?: string;
          thumbnail?: { source?: string };
        }>;
        pages.sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
        const cityName = name.split(',')[0].trim().toLowerCase();
        const preferred = pages.find(
          (pg) => pg.thumbnail?.source && pg.title?.toLowerCase().startsWith(cityName),
        );
        source =
          preferred?.thumbnail?.source ??
          pages.find((pg) => pg.thumbnail?.source)?.thumbnail?.source ??
          null;
      }
    } catch {
      source = null;
    }
  }
  return source ?? null;
};

export const CityPhoto = ({ city, credit, onShownChange }: CityPhotoProps) => {
  // Initialize from cache during render so there is no flash when the city
  // (re)mounts; the component is keyed by city so it remounts on city change.
  const cached = readStoredPhoto(city);
  const [photoUrl, setPhotoUrl] = useState<string | null>(cached ?? null);
  const [loading, setLoading] = useState(cached === undefined);
  const [visible, setVisible] = useState(cached !== null);
  const latestRequest = useRef(0);

  // Notify the parent so the hero grid can expand/shrink. This is a prop call,
  // so the parent's state update happens outside this effect's synchronous body.
  useEffect(() => {
    onShownChange?.(visible);
  }, [visible, onShownChange]);

  useEffect(() => {
    // Already served from cache during render; nothing to fetch.
    const stored = readStoredPhoto(city);
    if (stored !== undefined) return;

    let cancelled = false;
    const requestId = ++latestRequest.current;

    fetchCityPhoto(city)
      .then((url) => {
        // Ignore stale results if the city changed while the request was in flight.
        if (cancelled || requestId !== latestRequest.current) return;
        photoCache.set(city, url);
        writeStoredPhoto(city, url);
        setPhotoUrl(url);
        setLoading(false);
        setVisible(url !== null);
      })
      .catch(() => {
        if (cancelled || requestId !== latestRequest.current) return;
        photoCache.set(city, null);
        writeStoredPhoto(city, null);
        setLoading(false);
        setVisible(false);
      });

    return () => {
      cancelled = true;
    };
  }, [city]);

  const handleError = () => {
    // Hide the card on broken image and remember the miss so it is not retried.
    photoCache.set(city, null);
    writeStoredPhoto(city, null);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="relative w-full h-full min-h-[160px] lg:min-h-[200px] rounded-3xl border border-white/25 bg-white/10 overflow-hidden">
      {loading ? (
        // Subtle glass placeholder with the same dimensions so the layout never shifts.
        <div className="absolute inset-0 bg-white/15 backdrop-blur-sm animate-pulse" aria-hidden="true" />
      ) : (
        <>
          <img
            src={photoUrl!}
            alt={city}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
            onError={handleError}
          />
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
