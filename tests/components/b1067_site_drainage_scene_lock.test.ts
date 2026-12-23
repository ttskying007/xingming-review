/**
 * B1067 永久测试：穴场排水联动 **3D 场景接线锁**
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1067 穴场排水 3D 接线', () => {
  it('场景：xuePoints[0] + depressionResult → assessSiteDrainage → 穴场排水标注', () => {
    const s = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(s).toContain("import { assessSiteDrainage } from '../../engine/fengshui/yin/site_drainage_link';");
    const i = s.indexOf('B1067：穴场标高 × 洼地/溢流水位联动');
    const seg = s.slice(i, (() => { const j = s.indexOf('advisory-only：判读失败不阻断场景', i); return j < 0 ? s.length : j + 36; })());
    expect(seg).toContain('assessSiteDrainage(x0.coordinates, depressionResult, dem)');
    expect(seg).toContain('for (let xi = 0; xi < Math.min(5, xuePoints?.length ?? 0); xi++)');
    expect(seg).toContain('穴${xi + 1}排水');
    expect(seg).toContain("text: `穴${xi + 1}排水：${sd.level}`");
    expect(seg).toContain("sd.level === '浸葬风险' ? 'bad' : 'caution'");
    expect(seg).toContain('detail: sd.caveat');
    expect(seg).toContain('advisory-only：判读失败不阻断场景');
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
  });
});
