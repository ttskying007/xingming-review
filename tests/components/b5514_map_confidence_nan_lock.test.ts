/** B5514 —— TerrainMap 置信度/评分/朝向：?? 0 不兜 NaN、!= null 放行 NaN */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const src = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');

describe('B5514 地图置信度/评分', () => {
  it('① 无 `(x.confidence ?? 0) * 100` 直出', () => {
    expect(src).not.toContain('Math.round((pk.confidence ?? 0) * 100)');
    expect(src).not.toContain('Math.round((dp.confidence ?? 0) * 100)');
    expect(src).not.toContain('Math.round((shiInfo.confidence ?? 0) * 100)');
    expect(src).not.toContain('Math.round((shiInfo2.confidence ?? 0) * 100)');
  });
  it('② 评分/穴形置信度/朝向均判有限', () => {
    expect(src).toContain('Number.isFinite(Number(it.score)) ? Math.round(Number(it.score) * 100)');
    expect(src).toContain('Number.isFinite(Number(xp0?.xueShapeConfidence))');
    expect(src).toContain("朝向 ${Number.isFinite(Number(facing)) ? `${Math.round(Number(facing))}°` : '—'}");
  });
});
