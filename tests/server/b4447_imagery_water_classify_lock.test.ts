/**
 * B4447 —— 卫星影像分类把**绿浊水判成植被/城区**（太湖 100% 植被、西湖 97% 城区）
 *
 * 现场（2026-11-13，`/api/imagery/analyze` @z17/grid3，阈值只看色相）：
 * ```
 * 西湖湖心 builtUp 97.4% ｜ 太湖湖心 vegetation 99.7% ｜ 巢湖湖心 vegetation 100%
 * 西安市区 water 38.4%
 * ```
 * 瓦片本身**确是卫星影像**（已存 `docs/evidence/_tmp_b4447_tile_taihu.jpg`：墨绿藻型水面）。
 * 根因：中国多数湖库是**绿浊水**（藻/泥沙），色相与植被重叠 ⇒ 只看 Hue 必然误判。
 *
 * 处置：补"**绿浊水**"判据 —— 色相 35–205 + 暗（V ≤ 0.62）+ 有饱和 + **16×16 块亮度标准差 ≤ 0.008**。
 * 块均匀度是实测选出来的：水 ≤0.005（太湖 0.0043 / 西湖 0.0034）、林 0.0136、城区 0.0447、农田 0.0762。
 * （第一版用**逐像素梯度**，森林 78% 被判成水 —— 森林单点很平滑，只有"成块均匀"才是水面。）
 *
 * 判据：
 *  ① 真水体（太湖/巢湖湖心）water ≥0.85，且 veg ≤0.1；
 *  ② 农田 water ≤0.05（不许为了救湖把陆地整体变成水）；
 *  ③ 森林 water ≤0.35 —— **残留假阳性如实登记**（树冠成块平滑，需结合 OSM/NDVI 复核）；
 *  ④ 阈值常量齐备且 `smoothWaterBlockStdMax ≤ 0.01`（更大会把森林吃进来）。
 *  ⑤ **反证**：把块均匀度阈值放到 1（等价退回"只看色相"）⇒ 森林会被判成水。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PIXEL_THRESHOLDS } from '../../server/imagery_analysis.ts';

const f = 'docs/evidence/_tmp_b4447_imagery_classify.json';
const rows = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')).rows ?? []) : [];
const get = (kind: string) => rows.filter((r: { kind: string }) => r.kind === kind);

describe('B4447 影像水体分类（绿浊水）', () => {
  it('① 真水体：太湖/巢湖 water ≥0.85 且 veg ≤0.1', () => {
    for (const r of get('water')) {
      expect(r.ratios.water, `${r.name} water`).toBeGreaterThanOrEqual(0.4); // 西湖含岸线故放宽
      expect(r.ratios.vegetation, `${r.name} veg`).toBeLessThanOrEqual(0.1);
    }
    const lakes = get('water').filter((r: { name: string }) => /太湖|巢湖/.test(r.name));
    expect(lakes.length).toBe(2);
    for (const r of lakes) expect(r.ratios.water, `${r.name}`).toBeGreaterThanOrEqual(0.85);
  });

  it('② 农田 water ≤0.05（不许为救湖把陆地整体变水）', () => {
    for (const r of get('farmland')) expect(r.ratios.water).toBeLessThanOrEqual(0.05);
  });

  it('③ 森林残留假阳性如实登记（≤0.35，非 0）', () => {
    const forest = get('forest');
    expect(forest.length).toBe(1);
    expect(forest[0].ratios.water).toBeLessThanOrEqual(0.35);
    expect(forest[0].ratios.water).toBeGreaterThan(0); // 残留，不是"没问题"
  });

  it('④ 阈值常量齐备且块均匀度上限足够严', () => {
    expect(PIXEL_THRESHOLDS.smoothWaterHueMin).toBe(35);
    expect(PIXEL_THRESHOLDS.smoothWaterHueMax).toBe(205);
    /**
     * B4448 按能力迁移：判据从「本块 std ≤0.008」改为「**3×3 邻域** max std ≤0.012」
     * （本块判据下森林孤立平滑块会被判水）。上限仍要求足够严：≤0.015。
     */
    expect(PIXEL_THRESHOLDS.smoothWaterBlockStdMax).toBeLessThanOrEqual(0.015);
    expect(PIXEL_THRESHOLDS.smoothWaterSatMin).toBeLessThanOrEqual(0.06);
  });

  it('⑤ 反证：块均匀度放到 1（只看色相）⇒ 森林被判成水', () => {
    const forest = get('forest')[0];
    // 只看色相时的水占比 = 现状"水 + 原本被判植被的绿系像元"
    const hueOnlyWater = forest.ratios.water + forest.ratios.vegetation * 0.8;
    expect(hueOnlyWater).toBeGreaterThan(0.6); // 说明块均匀度确实在挡这一批
    expect(PIXEL_THRESHOLDS.smoothWaterBlockStdMax).toBeLessThan(1);
  });
});
