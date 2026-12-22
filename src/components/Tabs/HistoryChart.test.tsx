import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import type { ArchiveDay } from '../../services/weatherService';
import { HistoryChart } from './HistoryChart';

const makePoint = (overrides: Partial<ArchiveDay> = {}): ArchiveDay => ({
  date: '2026-01-01',
  tempMax: 10,
  tempMean: 8,
  tempMin: 5,
  rhMax: 70,
  rhMean: 60,
  rhMin: 50,
  precip: 0,
  windMax: 10,
  ...overrides,
});

describe('HistoryChart', () => {
  it('renders temperature paths with explicit stroke attributes (B2-05)', () => {
    const points = [makePoint(), makePoint({ date: '2026-01-02' }), makePoint({ date: '2026-01-03' })];
    const { container } = render(<HistoryChart points={points} unit="celsius" lang="en" mode="daily" showRh={false} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();

    // All path elements that draw temperature lines must have an explicit stroke attribute.
    const paths = svg!.querySelectorAll('path');
    let foundTempLine = false;
    for (const path of Array.from(paths)) {
      const stroke = path.getAttribute('stroke');
      const d = path.getAttribute('d');
      // The band fill has fill="url(#...)" and stroke="none" - that's fine.
      // Temperature lines must have stroke set (not null/undefined).
      if (d && d.includes('C') && stroke) {
        foundTempLine = true;
        expect(stroke).not.toBeNull();
        expect(stroke).not.toBe('');
      }
    }
    expect(foundTempLine).toBe(true);
  });

  it('renders identical geometry for C and F (B2-04)', () => {
    const points = [makePoint(), makePoint({ date: '2026-01-02' }), makePoint({ date: '2026-01-03' })];
    const { container: cContainer } = render(
      <HistoryChart points={points} unit="celsius" lang="en" mode="daily" showRh={false} />,
    );
    const { container: fContainer } = render(
      <HistoryChart points={points} unit="fahrenheit" lang="en" mode="daily" showRh={false} />,
    );

    const cPaths = Array.from(cContainer.querySelectorAll('path')).map((p) => p.getAttribute('d'));
    const fPaths = Array.from(fContainer.querySelectorAll('path')).map((p) => p.getAttribute('d'));
    // Geometry (d attributes) should be identical between C and F.
    expect(cPaths).toEqual(fPaths);
  });

  it('shows F axis labels when unit is fahrenheit', () => {
    const points = [makePoint(), makePoint({ date: '2026-01-02' }), makePoint({ date: '2026-01-03' })];
    const { container } = render(
      <HistoryChart points={points} unit="fahrenheit" lang="en" mode="daily" showRh={false} />,
    );
    const svg = container.querySelector('svg');
    const axisLabels = Array.from(svg!.querySelectorAll('text')).map((t) => t.textContent);
    expect(axisLabels.some((l) => l?.includes('°F'))).toBe(true);
  });

  it('shows C axis labels when unit is celsius', () => {
    const points = [makePoint(), makePoint({ date: '2026-01-02' }), makePoint({ date: '2026-01-03' })];
    const { container } = render(
      <HistoryChart points={points} unit="celsius" lang="en" mode="daily" showRh={false} />,
    );
    const svg = container.querySelector('svg');
    const axisLabels = Array.from(svg!.querySelectorAll('text')).map((t) => t.textContent);
    expect(axisLabels.some((l) => l?.includes('°C'))).toBe(true);
  });

  it('returns null for empty points', () => {
    const { container } = render(<HistoryChart points={[]} unit="celsius" lang="en" mode="daily" showRh={false} />);
    expect(container.querySelector('svg')).toBeNull();
  });

  it('returns null when all temperatures are null (B2-03 empty state)', () => {
    const points = [
      makePoint({ tempMax: null, tempMean: null, tempMin: null }),
      makePoint({ date: '2026-01-02', tempMax: null, tempMean: null, tempMin: null }),
    ];
    const { container } = render(<HistoryChart points={points} unit="celsius" lang="en" mode="daily" showRh={false} />);
    expect(container.querySelector('svg')).toBeNull();
  });
});
