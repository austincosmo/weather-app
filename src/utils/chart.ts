import { useEffect, useState, type RefObject } from 'react';

// Catmull-Rom spline through evenly spaced points.
export const smoothPath = (points: { x: number; y: number }[]): string => {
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
export const segments = (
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

// Position/size a gradient range bar relative to an overall min/max scale.
// Returns { start, end, width } in percent, clamped so start + width <= 100.
export const rangeBar = (
  minTemp: number,
  maxTemp: number,
  scaleMin: number,
  scaleMax: number
) => {
  const span = scaleMax - scaleMin || 1;
  let start = ((minTemp - scaleMin) / span) * 100;
  let end = ((maxTemp - scaleMin) / span) * 100;
  start = Math.min(Math.max(start, 0), 100);
  end = Math.min(Math.max(end, 0), 100);
  if (end < start) end = start;
  let width = end - start;
  if (start + width > 100) width = 100 - start;
  if (width < 0) width = 0;
  return { start, end, width };
};

// Measure the SVG's container and return an SVG height that preserves the
// logical aspect ratio (logicalWidth : logicalHeight) so text and dots are
// never distorted by non-uniform scaling at any container width. Falls back to
// logicalHeight when the container can't be measured (SSR/jsdom/tests).
export const useChartSvgHeight = (
  ref: RefObject<HTMLDivElement | null>,
  logicalWidth: number,
  logicalHeight: number
): number => {
  const [svgHeight, setSvgHeight] = useState(logicalHeight);

  useEffect(() => {
    if (!ref.current) return;
    const update = () => {
      const w = ref.current!.getBoundingClientRect().width;
      if (w > 0) setSvgHeight(w * (logicalHeight / logicalWidth));
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(ref.current);
      return () => ro.disconnect();
    }
    return undefined;
  }, [ref, logicalWidth, logicalHeight]);

  return svgHeight;
};
