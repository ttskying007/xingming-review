import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildYinDataCompleteness } from '../../src/components/panels/yin/yin_data_completeness.ts';

/**
 * B3322 — 阴宅「数据完整性」补影像侧四项（spec⑥ 未计算项诚实化）
 *
 * 背景：B3291-B3302 上线影像能力（水缘/建成区/沿岸形态/建筑覆盖交叉），但结果面板的
 * 数据完整性清单（B2738）仍只列 OSM/龙脉/四象等旧项 —— 影像不可用时**静默缺省**。
 * 本批把内联逻辑抽为纯函数并补四项，三态（全有/全无/部分）可穷举。
 */

const FULL = {
  dragonVeins: [{}], waterFeatureCount: 3,
  osmWaterData: [{}], osmRoadData: [{}], osmBridgesData: [{}], osmTowersData: [{}],
  osmRailwaysData: [{}], osmBuildingsData: [{}],
  fourSymbolsData: {}, mingTangData: {},
  ancientCriteria: {
    dragon: { references: [{}] }, sand: { references: [{}] }, water: { references: [{}] },
    xue: { references: [{}] }, facing: { references: [{}] },
  },
  dragonClassificationData: {},
  buildingCoverageCross: { status: 'confirm' },
  satelliteWaterEdge: {}, satelliteBuiltUp: {}, satelliteShorelineShape: {},
};

describe('B3322 阴宅数据完整性', () => {
  it('锁1：全有 → 空清单（不误报）', () => {
    expect(buildYinDataCompleteness(FULL as never)).toEqual([]);
  });

  it('锁2：全无 → 含影像侧四项 + 旧项（16 项）', () => {
    const out = buildYinDataCompleteness({});
    expect(out.length).toBe(16);
    expect(out.join('|')).toContain('影像建筑覆盖校验');
    expect(out.join('|')).toContain('卫星影像水缘');
    expect(out.join('|')).toContain('卫星沿岸形态');
    expect(out.join('|')).toContain('卫星建成区/裸地占比');
    // 旧项不丢失
    expect(out.join('|')).toContain('龙脉（DEM 未识别出脊线）');
    expect(out.join('|')).toContain('OSM 高建筑');
  });

  it('锁3：只缺影像（其余全有）→ 恰好四项影像', () => {
    const out = buildYinDataCompleteness({ ...FULL, buildingCoverageCross: null, satelliteWaterEdge: null, satelliteBuiltUp: null, satelliteShorelineShape: null } as never);
    expect(out.length).toBe(4);
    expect(out.every((s) => /影像|卫星/.test(s))).toBe(true);
  });

  it('锁4：古籍准则部分维度空 → 单项提示（非全空总提示）', () => {
    const out = buildYinDataCompleteness({
      ...FULL,
      ancientCriteria: { dragon: { references: [{}] }, sand: { references: [] }, water: { references: [{}] }, xue: { references: [{}] }, facing: { references: [] } },
    } as never);
    expect(out).toHaveLength(1);
    expect(out[0]).toContain('古籍准则部分维度引用空（sand/facing）');
  });

  it('锁5：面板走纯函数（内联闭包已移除）', () => {
    const panel = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(panel).toContain("import { buildYinDataCompleteness } from './yin_data_completeness';");
    expect(panel).toContain('const dataCompleteness = buildYinDataCompleteness({');
    expect(panel).not.toContain("missing.push('影像建筑覆盖校验");
  });
});
