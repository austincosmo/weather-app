import type { Translations, Language } from '../i18n/translations';

interface LocationSearchProps {
  onLocationSelect: (latitude: number, longitude: number, cityName: string) => void;
  t: Translations['search'];
  lang: Language;
}

export const LocationSearch = ({ onLocationSelect, t, lang }: LocationSearchProps) => {
  const handleCitySearch = async (cityName: string) => {
    if (!cityName.trim()) return;

    try {
      // Use OpenStreetMap Nominatim API for geocoding with language support
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cityName)}&format=json&limit=1&accept-language=${lang}`
      );
      const data = await response.json();

      if (data && data.length > 0) {
        const location = data[0];
        onLocationSelect(
          parseFloat(location.lat),
          parseFloat(location.lon),
          location.display_name.split(',')[0]
        );
      } else {
        alert('City not found. Please try another search.');
      }
    } catch (error) {
      console.error('Error searching for city:', error);
      alert('Failed to search for city. Please try again.');
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const city = formData.get('city') as string;
    handleCitySearch(city);
  };

  return (
    <div className="glass-card p-4 mb-6">
      <form onSubmit={handleSubmit} className="flex gap-3">
        <input
          type="text"
          name="city"
          placeholder={t.placeholder}
          className="flex-1 px-4 py-3 bg-white/10 border border-white/30 rounded-xl text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent backdrop-blur-sm"
        />
        <button
          type="submit"
          className="px-6 py-3 bg-white/20 hover:bg-white/30 text-white rounded-xl font-semibold transition-all duration-300 hover:scale-105 backdrop-blur-sm whitespace-nowrap"
        >
          {t.button}
        </button>
      </form>
    </div>
  );
};
