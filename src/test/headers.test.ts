import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();

const listFiles = (dir: string): string[] => {
  let out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(listFiles(full));
    else out.push(full);
  }
  return out;
};
const HEADERS_PATH = path.join(ROOT, 'public', '_headers');

const CONNECT_ORIGINS = [
  'api.open-meteo.com',
  'archive-api.open-meteo.com',
  'air-quality-api.open-meteo.com',
  'geocoding-api.open-meteo.com',
  'photon.komoot.io',
  'nominatim.openstreetmap.org',
];
// Origins that legitimately appear in code but are not browser fetch targets
// covered by the CSP connect-src list:
// upload.wikimedia.org (images, CSP img-src), open-meteo.com /
// openstreetmap.org (anchor hrefs in the footer, navigation only),
// www.w3.org (XML namespace inside an inline data: URI in index.css,
// not a network origin),
// weather.digitalenergy.work (the app's own city-photo proxy base, documented
// in README; reachable same-origin via /city-photo in production),
// en.wikipedia.org / zh.wikipedia.org (called only server-side by the
// Cloudflare city-photo function, never from the browser),
// city-photo.internal (internal Cache key host, not a network origin).
const ALLOWED_ORIGINS = [
  ...CONNECT_ORIGINS,
  'upload.wikimedia.org',
  'open-meteo.com',
  'openstreetmap.org',
  'www.w3.org',
  'weather.digitalenergy.work',
  'en.wikipedia.org',
  'zh.wikipedia.org',
  'city-photo.internal',
];

describe('public/_headers (Batch 4.3 item 2)', () => {
  it('exists and sends the required CSP + security headers', () => {
    expect(fs.existsSync(HEADERS_PATH)).toBe(true);
    const headers = fs.readFileSync(HEADERS_PATH, 'utf-8');

    const cspLine = headers.split('\n').find((line) => line.includes('Content-Security-Policy'));
    expect(cspLine).toBeDefined();
    const csp = cspLine!;

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    for (const origin of CONNECT_ORIGINS) expect(csp).toContain(origin);
    // No other external origins in connect-src.
    const connectMatch = csp.match(/connect-src([^;]+)/);
    expect(connectMatch).toBeTruthy();
    const connectHosts = connectMatch![1].match(/https?:\/\/[^;\s]+/g) ?? [];
    for (const host of connectHosts) {
      expect(CONNECT_ORIGINS.some((o) => host.includes(o))).toBe(true);
    }

    expect(csp).toContain("img-src 'self' data: https://upload.wikimedia.org");
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("script-src 'self' 'unsafe-eval'");
    expect(csp).toContain("frame-ancestors 'none'");

    expect(headers).toMatch(/X-Content-Type-Options:\s*nosniff/);
    expect(headers).toMatch(/Referrer-Policy:/i);
    expect(headers).toMatch(/Permissions-Policy:\s*geolocation=\(self\)/);
  });

  it('allows no external fetch origins in src/ or functions/ beyond the CSP allow-list', async () => {
    const files = [
      ...listFiles(path.join(ROOT, 'src')).filter((f) => !f.includes('/test/') && !f.endsWith('.test.ts') && !f.endsWith('.test.tsx')),
      ...listFiles(path.join(ROOT, 'functions')),
    ];
    const bad: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      for (const match of content.matchAll(/https?:\/\/([^/\s"'<>)]+)/g)) {
        const host = match[1];
        if (!ALLOWED_ORIGINS.some((o) => host === o || host.endsWith('.' + o))) bad.push(`${file}: ${host}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
