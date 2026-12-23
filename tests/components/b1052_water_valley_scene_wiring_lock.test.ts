/**
 * B1052 永久测试：水谷对偶判读 **3D 场景接线锁**
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1052 水谷对偶 3D 接线', () => {
  it('场景：crosscheckWaterWithValleys 导入 + fengshuiAnnotations 标注 + 三档 tone + advisory 兜底', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(scene).toContain("import { crosscheckWaterWithValleys } from '../../engine/fengshui/yin/water_valley_crosscheck';");
    expect(scene).toContain('crosscheckWaterWithValleys(waterFeatures, ridgeValleyLines?.valleys, dem)');
    expect(scene).toContain('水谷对偶：');
    expect(scene).toContain("wc.level === '贴合' ? 'good' : wc.level === '基本贴合' ? 'caution' : 'bad'");
    expect(scene).toContain('pos: [wMid[1], wMid[0]]'); // [lat,lng] → [lng,lat] 转换
  });

  it('红线：判读不引用评分字段；模块坐标系声明在位', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    const i = scene.indexOf('B1052：OSM 水系 × DEM 谷线一致性');
    const seg = scene.slice(i, (() => { const j = scene.indexOf('advisory-only：判读失败不阻断场景', i); return j < 0 ? scene.length : j + 36; })());
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
    const mod = read('src/engine/fengshui/yin/water_valley_crosscheck.ts');
    expect(mod).toContain('WaterFeature.path / GeoPolylineFeature.coordinates 为 [lat, lng]');
    expect(mod).toContain('advisory-only');
  });
});
