import { useEffect, useState } from 'react';
import type { Translations, Language } from '../i18n/translations';

interface NominatimLocation {
  lat: string;
  lon: string;
  display_name: string;
}

interface LocationSearchProps {
  onLocationSelect: (latitude: number, longitude: number, cityName: string) => void;
  onCurrentLocation: () => void;
  t: Translations['search'];
  lang: Language;
}

export const LocationSearch = ({ onLocationSelect, onCurrentLocation, t, lang }: LocationSearchProps) => {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<NominatimLocation[]>([]);

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(trimmedQuery)}&format=json&limit=5&accept-language=${lang}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error('Search request failed');
        setSuggestions(await response.json());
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

  const selectLocation = (location: NominatimLocation) => {
    onLocationSelect(parseFloat(location.lat), parseFloat(location.lon), location.display_name);
    setQuery('');
    setSuggestions([]);
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (suggestions[0]) selectLocation(suggestions[0]);
  };

  return (
    <div className="w-full max-w-md animate-fade-in stagger-2">
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.placeholder}
            className="w-full px-4 py-3.5 bg-white/10 border border-white/20 rounded-full text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent backdrop-blur-md"
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-50 w-full mt-2 overflow-hidden rounded-2xl border border-white/40 bg-slate-950 text-left shadow-2xl ring-1 ring-black/50 divide-y divide-white/10">
              {suggestions.map((location) => (
                <li key={`${location.lat}-${location.lon}`}>
                  <button
                    type="button"
                    onClick={() => selectLocation(location)}
                    className="w-full px-4 py-3 text-left text-sm text-white/95 hover:bg-sky-500/30 focus:bg-sky-500/30 transition-colors"
                  >
                    {location.display_name}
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
