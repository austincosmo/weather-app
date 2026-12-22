import type { ArchiveDay } from '../../services/weatherService';
import { parseCalendarDate } from '../../utils/calendar';
import type { Language } from '../../i18n/translations';

export type ChartMode = 'daily' | 'monthly';

interface HistoryChartProps {
  points: ArchiveDay[];
  unit: 'celsius' | 'fahrenheit';
  lang: Language;
  mode: ChartMode;
  showRh: boolean;
}

const convertTemp = (c: number, unit: 'celsius' | 'fahrenheit') =>
  unit === 'fahrenheit' ? c * 9 / 5 + 32 : c;

// Catmull-Rom spline through evenly spaced points.
const smoothPath = (points: { x: number; y: number }[]): string => {
  const getPoint = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = getPoint(i - 1);
    const p1 = getPoint(i);
    const p2 = getPoint(i + 1);
    const p3 = getPoint(i + 2);
    path += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${p2.y - (p3.y - p1.y) / 6} ${p2.x} ${p2.y}`;
  }
  return path;
};

export const HistoryChart = ({ points, unit, lang, mode, showRh }: HistoryChartProps) => {
  const n = points.length;
  if (n === 0) return null;

  const chartWidth = 680;
  const chartHeight = 300;
  const paddingLeft = 56;
  const paddingRight = 80; // reserves space inside the viewBox for the right RH % labels
  const paddingTop = 30;
  const plotBottom = 205;
  const plotHeight = plotBottom - paddingTop;
  const rainBarBottom = 245;
  const rainBarMaxHeight = 30;
  const xLabelY = 278;

  const allTemps = points.flatMap((p) => [p.tempMax, p.tempMean, p.tempMin]);
  const tempMin = Math.min(...allTemps);
  const tempMax = Math.max(...allTemps);
  const span = tempMax - tempMin || 1;
  const pad = span * 0.1;
  const tMin = tempMin - pad;
  const tMax = tempMax + pad;

  const getX = (index: number) =>
    paddingLeft + index * ((chartWidth - paddingLeft - paddingRight) / Math.max(n - 1, 1));
  const getY = (celsius: number) => plotBottom - ((celsius - tMin) / (tMax - tMin)) * plotHeight;
  const getRhY = (rh: number) => plotBottom - (rh / 100) * plotHeight;
  const symbol = unit === 'fahrenheit' ? 'F' : 'C';

  const tempAxisValues = [tempMin, (tempMin + tempMax) / 2, tempMax].map((v) => Math.round(convertTemp(v, unit))) as unknown as readonly number[];

  const maxPts = points.map((p, i) => ({ x: getX(i), y: getY(p.tempMax) }));
  const minPts = points.map((p, i) => ({ x: getX(i), y: getY(p.tempMin) }));
  const meanPts = points.map((p, i) => ({ x: getX(i), y: getY(p.tempMean) }));
  const rhPts = points.map((p, i) => ({ x: getX(i), y: getRhY(p.rhMean) }));

  const maxPrecip = Math.max(0, ...points.map((p) => p.precip));

  // Sparse x-axis labels: never overlapping, always show first and last.
  const maxLabels = mode === 'monthly' ? 12 : 8;
  const step = Math.max(1, Math.floor(n / maxLabels));
  const keep: number[] = [];
  for (let i = 0; i < n; i += step) keep.push(i);
  if (keep[keep.length - 1] !== n - 1) keep.push(n - 1);
  const labeled: number[] = [0];
  for (let k = 1; k < keep.length; k++) {
    const i = keep[k];
    const prev = labeled[labeled.length - 1];
    if (i === n - 1 || getX(i) - getX(prev) > 60) labeled.push(i);
  }

  const formatXLabel = (dateString: string) => {
    const parsed = parseCalendarDate(dateString);
    if (!parsed) return dateString;
    const date = new Date(parsed.year, parsed.month - 1, parsed.day, 12);
    return mode === 'monthly'
      ? date.toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', year: '2-digit' })
      : date.toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="mb-6">
      <svg
        width="100%"
        height={chartHeight}
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        preserveAspectRatio="none"
        className="w-full"
        role="img"
        aria-label="History temperature chart"
      >
        <defs>
          <linearGradient id="historyRangeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffd97a" />
            <stop offset="100%" stopColor="#8fd8f2" />
          </linearGradient>
        </defs>

        {/* Left axis temp grid lines */}
        <g stroke="white" strokeOpacity="0.08" strokeWidth="1">
          {[tempMin, (tempMin + tempMax) / 2, tempMax].map((temp, i) => (
            <line
              key={i}
              x1={paddingLeft}
              y1={getY(temp)}
              x2={chartWidth - paddingRight}
              y2={getY(temp)}
            />
          ))}
        </g>

        {/* Left axis temperature labels */}
        <g fontSize="10" fill="white" fillOpacity="0.55" fontFamily="system-ui" textAnchor="end">
          {tempAxisValues.map((value, i) => (
            <text
              key={i}
              x={paddingLeft - 8}
              y={getY(tempMin + (i * (tempMax - tempMin)) / 2)}
              dominantBaseline={i === 0 ? 'alphabetic' : i === 1 ? 'middle' : 'hanging'}
            >
              {value}°{symbol}
            </text>
          ))}
        </g>

        {/* Right axis humidity labels (0-100%) — rendered inside the viewBox, mint colored */}
        {showRh && (
          <g fontSize="10" fill="#7fe8c9" fillOpacity="0.9" fontFamily="system-ui" textAnchor="start">
            {[0, 25, 50, 75, 100].map((rh) => (
              <text
                key={rh}
                x={chartWidth - paddingRight + 8}
                y={getRhY(rh)}
                dominantBaseline={rh === 0 ? 'alphabetic' : rh === 100 ? 'hanging' : 'middle'}
              >
                {rh}%
              </text>
            ))}
          </g>
        )}

        {/* Rainfall bars at the bottom (cyan, metric mm) */}
        {maxPrecip > 0 && (
          <g>
            {points.map((p, i) => {
              if (p.precip <= 0) return null;
              const x = getX(i);
              const barWidth = Math.max(4, ((chartWidth - paddingLeft - paddingRight) / Math.max(n - 1, 1)) * 0.6);
              const height = (p.precip / maxPrecip) * rainBarMaxHeight;
              return (
                <rect
                  key={i}
                  x={x - barWidth / 2}
                  y={rainBarBottom - height}
                  width={barWidth}
                  height={height}
                  fill="#22d3ee"
                  opacity="0.85"
                  rx={1}
                />
              );
            })}
          </g>
        )}

        {/* High-low band: gold edge = max, blue edge = min, gradient fill between.
             Min points are reversed so the path is one simple polygon around the mean
             (max curve left→right, then min curve right→left) instead of self-intersecting wedges. */}
        <path
          d={`M ${maxPts.map((p) => `${p.x} ${p.y}`).join(' L ')} L ${minPts.slice().reverse().map((p) => `${p.x} ${p.y}`).join(' L ')} Z`}
          fill="url(#historyRangeGrad)"
          stroke="none"
        />
        <path
          d={smoothPath(maxPts)}
          fill="none"
          stroke="#ffd97a"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={smoothPath(minPts)}
          fill="none"
          stroke="#8fd8f2"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Daily mean temperature: white smoothed line with dots */}
        <path
          d={smoothPath(meanPts)}
          fill="none"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="drop-shadow(0 0 4px rgba(255, 255, 255, 0.35))"
        />
        <g>
          {meanPts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={3} fill="white" stroke="none" />
          ))}
        </g>

        {/* Relative humidity daily mean: mint dashed line on the right axis */}
        {showRh && (
          <>
            <path
              d={smoothPath(rhPts)}
              fill="none"
              stroke="#7fe8c9"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="5 4"
            />
            <g>
              {rhPts.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r={2.5} fill="#7fe8c9" stroke="none" />
              ))}
            </g>
          </>
        )}

        {/* X-axis date labels */}
        <g fontSize="10" fill="white" fillOpacity="0.55" fontFamily="system-ui" textAnchor="middle">
          {labeled.map((i) => (
            <text key={i} x={getX(i)} y={xLabelY} dominantBaseline="alphabetic">
              {formatXLabel(points[i].date)}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
};
