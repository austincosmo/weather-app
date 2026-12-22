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

// Contiguous runs of indices where the value extractor is non-null. Nulls break
// the line/band into segments (gaps) instead of plotting 0.
const segments = (
  n: number,
  valueOf: (i: number) => number | null
): number[][] => {
  const runs: number[][] = [];
  let cur: number[] = [];
  for (let i = 0; i < n; i++) {
    if (valueOf(i) !== null) {
      cur.push(i);
    } else {
      if (cur.length) runs.push(cur);
      cur = [];
    }
  }
  if (cur.length) runs.push(cur);
  return runs;
};

export const HistoryChart = ({ points, unit, lang, mode, showRh }: HistoryChartProps) => {
  const n = points.length;
  if (n === 0) return null;

  // If no temperature data is available at all (entirely unavailable range),
  // render an empty state instead of a chart with misleading zero axes (B2-03).
  const hasAnyTemp = points.some((p) => p.tempMax !== null || p.tempMean !== null || p.tempMin !== null);
  if (!hasAnyTemp) return null;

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

  const allTemps = points.flatMap((p) => [p.tempMax, p.tempMean, p.tempMin]).filter((v): v is number => v !== null);
  const tempMin = allTemps.length ? Math.min(...allTemps) : 0;
  const tempMax = allTemps.length ? Math.max(...allTemps) : 0;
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

  const maxPts = points.map((p, i) => ({ x: getX(i), y: getY(p.tempMax ?? 0), valid: p.tempMax !== null, i }));
  const minPts = points.map((p, i) => ({ x: getX(i), y: getY(p.tempMin ?? 0), valid: p.tempMin !== null, i }));
  const meanPts = points.map((p, i) => ({ x: getX(i), y: getY(p.tempMean ?? 0), valid: p.tempMean !== null, i }));
  const rhPts = points.map((p, i) => ({ x: getX(i), y: getRhY(p.rhMean ?? 0), valid: p.rhMean !== null, i }));

  const maxSegments = segments(n, (i) => points[i].tempMax);
  const minSegments = segments(n, (i) => points[i].tempMin);
  const meanSegments = segments(n, (i) => points[i].tempMean);
  const rhSegments = segments(n, (i) => points[i].rhMean);
  // Band segments: only where both high and low are present.
  const bandSegments = segments(n, (i) => {
    const tmax = points[i].tempMax;
    const tmin = points[i].tempMin;
    return tmax !== null && tmin !== null ? tmax : null;
  });

  const maxPrecip = Math.max(0, ...points.filter((p) => p.precip !== null).map((p) => p.precip!));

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

  // Draw a smoothed line over a contiguous segment of valid points.
  const segmentLine = (seg: number[], pts: { x: number; y: number; valid: boolean; i: number }[], stroke: string) => {
    if (seg.length === 0) return null;
    const slice = seg.map((i) => pts[i]);
    if (seg.length === 1) return null; // single point handled by the dots layer
    return (
      <path key={seg.join(',')} d={smoothPath(slice)} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    );
  };

  // Band fill for a contiguous segment: smoothed top left→right, then smoothed
  // bottom right→left so the fill matches the border strokes.
  const segmentBand = (seg: number[]) => {
    const top = seg.map((i) => ({ x: getX(i), y: getY(points[i].tempMax!) }));
    const bottom = seg.map((i) => ({ x: getX(i), y: getY(points[i].tempMin!) }));
    const topPath = smoothPath(top);
    const revBottom = [...bottom].reverse();
    const bottomPath = smoothPath(revBottom);
    // top ends at rightmost max; connect to rightmost min, then bottom curve
    // right→left, then close back to leftmost max.
    const d =
      topPath +
      ` L ${revBottom[0].x} ${revBottom[0].y} ` +
      bottomPath.slice(2) +
      ` L ${top[0].x} ${top[0].y} Z`;
    return <path key={seg.join(',')} d={d} fill="url(#historyRangeGrad)" stroke="none" />;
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

        {/* Rainfall bars at the bottom (cyan, metric mm). Skip null/zero. */}
        {maxPrecip > 0 && (
          <g>
            {points.map((p, i) => {
              if (p.precip == null || p.precip <= 0) return null;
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

        {/* High-low band: smoothed top + reversed smoothed bottom, per contiguous segment. */}
        {bandSegments.map((seg) => segmentBand(seg))}
        {maxSegments.map((seg) => segmentLine(seg, maxPts, '#ffd97a'))}
        {minSegments.map((seg) => segmentLine(seg, minPts, '#8fd8f2'))}

        {/* Daily mean temperature: white smoothed line with dots (gaps at nulls). */}
        {meanSegments.map((seg) => segmentLine(seg, meanPts, 'white'))}
        <g>
          {meanPts.filter((p) => p.valid).map((p) => (
            <circle key={p.i} cx={p.x} cy={p.y} r={3} fill="white" stroke="none" />
          ))}
        </g>

        {/* Relative humidity daily mean: mint dashed line on the right axis (gaps at nulls). */}
        {showRh && (
          <>
            {rhSegments.map((seg) => (
              <path
                key={seg.join(',')}
                d={smoothPath(seg.map((i) => rhPts[i]))}
                fill="none"
                stroke="#7fe8c9"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="5 4"
              />
            ))}
            <g>
              {rhPts.filter((p) => p.valid).map((p) => (
                <circle key={p.i} cx={p.x} cy={p.y} r={2.5} fill="#7fe8c9" stroke="none" />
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
