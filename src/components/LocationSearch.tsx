import { useCallback, useEffect, useRef, useState } from 'react';
import type { Translations, Language } from '../i18n/translations';

interface GeocodingResult {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

interface Suggestion {
  name: string;
  admin1: string | undefined;
  country: string | undefined;
  lat: number;
  lon: number;
  displayName: string;
}

interface LocationSearchProps {
  onLocationSelect: (latitude: number, longitude: number, cityName: string) => void;
  onCurrentLocation: () => void;
  t: Translations['search'];
  lang: Language;
}

const GEOCODING_BASE = 'https://geocoding-api.open-meteo.com/v1/search';
const PHOTON_BASE = 'https://photon.komoot.io/api/';

export const LocationSearch = ({ onLocationSelect, onCurrentLocation, t, lang }: LocationSearchProps) => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  // Wrapper ref containing both the input and the suggestions list, so an
  // outside click is measured from the whole search control (clicking a
  // suggestion must not dismiss the list before its click handler runs).
  const wrapperRef = useRef<HTMLDivElement>(null);
  const LISTBOX_ID = 'city-search-listbox';

  // Open/close and highlight tracking for the combobox.
  const open = suggestions.length > 0;
  const setQueryAndReset = (value: string) => {
    setQuery(value);
    setSuggestions([]);
    setHighlightedIndex(-1);
  };

  const selectLocation = useCallback(
    (location: Suggestion) => {
      onLocationSelect(location.lat, location.lon, location.displayName);
      setQueryAndReset('');
    },
    [onLocationSelect]
  );

  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (!open) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, -1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const highlighted = suggestions[highlightedIndex];
      if (highlighted) selectLocation(highlighted);
      else if (suggestions[0]) selectLocation(suggestions[0]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      // Escape explicitly closes the suggestions (keeping the typed query).
      setSuggestions([]);
      setHighlightedIndex(-1);
    }
  }, [open, suggestions, highlightedIndex, selectLocation]);

  // Select the first suggestion on submit.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (suggestions[0]) selectLocation(suggestions[0]);
  };

  // Clicking outside the search clears the suggestions. The wrapper ref
  // contains the input and the suggestions list, so clicking a suggestion
  // keeps the list open long enough for its click handler to select it.
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setSuggestions([]);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    const trimmedQuery = query.trim();
    // Do not reuse results from the previous search language.
    setSuggestions([]);
    setHighlightedIndex(-1);
    if (trimmedQuery.length < 2) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      // Photon (OSM) primary: far better Chinese county coverage than
      // GeoNames (e.g. 金溪县 exists; no same-name village noise for 北京).
      // No zh lang support, but Chinese names return correctly by default.
      // Open-Meteo geocoding remains the fallback on error/empty.
      const searchPhoton = async (): Promise<Suggestion[]> => {
        const params = new URLSearchParams({ q: trimmedQuery, limit: '8' });
        if (lang === 'en') params.set('lang', 'en');
        const response = await fetch(`${PHOTON_BASE}?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error('Photon search failed');
        const data = await response.json();
        const seen = new Set<string>();
        const out: Suggestion[] = [];
        for (const f of data?.features ?? []) {
          const props = f?.properties ?? {};
          const coords = f?.geometry?.coordinates;
          if (!props.name || !Array.isArray(coords)) continue;
          // Allow-list: keep only OSM places (osm_key=place). Streets, POIs,
          // buildings, and anything without osm_key=place are dropped so they
          // can never break photo lookup or weather lookup.
          if (props.osm_key !== 'place') continue;
          const displayName = [props.name, props.state, props.country].filter(Boolean).join(', ');
          if (seen.has(displayName)) continue;
          seen.add(displayName);
          out.push({ name: props.name, admin1: props.state, country: props.country, lat: coords[1], lon: coords[0], displayName });
        }
        return out;
      };
      const searchOpenMeteo = async (): Promise<Suggestion[]> => {
        const response = await fetch(
          `${GEOCODING_BASE}?${new URLSearchParams({
            name: trimmedQuery,
            count: '8',
            language: /[\u4e00-\u9fff]/.test(trimmedQuery) ? 'zh' : lang,
            format: 'json',
          })}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error('Search request failed');
        const data = await response.json();
        const results: GeocodingResult[] = data?.results ?? [];
        return results.map((r) => ({
          name: r.name,
          admin1: r.admin1,
          country: r.country,
          lat: r.latitude,
          lon: r.longitude,
          displayName: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
        }));
      };
      try {
        let results: Suggestion[] = [];
        try {
          results = await searchPhoton();
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') throw error;
        }
        if (results.length === 0) results = await searchOpenMeteo();
        if (controller.signal.aborted) return;
        setSuggestions(results);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          console.error('Error searching for city:', error);
          setSuggestions([]);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, lang]);

  return (
    <div ref={wrapperRef} className="w-full max-w-md animate-fade-in stagger-2">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQueryAndReset(event.target.value)}
            placeholder={t.placeholder}
            role="combobox"
            aria-expanded={open}
            aria-controls={LISTBOX_ID}
            aria-activedescendant={highlightedIndex >= 0 ? `${LISTBOX_ID}-${highlightedIndex}` : undefined}
            onKeyDown={handleKeyDown}
            className="w-full px-4 py-3.5 bg-white/10 border border-white/20 rounded-full text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent backdrop-blur-md"
          />
          {open && (
            <ul
              id={LISTBOX_ID}
              role="listbox"
              className="absolute z-50 w-full mt-2 overflow-hidden rounded-2xl border border-white/40 bg-slate-950 text-left shadow-2xl ring-1 ring-black/50 divide-y divide-white/10"
            >
              {suggestions.map((location, index) => (
                <li key={`${location.lat}-${location.lon}`}>
                  <button
                    type="button"
                    role="option"
                    id={`${LISTBOX_ID}-${index}`}
                    aria-selected={highlightedIndex === index}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectLocation(location)}
                    className={`w-full px-4 py-3 text-left text-sm text-white/95 transition-colors ${
                      highlightedIndex === index ? 'bg-sky-500/30' : 'hover:bg-sky-500/30 focus:bg-sky-500/30'
                    }`}
                  >
                    {location.displayName}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          type="submit"
          className="glass-btn w-[44px] h-[44px] flex items-center justify-center"
          aria-label={t.button}
        >
          ⟶
        </button>
        <button
          type="button"
          onClick={onCurrentLocation}
          className="glass-btn w-[44px] h-[44px] flex items-center justify-center"
          aria-label={t.myLocation}
        >
          ⌖
        </button>
      </form>
    </div>
  );
};
