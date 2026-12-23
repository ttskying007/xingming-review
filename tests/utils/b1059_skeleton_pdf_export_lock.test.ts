/**
 * B1059 永久测试：地形骨架判读链 **PDF 报告导出** + 摘要聚合入首对偶（B1056）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildTerrainSkeletonSummary } from '../../src/engine/fengshui/yin/terrain_skeleton_summary.ts';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';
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

describe('B1059 骨架判读导出', () => {
  it('摘要聚合入首对偶（B1056 单一来源）', () => {
    const s = buildTerrainSkeletonSummary(dem, [mainVein], [water]);
    if (s.dragonBearing) {
      expect(['同轴', '斜交', '分歧']).toContain(s.dragonBearing.level);
      expect(s.note).toContain('入首对偶');
    }
  });

  it('PDF：阴宅报告渲染「地形骨架判读」节（三对偶行 + advisory 声明）；阳宅不出', () => {
    const report = {
      overallScore: 78,
      results: [{ details: { terrainSkeleton: {
        ridgeCount: 3, valleyCount: 2, note: 'DEM 山脊 3 条 / 山谷 2 条（地形推算判读，供参考不评分）',
        dragonRidge: { level: '贴合', note: 'OSM 龙脉与脊线贴合测试行' },
        waterValley: { level: '基本贴合', note: '水系沿谷测试行' },
        dragonBearing: { level: '同轴', note: '入首同轴测试行' },
      } } }],
    } as any;
    const yin = buildFengshuiPrintHTML(report, 'yin');
    expect(yin).toContain('地形骨架判读');
    expect(yin).toContain('龙脊对偶');
    expect(yin).toContain('水谷对偶');
    expect(yin).toContain('入首对偶');
    expect(yin).toContain('供参考不评分');
    const yang = buildFengshuiPrintHTML(report, 'yang');
    expect(yang).not.toContain('地形骨架判读');
  });

  it('无摘要时不渲染该节（健壮性）；面板含入首对偶行', () => {
    const report = { overallScore: 78, results: [{ details: {} }] } as any;
    const html = buildFengshuiPrintHTML(report, 'yin');
    expect(html).not.toContain('地形骨架判读');
    const panel = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(panel).toContain('入首对偶');
  });
});
describe('B1072 PDF 第五行扩展锁', () => {
  it('PDF：「穴场排水」行 + caveat 兜底取文 + 侧临洼地琥珀色', () => {
    const s = read('src/utils/fengshui_pdf_export.ts');
    expect(s).toContain("['穴场排水', sk.siteDrainage],");
    expect(s).toContain("(item.note ?? item.caveat ?? '')");
    expect(s).toContain("lv === '侧临洼地'");
  });
  it('面板：穴场排水行（浸葬 rose / 侧临 amber，caveat 取文；B2773 演进 ? : 三元+无数据明示）', () => {
    const s = read('src/components/panels/yin/YinResultsPanel.tsx');
    // B2773（B2773 山脊游走修复批）把 && 短路改 ? : 三元——else 分支补「穴场周边无洼地积雨水自然外排 / 未计算」明示
    expect(s).toContain("{sk.siteDrainage?.level ? (");
    expect(s).toContain("sk.siteDrainage.level === '浸葬风险' ? 'text-rose-400' : 'text-amber-400'");
    expect(s).toContain("(sk.siteDrainage.caveat ?? '')");
    expect(s).toContain('穴场周边无洼地积聚，雨水自然外排');
  });
});
describe('B1074 PDF 第六行扩展锁', () => {
  it('PDF：「山径对偶」行', () => {
    const s = read('src/utils/fengshui_pdf_export.ts');
    expect(s).toContain("['山径对偶', sk.trailRidge],");
  });
  it('面板：山径对偶行（贴合 emerald / 基本 amber / 其余 rose；B2773 演进 ? : 三元）', () => {
    const s = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(s).toContain("{sk.trailRidge?.level ? (");
    expect(s).toContain("sk.trailRidge.level === '贴合' ? 'text-emerald-400'");
    expect(s).toContain('「路随山走」');
  });
});
