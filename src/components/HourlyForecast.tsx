import type { WeatherData } from '../services/weatherService';
import { getWeatherIcon } from '../services/weatherService';
import type { Translations, Language } from '../i18n/translations';
import { translations } from '../i18n/translations';

interface HourlyForecastProps {
  data: WeatherData;
  t: Translations['forecast']['hourly'];
  temperatureUnit: 'celsius' | 'fahrenheit';
  lang: Language;
}

export const HourlyForecast = ({ data, t, temperatureUnit, lang }: HourlyForecastProps) => {
  const { hourly } = data;
  
  // Show next 24 hours
  const next24Hours = hourly.time.slice(0, 24).map((time, index) => ({
    time,
    temperature: hourly.temperature_2m[index],
    precipitation: hourly.precipitation_probability[index],
    weatherCode: hourly.weather_code[index],
  }));

  const formatHour = (timeString: string) => {
    return new Date(timeString).toLocaleTimeString(lang === 'zh' ? 'zh-CN' : 'en-US', {
      hour: 'numeric',
    });
  };

  // Chart calculations
  const temps = next24Hours.map(h => h.temperature);
  const minTemp = Math.min(...temps);
  const maxTemp = Math.max(...temps);
  const tempRange = maxTemp - minTemp || 1; // Avoid division by zero
  
  const chartWidth = 24 * 60; // 60px per hour
  const chartHeight = 160;
  const paddingTop = 20;
  const paddingBottom = 30;
  const paddingLeft = 40;
  const paddingRight = 20;
  const usableHeight = chartHeight - paddingTop - paddingBottom;

  const getX = (index: number) => paddingLeft + index * 60;
  const getY = (temp: number) => paddingTop + usableHeight - ((temp - minTemp) / tempRange) * usableHeight;

  // Generate smooth curve path
  const generatePath = () => {
    const points = next24Hours.map((_, i) => ({ x: getX(i), y: getY(temps[i]) }));
    
    // Catmull-Rom spline for smooth curve
    const getPoint = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
    
    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = getPoint(i - 1);
      const p1 = getPoint(i);
      const p2 = getPoint(i + 1);
      const p3 = getPoint(i + 2);
      
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      
      path += ` C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${p2.x} ${p2.y}`;
    }
    return path;
  };

  const chartPath = generatePath();
  
  // Area path (fill under the curve)
  const areaPath = chartPath + ` L ${getX(23)} ${paddingTop + usableHeight} L ${getX(0)} ${paddingTop + usableHeight} Z`;

  // Min/Max labels
  const minIndex = temps.indexOf(minTemp);
  const maxIndex = temps.indexOf(maxTemp);

  // Grid lines data
  const horizontalGrids = [0, 0.25, 0.5, 0.75, 1];
  const verticalGrids = [0, 6, 12, 18, 24];
  const yAxisLabels = [
    { y: paddingTop + 4, value: Math.round(maxTemp), baseline: 'hanging' as const },
    { y: paddingTop + usableHeight / 2 + 4, value: Math.round((maxTemp + minTemp) / 2), baseline: 'middle' as const },
    { y: paddingTop + usableHeight + 4, value: Math.round(minTemp), baseline: 'alphabetic' as const },
  ];

  const tChart = translations[lang].forecast;

  return (
    <div className="glass-card p-6 mb-6">
      <h3 className="text-white text-2xl font-semibold mb-4">{t}</h3>
      
      {/* Temperature Chart */}
      <div className="mb-6 hourly-chart-container">
        <svg 
          width="100%" 
          height={chartHeight} 
          viewBox={`0 0 ${chartWidth + paddingLeft + paddingRight} ${chartHeight}`}
          preserveAspectRatio="none"
          className="w-full"
          role="img"
          aria-label={tChart.temperatureChart}
        >
          <defs>
            <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="lineGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          
          {/* Grid lines - horizontal */}
          <g stroke="white" strokeOpacity="0.08" strokeWidth="1">
            {horizontalGrids.map((ratio, i) => (
              <line
                key={i}
                x1={paddingLeft}
                y1={paddingTop + usableHeight * ratio}
                x2={paddingLeft + chartWidth}
                y2={paddingTop + usableHeight * ratio}
              />
            ))}
          </g>
          
          {/* Grid lines - vertical (every 6 hours) */}
          <g stroke="white" strokeOpacity="0.08" strokeWidth="1">
            {verticalGrids.map((hour, i) => (
              <line
                key={i}
                x1={paddingLeft + hour * 60}
                y1={paddingTop}
                x2={paddingLeft + hour * 60}
                y2={paddingTop + usableHeight}
              />
            ))}
          </g>
          
          {/* Y-axis temperature labels */}
          <g fontSize="10" fill="white" fillOpacity="0.6" fontFamily="system-ui">
            {yAxisLabels.map((label, i) => (
              <text
                key={i}
                x={paddingLeft - 8}
                y={label.y}
                textAnchor="end"
                dominantBaseline={label.baseline}
              >
                {label.value}°
              </text>
            ))}
          </g>
          
          {/* X-axis hour labels (every 6 hours) */}
          <g fontSize="10" fill="white" fillOpacity="0.6" fontFamily="system-ui" textAnchor="middle">
            {verticalGrids.map((hour) => (
              <text key={hour} x={paddingLeft + hour * 60} y={chartHeight - 4} dominantBaseline="alphabetic">
                {hour === 24 ? '00' : hour.toString().padStart(2, '0')}
              </text>
            ))}
          </g>
          
          {/* Area fill */}
          <path
            d={areaPath}
            fill="url(#tempGradient)"
            stroke="none"
          />
          
          {/* Line */}
          <path
            d={chartPath}
            fill="none"
            stroke="url(#lineGradient)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="drop-shadow(0 0 4px #fbbf2480)"
          />
          
          {/* Temperature points */}
          <g>
            {next24Hours.map((hour, index) => (
              <g key={index}>
                <circle
                  cx={getX(index)}
                  cy={getY(hour.temperature)}
                  r={4}
                  fill="#fbbf24"
                  stroke="white"
                  strokeWidth={2}
                  filter="drop-shadow(0 0 4px #fbbf24)"
                />
                {/* Temperature value on hover - shown via CSS */}
                <text
                  x={getX(index)}
                  y={getY(hour.temperature) - 12}
                  textAnchor="middle"
                  dominantBaseline="alphabetic"
                  fontSize="11"
                  fontWeight="600"
                  fill="white"
                  fillOpacity="0.9"
                  fontFamily="system-ui"
                  className="temp-label"
                >
                  {Math.round(hour.temperature)}°
                </text>
              </g>
            ))}
          </g>
          
          {/* Min/Max markers */}
          <g>
            {/* Min temp marker */}
            <circle
              cx={getX(minIndex)}
              cy={getY(minTemp)}
              r={6}
              fill="none"
              stroke="#06b6d4"
              strokeWidth={2}
              strokeDasharray="4 2"
            />
            <text
              x={getX(minIndex)}
              y={getY(minTemp) - 10}
              textAnchor="middle"
              dominantBaseline="alphabetic"
              fontSize="9"
              fill="#06b6d4"
              fontWeight="600"
              fontFamily="system-ui"
            >
              {tChart.minTemp}
            </text>
            
            {/* Max temp marker */}
            <circle
              cx={getX(maxIndex)}
              cy={getY(maxTemp)}
              r={6}
              fill="none"
              stroke="#f97316"
              strokeWidth={2}
              strokeDasharray="4 2"
            />
            <text
              x={getX(maxIndex)}
              y={getY(maxTemp) - 10}
              textAnchor="middle"
              dominantBaseline="alphabetic"
              fontSize="9"
              fill="#f97316"
              fontWeight="600"
              fontFamily="system-ui"
            >
              {tChart.maxTemp}
            </text>
          </g>
        </svg>
      </div>
      
      {/* Hourly cards */}
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max">
          {next24Hours.map((hour, index) => (
            <div
              key={index}
              className="flex flex-col items-center p-4 bg-white/5 rounded-xl backdrop-blur-sm min-w-[100px] hover:bg-white/10 transition-all duration-300 hover:scale-105"
            >
              <div className="text-white/80 text-sm mb-2">
                {formatHour(hour.time)}
              </div>
              
              <div className="text-4xl mb-2" role="img" aria-label="weather icon">
                {getWeatherIcon(hour.weatherCode)}
              </div>
              
              <div className="text-white text-xl font-semibold mb-2">
                {Math.round(hour.temperature)}°{temperatureUnit === 'fahrenheit' ? 'F' : 'C'}
              </div>
              
              <div className="text-blue-200 text-sm flex items-center gap-1">
                <span>💧</span>
                <span>{hour.precipitation}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};