/**
 * B1062 永久测试：山径 × 山脊对偶 **3D 场景接线锁**
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1062 山径对偶 3D 接线', () => {
  it('场景：crosscheckTrailsWithRidges 导入 + 标注 + 三档 tone + advisory 兜底', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(scene).toContain("import { crosscheckTrailsWithRidges } from '../../engine/fengshui/yin/trail_ridge_crosscheck';");
    expect(scene).toContain('crosscheckTrailsWithRidges(');
    expect(scene).toContain('山径对偶：');
    expect(scene).toContain("tr.level === '贴合' ? 'good' : tr.level === '基本贴合' ? 'caution' : 'bad'");
    const i = scene.indexOf('B1062：山径 × 山脊「路随山走」距离级对偶');
    const seg = scene.slice(i, (() => { const j = scene.indexOf('advisory-only：判读失败不阻断场景', i); return j < 0 ? scene.length : j + 36; })());
    expect(seg).toContain('advisory-only：判读失败不阻断场景');
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
  });
});
