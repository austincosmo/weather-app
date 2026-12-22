import type { WeatherData } from '../services/weatherService';
import { WeatherIcon } from './WeatherIcon';
import { convertTemp } from '../utils/units';
import type { Translations, Language } from '../i18n/translations';
import { translations } from '../i18n/translations';
import { useRef } from 'react';
import { useChartSvgHeight } from '../utils/chart';

interface HourlyForecastProps {
  data: WeatherData;
  t: Translations['forecast']['hourly'];
  temperatureUnit: 'celsius' | 'fahrenheit';
  lang: Language;
}

export const HourlyForecast = ({ data, t, temperatureUnit, lang }: HourlyForecastProps) => {
  const { hourly, current } = data;

  // Show the next 24 hours starting at the location's current hour.
  // current.time and hourly.time are location-local ISO strings, so a
  // string comparison on the hour prefix works across time zones.
  const currentHour = current.time.slice(0, 13);
  const found = hourly.time.findIndex((time) => time.slice(0, 13) >= currentHour);
  const startIndex = found >= 0 ? found : 0;
  const next24Hours = hourly.time.slice(startIndex, startIndex + 24).map((time, offset) => {
    const index = startIndex + offset;
    return {
      time,
      temperature: hourly.temperature_2m[index],
      precipitation: hourly.precipitation_probability[index],
      weatherCode: hourly.weather_code[index],
      isDay: hourly.is_day[index],
    };
  });

  const formatHour = (timeString: string) => {
    // Parse the hour straight from the ISO string; never new Date(...).toLocaleTimeString,
    // which would apply the browser's timezone offset to location-local times.
    const hour = Number(timeString.slice(11, 13));
    if (lang === 'zh') return `${hour}时`;
    return hour === 0 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`;
  };

  // Convert stored Celsius temperatures for display in the selected unit.
  const displayTemp = (c: number) => Math.round(convertTemp(c, temperatureUnit) as number);

  // Chart calculations
  const temps = next24Hours.map(h => displayTemp(h.temperature));
  const minTemp = Math.min(...temps);
  const maxTemp = Math.max(...temps);
  const tempRange = maxTemp - minTemp || 1; // Avoid division by zero

  const chartWidth = 24 * 60; // 60px per hour
  const chartHeight = 182;
  const paddingTop = 20;
  const paddingBottom = 47; // room for Min label below curve + x-axis labels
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

  const tChart = translations[lang].forecast;

  // Chart summary for the aria-label (min / max / avg, localized).
  const avgTemp =
    temps.length > 0 ? Math.round(temps.reduce((a, b) => a + b, 0) / temps.length) : 0;
  const chartAriaLabel = `${tChart.temperatureChart}. ${tChart.minTemp} ${minTemp}°, ${tChart.maxTemp} ${maxTemp}°, ${tChart.avgTemp} ${avgTemp}°.`;

  // Measure the container so the SVG keeps its logical aspect ratio (no
  // preserveAspectRatio="none" distortion) at any width.
  const chartRef = useRef<HTMLDivElement | null>(null);
  const svgHeight = useChartSvgHeight(
    chartRef,
    chartWidth + paddingLeft + paddingRight,
    chartHeight
  );

  // Min/Max labels
  const minIndex = temps.indexOf(minTemp);
  const maxIndex = temps.indexOf(maxTemp);

  // Grid lines data
  const horizontalGrids = [0, 0.25, 0.5, 0.75, 1];
  const lastIndex = next24Hours.length - 1;
  const labelIndices = [0, 6, 12, 18].filter((i) => i <= lastIndex);
  if (!labelIndices.includes(lastIndex)) labelIndices.push(lastIndex);
  const yAxisLabels = [
    { y: paddingTop + 4, value: Math.round(maxTemp), baseline: 'hanging' as const },
    { y: paddingTop + usableHeight / 2 + 4, value: Math.round((maxTemp + minTemp) / 2), baseline: 'middle' as const },
    { y: paddingTop + usableHeight + 4, value: Math.round(minTemp), baseline: 'alphabetic' as const },
  ];

  return (
    <div className="glass-card p-6 mb-6 animate-fade-in stagger-4">
      <h3 className="text-white text-2xl font-semibold mb-6">{t}</h3>

      {/* Temperature Chart */}
      <div className="mb-6" ref={chartRef}>
        <svg
          width="100%"
          height={svgHeight}
          viewBox={`0 0 ${chartWidth + paddingLeft + paddingRight} ${chartHeight}`}
          className="w-full"
          role="img"
          aria-label={chartAriaLabel}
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

          {/* Grid lines - vertical (every 6 hours from the first data point, plus the final point). */}
          <g stroke="white" strokeOpacity="0.08" strokeWidth="1">
            {labelIndices.map((index) => (
              <line
                key={index}
                x1={getX(index)}
                y1={paddingTop}
                x2={getX(index)}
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

          {/* X-axis hour labels from actual timestamps (every 6h from first point + final). */}
          <g fontSize="10" fill="white" fillOpacity="0.6" fontFamily="system-ui" textAnchor="middle">
            {labelIndices.map((index) => (
              <text key={index} x={getX(index)} y={chartHeight - 4} dominantBaseline="alphabetic">
                {formatHour(next24Hours[index].time)}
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
          />

          {/* Temperature points */}
          <g>
            {next24Hours.map((hour, index) => (
              <g key={index}>
                <circle
                  cx={getX(index)}
                  cy={getY(temps[index])}
                  r={4}
                  fill="#fbbf24"
                  stroke="white"
                  strokeWidth={2}
                />
                <text
                  x={getX(index)}
                  y={getY(temps[index]) - 12}
                  textAnchor="middle"
                  dominantBaseline="alphabetic"
                  fontSize="11"
                  fontWeight="600"
                  fill="white"
                  fillOpacity="0.9"
                  fontFamily="system-ui"
                  // Hide per-point temperature labels on narrow screens so
                  // densely spaced dots keep readable labels (shown from sm up).
                  className="temp-label hidden sm:block"
                >
                  {displayTemp(hour.temperature)}°
                </text>
              </g>
            ))}
          </g>

          {/* Min/Max markers */}
          <g>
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
              y={getY(minTemp) + 18}
              textAnchor="middle"
              dominantBaseline="hanging"
              fontSize="10"
              fill="#06b6d4"
              fontWeight="600"
              fontFamily="system-ui"
            >
              {tChart.minTemp}
            </text>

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
              y={getY(maxTemp) + 18}
              textAnchor="middle"
              dominantBaseline="hanging"
              fontSize="10"
              fill="#f97316"
              fontWeight="600"
              fontFamily="system-ui"
            >
              {tChart.maxTemp}
            </text>
          </g>
        </svg>
      </div>

      {/* Hourly cards - horizontal scroll strip on narrow screens */}
      <div className="overflow-x-auto scrollbar-hide pb-4">
        <div className="flex gap-3 min-w-max">
          {next24Hours.map((hour, index) => (
            <div
              key={index}
              className="flex flex-col items-center p-3 sm:p-4 bg-white/5 rounded-2xl backdrop-blur-sm border border-white/10 min-w-[80px] sm:min-w-[96px]"
            >
              <div className="text-white/80 text-sm sm:text-base mb-2">
                {formatHour(hour.time)}
              </div>

              <WeatherIcon code={hour.weatherCode} isDay={hour.isDay} size={32} className="mb-2" />

              <div className="text-white text-sm sm:text-base font-medium mb-1">
                {displayTemp(hour.temperature)}°{temperatureUnit === 'fahrenheit' ? 'F' : 'C'}
              </div>

              <div className="text-blue-200 text-xs sm:text-sm flex items-center gap-1">
                <span className="text-current" aria-hidden="true">•</span>
                <span>{hour.precipitation}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
