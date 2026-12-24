import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('package.json and CHANGELOG (Batch 4.3 item 7)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'));

  it('is version 1.1.0 with packageManager pnpm@12.29.0', () => {
    expect(pkg.version).toBe('1.1.0');
    expect(pkg.packageManager).toBe('pnpm@12.29.0');
  });

  it('CHANGELOG.md exists with v1.0 and v1.1 entries', () => {
    const changelog = fs.readFileSync(path.join(process.cwd(), 'CHANGELOG.md'), 'utf-8');
    expect(changelog).toContain('# Changelog');
    expect(changelog).toContain('## v1.1.0');
    expect(changelog).toContain('## v1.0.0');
    expect(changelog).toContain('Photon');
    expect(changelog).toContain('4.3');
  });
});
