import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LocationSearch } from '../components/LocationSearch';
import type { Translations } from '../i18n/translations';

const t: Translations['search'] = {
  placeholder: 'Search a city…',
  button: 'Search',
  myLocation: 'My Location',
};

// CJK geocoding language selection: queries with CJK characters use 'zh',
// otherwise UI language is used. Verified against the real outgoing request.
describe('CJK geocoding outgoing request', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ results: [] })));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses zh for CJK queries', async () => {
    render(
      <LocationSearch onLocationSelect={vi.fn()} onCurrentLocation={vi.fn()} t={t} lang="en" />
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: '上海' } });
    // LocationSearch debounces the search request by 300 ms.
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('language=zh'), expect.anything());
  });

  it('uses UI language for non-CJK queries', async () => {
    render(
      <LocationSearch onLocationSelect={vi.fn()} onCurrentLocation={vi.fn()} t={t} lang="en" />
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'San Jose' } });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('language=en'), expect.anything());
  });
});
