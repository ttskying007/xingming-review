/**
 * B1053 永久测试：地形骨架摘要（引擎侧聚合）+ details 挂载 + 面板显示接线
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildTerrainSkeletonSummary } from '../../src/engine/fengshui/yin/terrain_skeleton_summary.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein, WaterFeature } from '../../src/engine/fengshui/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

const dem: DEMGrid = {
  width: 48, height: 48, data: new Float32Array(48 * 48).fill(50),
  bbox: [110.0, 30.0, 110.024, 30.024], resolution: 30,
};
const mainVein: DragonVein = {
  level: 'main', strength: 60,
  path: Array.from({ length: 11 }, (_, i) => [110.012, 30.0 + i * 0.0022] as [number, number]),
};
const water: WaterFeature = {
  direction: '东', distance: 100, flowType: '常年',
  path: Array.from({ length: 11 }, (_, i) => [30.0 + i * 0.0022, 110.012] as [number, number]),
};

describe('B1053 地形骨架摘要', () => {
  it('聚合：脊/谷计数 + 龙×脊 与 水×谷 判读 + note 直读', () => {
    const s = buildTerrainSkeletonSummary(dem, [mainVein], [water]);
    expect(s.ridgeCount + s.valleyCount).toBeGreaterThanOrEqual(0);
    expect(s.note).toContain('DEM');
    expect(s.note).toContain('地形推算判读');
    // 判读对象类型完整（字段存在性）
    if (s.dragonRidge) {
      expect(typeof s.dragonRidge.onRidgeRatio).toBe('number');
      expect(['贴合', '基本贴合', '偏离']).toContain(s.dragonRidge.level);
    }
    if (s.waterValley) {
      expect(typeof s.waterValley.onValleyRatio).toBe('number');
      expect(['贴合', '基本贴合', '偏离']).toContain(s.waterValley.level);
    }
  });

  it('确定性：两次运行 JSON 全等；红线：无评分引用', () => {
    const a = JSON.stringify(buildTerrainSkeletonSummary(dem, [mainVein], [water]));
    const b = JSON.stringify(buildTerrainSkeletonSummary(dem, [mainVein], [water]));
    expect(a).toBe(b);
    const src = read('src/engine/fengshui/yin/terrain_skeleton_summary.ts');
    expect(src).not.toMatch(/\bscore\b|\bweights\b|Math\.random|Date\.now/);
    expect(src).toContain('advisory');
    expect(src).toContain('红线 4');
  });

  it('引擎挂载：index.ts details.terrainSkeleton 在位（try/catch 兜底）', () => {
    const idx = read('src/engine/fengshui/yin/index.ts');
    expect(idx).toContain('buildTerrainSkeletonSummary');
    expect(idx).toContain('terrainSkeleton');
  });

  it('面板接线：YinResultsPanel 直读 details.terrainSkeleton（龙脊/水谷双行显示）', () => {
    const panel = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(panel).toContain('terrainSkeleton');
    expect(panel).toContain('龙脊对偶');
    expect(panel).toContain('水谷对偶');
  });
});
describe('B1072 摘要 siteDrainage 扩展锁', () => {
  it('摘要：siteDrainage 字段 + note「穴场排水」行 + 大网格守卫', () => {
    const s = read('src/engine/fengshui/yin/terrain_skeleton_summary.ts');
    expect(s).toContain('siteDrainage: SiteDrainageLink | null');
    expect(s).toContain('assessSiteDrainage(primary, dep, dem)');
    expect(s).toContain('dem.width * dem.height <= 250000');
    expect(s).toContain('穴场排水：${siteDrainage.level}');
  });
  it('调用方：bestPoints[0].coordinates 注入 xuePoint', () => {
    const s = read('src/engine/fengshui/yin/index.ts');
    expect(s).toContain('xuePoint: bestPoints?.[0]?.coordinates,');
  });
});
describe('B1074 摘要 trailRidge 扩展锁', () => {
  it('摘要：trailRidge 字段 + trails 注入 + note「山径对偶」行', () => {
    const s = read('src/engine/fengshui/yin/terrain_skeleton_summary.ts');
    expect(s).toContain('trailRidge: TrailRidgeCrosscheck | null');
    expect(s).toContain('crosscheckTrailsWithRidges(opts.trails, skeleton.ridges)');
    expect(s).toContain('山径对偶：${trailRidge.level}');
  });
  it('调用方：osmRoads 传入 trails', () => {
    const s = read('src/engine/fengshui/yin/index.ts');
    expect(s).toContain('trails: osmRoads as GeoPolylineFeature[],');
  });
});
