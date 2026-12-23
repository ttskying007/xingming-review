/**
 * B4458 —— 道路互校必须进「数据可信度」总览（否则总览与互校互相矛盾）
 *
 * 现场（2026-11-13）：`imagery_only` 状态下 `details.dataTrust` 的 OSM 项仍写
 * 「high｜抓取正常」，而 `details.roadCrossValidation` 同时在说
 * 「影像检出 33 段道路、OSM 无标注 ⇒ 路冲/反弓可能漏判」。
 * 用户只会看总览 ⇒ 覆盖缺口被总览洗白（B4086「聚合层也要问缺了什么」同族）。
 *
 * 处置口径：
 *   · `imagery_only`（影像见路/OSM 无标注）⇒ OSM 项 **medium**（不是 low：数据源没问题，是"可能没标全"）
 *   · `osm_unavailable`（道路取数失败）⇒ **low**，与"抓取降级"同性质（扣分类判据缺输入）
 *   · `partial` ⇒ 最多 medium；`confirm`/`osm_only`/`both_sparse` ⇒ **不降级**，只在说明里补一句
 *   · **不新增权重项**（道路属"地图要素"这一路），items 仍 5 项，权重不变
 *
 * 判据：①imagery_only 定级与文案；②osm_unavailable ⇒ low 且明写"分数可能偏高"；
 * ③confirm 不降级；④**不新增分项**（items 长度 5、权重表未含 road）；⑤接线（引擎两处都传 roadCross）；
 * ⑥**反证**：不传 roadCross 时说明里不得出现"影像"字样（旧行为不被改动）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildDataTrust } from '../../src/engine/fengshui/yin/data_trust';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const SRC = fs.readFileSync('src/engine/fengshui/yin/data_trust.ts', 'utf8');

const base = {
  dem: { source: 'copernicus-gl30', resolutionM: 30, effectiveResolutionM: 30 },
  osm: { degraded: false as boolean | null },
  waterCross: { status: 'aligned', medianNearestM: 120 },
  satelliteWater: { status: 'confirm', source: 'imagery_rgb' },
  satelliteVegetation: { status: 'confirm_lush', source: 'imagery_rgb' },
};

const osmItem = (t: ReturnType<typeof buildDataTrust>) => t!.items.find((i) => i.key === 'osm')!;

describe('B4458 道路互校进可信度总览', () => {
  it('① imagery_only ⇒ OSM 项 medium + 说明写覆盖缺口/漏判', () => {
    const t = buildDataTrust({ ...base, roadCross: { status: 'imagery_only', osmRoads: 0, imagerySegments: 33 } })!;
    const it0 = osmItem(t);
    expect(it0.level).toBe('medium');
    expect(it0.detail).toContain('33');
    expect(it0.detail).toContain('覆盖可能有缺口');
    expect(it0.detail).toContain('漏判');
  });

  it('② osm_unavailable ⇒ low 且明写"综合分可能偏高"', () => {
    const t = buildDataTrust({ ...base, roadCross: { status: 'osm_unavailable', osmRoads: 0, imagerySegments: 14 } })!;
    const it0 = osmItem(t);
    expect(it0.level).toBe('low');
    expect(it0.detail).toContain('道路取数失败');
    expect(it0.detail).toContain('综合分可能偏高');
    expect(t.level).toBe('low'); // 木桶
  });

  it('③ confirm / osm_only / both_sparse 不降级（只补说明）', () => {
    for (const st of ['confirm', 'osm_only', 'both_sparse'] as const) {
      const t = buildDataTrust({ ...base, roadCross: { status: st, osmRoads: 10, imagerySegments: 8 } })!;
      expect(osmItem(t).level, st).toBe('high');
    }
    expect(osmItem(buildDataTrust({ ...base, roadCross: { status: 'confirm', osmRoads: 10, imagerySegments: 8 } })!).detail)
      .toContain('两源印证');
  });

  it('④ 不新增权重项：items 仍 5 项，权重表里没有 road', () => {
    const t = buildDataTrust({ ...base, roadCross: { status: 'imagery_only', osmRoads: 0, imagerySegments: 9 } })!;
    expect(t.items.map((i) => i.key)).toEqual(['dem', 'osm', 'waterCross', 'satellite', 'vegetation']);
    expect(SRC).not.toMatch(/roadCross:\s*\d+/); // 权重表 W 里不许出现 roadCross
  });

  it('⑤ 接线：引擎两处 buildDataTrust 都传 roadCross', () => {
    expect(IDX).toMatch(/roadCross: roadCrossForReport,/);
    expect(IDX.match(/roadCross: roadCrossForReport,/g)?.length).toBe(2);
  });

  it('⑥ 反证：不传 roadCross 时说明里不出现"影像"（旧行为不变）', () => {
    const t = buildDataTrust({ ...base })!;
    expect(osmItem(t).level).toBe('high');
    expect(osmItem(t).detail).not.toContain('影像');
    expect(osmItem(t).detail).toBe('抓取正常');
  });
});
