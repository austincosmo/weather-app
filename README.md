# Weather Forecast App 🌦️

A beautiful, modern weather forecast application built with React, TypeScript, Tailwind CSS, and powered by the Open-Meteo API.

## Features ✨

- **Bilingual UI**: Full English / 中文 interface with a language toggle, plus °C/°F unit switching
- **Location Search**: Search any city worldwide with autocomplete suggestions, or use your current location (reverse-geocoded)
- **City Photo**: A photo card for the selected city (curated images for major cities, automatic Wikipedia lookup for others)
- **Current Conditions**: Temperature, feels-like, humidity, wind speed/direction, precipitation, UV index, air quality (AQI + PM2.5), sunrise/sunset
- **Forecast Tab**: Hourly forecast chart for the next 24 hours and a 7-day outlook with temperature range bars
- **Past 10 Days Tab**: The last 10 days of observed weather — trend chart plus daily rows with condition, precipitation, and low–high range bars
- **History Tab**: Historical weather from the ERA5 reanalysis archive (back to 1940) — presets for last 30/90 days, 12 months, same month last year, or a custom date range; chart with daily mean, min–max band, rain bars, and humidity line; summary tiles (average/high/low temperature, humidity, max wind, rain total, hottest/coldest, heating/cooling degree days)
- **Downloadable Data**: Export history as CSV or JSON with full daily rows (temperature max/mean/min, humidity max/mean/min, precipitation, max wind), in metric (°C, mm, km/h) or imperial (°F, inches, mph) units, or copy a text summary
- **Beautiful UI**: Apple Weather-style glassmorphism, condition-aware animated backgrounds
- **Responsive Design**: Works on desktop, tablet, and mobile; installable as a PWA
- **No API Key Required**: Uses the free Open-Meteo API

## Tech Stack 🛠️

- **Frontend Framework**: React 19 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with custom glassmorphism effects
- **Package Manager**: pnpm
- **Weather API**: [Open-Meteo](https://open-meteo.com/) forecast + ERA5 archive APIs - free, no key
- **Geocoding**: Photon (Komoot) for city-search autocomplete, with Open-Meteo Geocoding API as fallback; Nominatim only for single reverse-geocode lookups ("my location")

## Installation 📦

1. Clone the repository:
```bash
git clone <repository-url>
cd weather-app
```

2. Install dependencies using pnpm:
```bash
pnpm install
```

3. Start the development server:
```bash
pnpm run dev
```

4. Open your browser and navigate to `http://localhost:5173`

## Environment variables 🔧

| Variable | Default | Description |
|---|---|---|
| `VITE_PHOTO_PROXY_BASE` | `https://weather.digitalenergy.work` | Base URL of the city-photo proxy fallback used for cities without a curated static photo. |

## Usage 🚀

1. When you first open the app, it will request permission to access your location
2. Allow location access to get weather data for your current location
3. The app will display current conditions and a detail panel, with three tabs:
   - **Forecast** — hourly chart and 7-day forecast with min/max temperatures, precipitation, and sunrise/sunset times
   - **Past 10 Days** — recent observed weather with a trend chart and daily rows
   - **History** — pick a preset or custom range, view the chart and summary tiles, then download CSV/JSON (metric or imperial) or copy the summary
4. Switch language （中文/EN) and units (°C/°F) from the header; share links carry city, language, and unit in the URL

## Project Structure 📁

