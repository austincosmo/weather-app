# Weather Forecast App 🌦️

A beautiful, modern weather forecast application built with React, TypeScript, Tailwind CSS, and powered by the Open-Meteo API.

## Features ✨

- **Location Search**: Search for weather in any city worldwide (e.g., New York, London, Tokyo, Paris)
- **Default Location**: Automatically loads San Jose, CA weather on startup
- **Real-time Weather Data**: Get current weather conditions for any location
- **Hourly Forecast**: View detailed hourly weather predictions for the next 24 hours
- **7-Day Forecast**: Plan ahead with a comprehensive 7-day weather outlook
- **Beautiful UI**: Modern glassmorphism design with smooth animations
- **Responsive Design**: Works perfectly on desktop, tablet, and mobile devices
- **No API Key Required**: Uses free Open-Meteo API

## Tech Stack 🛠️

- **Frontend Framework**: React 19 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with custom glassmorphism effects
- **Package Manager**: pnpm
- **Weather API**: [Open-Meteo](https://open-meteo.com/) - Free weather API
- **Geocoding**: OpenStreetMap Nominatim API

## Installation 📦

1. Clone the repository:
```bash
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

## Usage 🚀

1. When you first open the app, it will request permission to access your location
2. Allow location access to get weather data for your current location
3. The app will display:
   - Current weather conditions with temperature, humidity, wind speed, and precipitation
   - Hourly forecast for the next 24 hours
   - 7-day forecast with min/max temperatures, precipitation, and sunrise/sunset times
4. Click the "Refresh Data" button to update the weather information

## Project Structure 📁

```
weather-app/
├── src/
│   ├── components/
│   │   ├── CurrentWeather.tsx    # Current weather display
│   │   ├── HourlyForecast.tsx    # 24-hour forecast
│   │   ├── DailyForecast.tsx     # 7-day forecast
│   │   ├── Loading.tsx           # Loading state component
│   │   └── ErrorDisplay.tsx      # Error handling component
│   ├── services/
│   │   └── weatherService.ts     # API integration & utilities
│   ├── App.tsx                   # Main application component
│   ├── main.tsx                  # Application entry point
│   └── index.css                 # Global styles & Tailwind config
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

- Location data is only used to fetch weather information
- No data is stored or transmitted to third parties
- All API calls are made directly to Open-Meteo and OpenStreetMap
- No cookies or tracking

## License 📄

This project is open source and available under the MIT License.

## Credits 🙏

- Weather data provided by [Open-Meteo](https://open-meteo.com/)
- Geocoding by [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/)
- Built with [React](https://react.dev/) and [Vite](https://vitejs.dev/)
- Styled with [Tailwind CSS](https://tailwindcss.com/)

## Contributing 🤝

Contributions are welcome! Feel free to submit issues and pull requests.

## Support 💬

If you encounter any issues or have questions, please open an issue on the repository.

---

**Enjoy your weather forecast!** ☀️🌧️⛈️❄️
