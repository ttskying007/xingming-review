/**
 * B1056 永久测试：入首对偶 **3D 场景接线锁**
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1056 入首对偶 3D 接线', () => {
  it('场景：crosscheckDragonRidgeBearing 导入 + 标注 + 三档 tone + advisory 兜底', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(scene).toContain("import { crosscheckDragonRidgeBearing } from '../../engine/fengshui/yin/dragon_ridge_bearing_crosscheck';");
    expect(scene).toContain('crosscheckDragonRidgeBearing(dragonVeins, ridgeValleyLines?.ridges)');
    expect(scene).toContain('入首对偶：');
    expect(scene).toContain("bc.level === '同轴' ? 'good' : bc.level === '斜交' ? 'caution' : 'bad'");
    const i = scene.indexOf('B1056：入首段 × 主脊走向角度级对偶');
    const seg = scene.slice(i, (() => { const j = scene.indexOf('advisory-only：判读失败不阻断场景', i); return j < 0 ? scene.length : j + 36; })());
    expect(seg).toContain('advisory-only：判读失败不阻断场景');
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
  });
});
