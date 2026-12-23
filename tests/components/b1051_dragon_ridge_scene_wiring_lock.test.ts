/**
 * B1051 永久测试：龙脊对偶判读 **3D 场景接线锁**
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1051 龙脊对偶 3D 接线', () => {
  it('场景：crosscheckDragonWithRidges 导入 + fengshuiAnnotations 标注 + 三档 tone + advisory 兜底', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(scene).toContain("import { crosscheckDragonWithRidges } from '../../engine/fengshui/yin/dragon_ridge_crosscheck';");
    expect(scene).toContain('crosscheckDragonWithRidges(dragonVeins, ridgeValleyLines?.ridges, dem)');
    expect(scene).toContain('龙脊对偶：');
    expect(scene).toContain("cc.level === '贴合' ? 'good' : cc.level === '基本贴合' ? 'caution' : 'bad'");
    expect(scene).toContain('advisory-only：判读失败不阻断场景');
  });

  it('红线：判读定位用主脉中点，不引用评分字段', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    const i = scene.indexOf('B1051：龙脉主脉 × DEM 山脊骨架一致性');
    const seg = scene.slice(i, (() => { const j = scene.indexOf('advisory-only：判读失败不阻断场景', i); return j < 0 ? scene.length : j + 36; })());
    expect(seg).toContain("v.level === 'main' && !v.synthetic");
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
  });
});