```
weather-app/
├── src/
│   ├── components/
│   │   ├── HourlyForecast.tsx    # 24-hour forecast chart
│   │   ├── DailyForecast.tsx     # 7-day forecast
│   │   ├── LocationSearch.tsx    # City autocomplete (Photon primary, Open-Meteo fallback)
│   │   ├── WeatherIcon.tsx       # Animated condition icons
│   │   ├── CityPhoto.tsx         # City photo card
│   │   ├── Loading.tsx           # Loading state component
│   │   └── ErrorDisplay.tsx      # Error handling component
│   ├── components/Tabs/
│   │   ├── TabBar.tsx            # Forecast / Past 10 Days / History tabs
│   │   ├── PastTenDays.tsx       # Past 10 days observed weather
│   │   ├── HistoryTab.tsx        # ERA5 archive history
│   │   └── HistoryChart.tsx      # History chart
│   ├── services/
│   │   └── weatherService.ts     # API integration & utilities
│   ├── utils/
│   │   ├── calendar.ts           # Calendar date helpers
│   │   └── storage.ts            # Safe localStorage wrapper + coordinate validator
│   ├── i18n/
│   │   └── translations.ts       # EN / 中文 strings
│   ├── App.tsx                   # Main application component
│   ├── main.tsx                  # Application entry point
│   └── index.css                 # Global styles & Tailwind config
├── functions/
│   └── city-photo.js             # Cloudflare city-photo proxy
├── index.html
├── tailwind.config.js
├── postcss.config.js
└── package.json
```

## API Information 🌐

This app uses the **Open-Meteo API**, which provides:
- Free weather forecast data
- No API key required
- Global coverage
- Hourly and daily forecasts
- Multiple weather variables

### Weather Data Includes:
- Temperature (current, feels like, min/max)
- Humidity
- Wind speed and direction
- Precipitation probability and amount
- Weather conditions (WMO weather codes)
- Sunrise and sunset times

## Features in Detail 🔍

### Current Weather
- Large temperature display with weather icon
- Feels-like temperature
- Humidity percentage
- Wind speed
- Current precipitation
- Last update timestamp

### Hourly Forecast
- Next 24 hours of weather
- Temperature for each hour
- Precipitation probability
- Weather condition icons
- Scrollable horizontal layout

### 7-Day Forecast
- Daily high and low temperatures
- Weather condition descriptions
- Precipitation totals
- Sunrise and sunset times
- Responsive card layout

## Customization 🎨

### Colors
The app uses a custom color palette defined in `tailwind.config.js`:
- `weather-blue`: Primary blue color
- `weather-light`: Light accent color
- `weather-dark`: Dark background color

### Styling
Custom CSS classes are defined in `src/index.css`:
- `.glass-card`: Glassmorphism effect
- `.weather-card`: Interactive weather card with hover effects

## Browser Compatibility 🌐

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Requires JavaScript enabled
- Requires geolocation API support

## Performance ⚡

- Fast initial load with Vite
- Optimized React components
- Minimal API calls
- Efficient state management
- Responsive images and icons

## Privacy 🔒

- Coordinates are sent to Open-Meteo (weather data), Open-Meteo/Nominatim (geocoding) and Wikimedia (city photos) solely to fetch data; nothing is tied to an account.
- City search is served by Photon (Komoot) with Open-Meteo as fallback; geocoding resolves only the place you search for and is never tied to an account. Map data: © OpenStreetMap contributors.
- Preferences (language, temperature unit, last location) are stored in your browser's localStorage only; they are never transmitted.
- No accounts, no cookies, no tracking or analytics.
- Shared links contain only rounded coordinates (2 decimals), language and unit — no precise location is exposed in the URL.

## License 📄

This project is open source and available under the MIT License.

## Credits 🙏

- Weather data provided by [Open-Meteo](https://open-meteo.com/)
- Geocoding by [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/)
- City photos: [Wikimedia Commons](https://commons.wikimedia.org/) (curated static photos for major cities; others fall back to the city-photo proxy). Per-card credit "Photo: Wikimedia Commons" is shown on the photo card when no per-photo credit is available in the repo.
- Geocoding: [Photon (Komoot)](https://photon.komoot.io/) (primary) with [Open-Meteo](https://open-meteo.com/) geocoding as fallback; [OpenStreetMap](https://www.openstreetmap.org/) data via Nominatim for reverse lookups ("my location").
- Built with [React](https://react.dev/) and [Vite](https://vitejs.dev/)
- Styled with [Tailwind CSS](https://tailwindcss.com/)

## Contributing 🤝

Contributions are welcome! Feel free to submit issues and pull requests.

## Support 💬

If you encounter any issues or have questions, please open an issue on the repository.

---

**Enjoy your weather forecast!** ☀️🌧️⛈️❄️
