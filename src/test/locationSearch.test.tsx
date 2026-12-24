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

describe('LocationSearch outside-click and keyboard handling', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          features: [
            { properties: { name: 'San Jose', state: 'California', country: 'US', osm_key: 'place' }, geometry: { coordinates: [-121.8863, 37.3382] } },
          ],
        })
      )
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const openSuggestions = async () => {
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'San Jose' } });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(screen.queryByRole('listbox')).not.toBeNull();
  };

  it('keeps suggestions open when a suggestion is mousedowned, then selects it on click', async () => {
    const onLocationSelect = vi.fn();
    render(
      <LocationSearch onLocationSelect={onLocationSelect} onCurrentLocation={vi.fn()} t={t} lang="en" />
    );
    await openSuggestions();

    const option = screen.getByRole('option', { name: 'San Jose, California, US' });
    // Mousedown fires before click: with the input-only ref the list was
    // removed here, so the click never landed. The wrapper ref keeps it open.
    fireEvent.mouseDown(option);
    expect(screen.queryByRole('listbox')).not.toBeNull();

    fireEvent.click(option);
    expect(onLocationSelect).toHaveBeenCalledWith(37.3382, -121.8863, 'San Jose, California, US');
  });

  it('clears suggestions on mousedown outside the input+listbox wrapper', async () => {
    render(<LocationSearch onLocationSelect={vi.fn()} onCurrentLocation={vi.fn()} t={t} lang="en" />);
    await openSuggestions();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('keeps suggestions open on mousedown inside the wrapper (search button)', async () => {
    render(<LocationSearch onLocationSelect={vi.fn()} onCurrentLocation={vi.fn()} t={t} lang="en" />);
    await openSuggestions();

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Search' }));
    expect(screen.queryByRole('listbox')).not.toBeNull();
  });

  it('cannot submit results from the previous query during debounce', async () => {
    const select = vi.fn();
    render(<LocationSearch onLocationSelect={select} onCurrentLocation={vi.fn()} t={t} lang="en" />);
    await openSuggestions();
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'London' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.submit(input.closest('form')!);
    expect(select).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('Escape explicitly closes the suggestions', async () => {
    render(<LocationSearch onLocationSelect={vi.fn()} onCurrentLocation={vi.fn()} t={t} lang="en" />);
    await openSuggestions();

    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('Photon osm_key=place allow-list (Batch 4.3 item 8)', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps only osm_key=place results; drops streets, POIs, and missing keys', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          features: [
            { properties: { name: 'Paris', state: 'Île-de-France', country: 'FR', osm_key: 'place' }, geometry: { coordinates: [2.3522, 48.8566] } },
            { properties: { name: 'Rue de Paris', osm_key: 'highway' }, geometry: { coordinates: [2.35, 48.85] } },
            { properties: { name: 'Eiffel Tower', osm_key: 'tourism' }, geometry: { coordinates: [2.29, 48.85] } },
            { properties: { name: 'No osm key at all' }, geometry: { coordinates: [2.35, 48.85] } },
          ],
        })
      )
    );
    const onLocationSelect = vi.fn();
    render(
      <LocationSearch onLocationSelect={onLocationSelect} onCurrentLocation={vi.fn()} t={t} lang="en" />
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'Paris' } });
    await new Promise((resolve) => setTimeout(resolve, 400));

    const options = screen.getByRole('listbox').querySelectorAll('li');
    expect(options).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'Paris, Île-de-France, FR' })).toBeTruthy();

    fireEvent.click(screen.getByRole('option', { name: 'Paris, Île-de-France, FR' }));
    expect(onLocationSelect).toHaveBeenCalledWith(48.8566, 2.3522, 'Paris, Île-de-France, FR');
  });

  it('falls back to Open-Meteo when Photon returns no place results', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ features: [{ properties: { name: 'Paris', osm_key: 'highway' }, geometry: { coordinates: [2.35, 48.85] } }] }))
    );
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ results: [{ name: 'Paris', admin1: 'Île-de-France', country: 'FR', latitude: 48.85, longitude: 2.35 }] }))
    );
    render(
      <LocationSearch onLocationSelect={vi.fn()} onCurrentLocation={vi.fn()} t={t} lang="en" />
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'Paris' } });
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(screen.getByRole('option', { name: 'Paris, Île-de-France, FR' })).toBeTruthy();
    // Photon was tried first, then Open-Meteo fallback.
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('photon.komoot.io'), expect.anything());
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('geocoding-api.open-meteo.com'), expect.anything());
  });
});
