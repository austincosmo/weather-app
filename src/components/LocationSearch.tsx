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
    <div className="glass-card p-4 mb-6">
      <form onSubmit={handleSubmit} className="flex gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.placeholder}
            className="w-full px-4 py-3 bg-white/10 border border-white/30 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent backdrop-blur-sm"
          />
          {suggestions.length > 0 && (
            <ul className="absolute z-10 w-full mt-2 overflow-hidden rounded-xl border border-white/20 bg-slate-900/95 text-left shadow-xl backdrop-blur-md">
              {suggestions.map((location) => (
                <li key={`${location.lat}-${location.lon}`}>
                  <button
                    type="button"
                    onClick={() => selectLocation(location)}
                    className="w-full px-4 py-3 text-left text-sm text-white hover:bg-white/15 transition-colors"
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
          className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white rounded-xl font-semibold transition-all duration-300 hover:scale-105 backdrop-blur-sm whitespace-nowrap"
        >
          {t.button}
        </button>
        <button
          type="button"
          onClick={onCurrentLocation}
          className="px-4 py-3 bg-white/20 hover:bg-white/30 text-white rounded-xl font-semibold transition-all duration-300 hover:scale-105 backdrop-blur-sm whitespace-nowrap"
        >
          {t.myLocation}
        </button>
      </form>
    </div>
  );
};
