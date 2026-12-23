/** B5382 —— 未引用直接依赖清理：react-leaflet / @turf/bearing / @turf/distance */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5382 未引用依赖', () => {
  it('package.json 不再包含三项幽灵依赖', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string> };
    for (const d of ['react-leaflet', '@turf/bearing', '@turf/distance']) {
      expect(pkg.dependencies[d], d).toBeUndefined();
    }
    expect(fs.readFileSync('vite.config.ts', 'utf8')).not.toContain("'react-leaflet'");
  });
});
