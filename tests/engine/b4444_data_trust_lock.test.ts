/**
 * B4444 —— 四路证据散在五个字段里，用户要自己拼 ⇒ 合成"数据可信度"一句结论
 *
 * 用户重点：数据（OSM/DEM/卫星）不完美时，交叉校验的产出应是**"哪些结论可以当真"**。
 * 此前 `dem.metadata` / `osmDegraded` / `waterCrossValidation` / `satelliteWaterCross` /
 * `satelliteVegetationCross` 各自独立，界面没有汇总。
 *
 * 处置：`buildDataTrust()` 纯聚合（**不改评分**）——五项定级 → 加权分 + **木桶等级** + 一句可执行的话；
 * 结论同时进 `details.dataTrust`（卡片可展开逐项）与 `recommendations`（一行）。
 * 关键：details 与 recommendations 用**同一份聚合结果**（先算成变量），避免两处说法不一致。
 *
 * 判据：
 *  ① 木桶原则：任一项 low ⇒ 整体 low；无 low 有 medium ⇒ medium；全 high ⇒ high；
 *  ② 分数按权重（dem 30 / osm 25 / waterCross 20 / satellite 15 / vegetation 10），clamp 0–100；
 *  ③ 关键降级必须体现在 note 里（OSM 降级 ⇒ 明说"综合分可能偏高"；卫星不可用 ⇒ 点名）；
 *  ④ 接线：`dataTrust` 进 details + recommendations，且**两者同源**（同一变量）；
 *  ⑤ **反证**：把木桶改成"取平均" ⇒ 三 high 一 low 的场景会被判 high（必须红）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildDataTrust } from '../../src/engine/fengshui/yin/data_trust';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

const good = {
  dem: { source: 'copernicus-gl30', resolutionM: 30, degraded: false, partialCoverage: false },
  osm: { degraded: false },
  waterCross: { status: 'aligned', medianNearestM: 40 },
  satelliteWater: { status: 'confirm', source: 'ndwi' },
  satelliteVegetation: { status: 'confirm_lush' },
};

describe('B4444 数据可信度', () => {
  it('① 木桶：任一 low ⇒ 整体 low；medium ⇒ medium；全 high ⇒ high', () => {
    expect(buildDataTrust(good)?.level).toBe('high');
    expect(buildDataTrust({ ...good, osm: { degraded: true, detail: '道路' } })?.level).toBe('low');
    expect(buildDataTrust({ ...good, dem: { ...good.dem, resolutionM: 227 } })?.level).toBe('medium');
    // 卫星不可用只到 medium（可选增强），但 OSM 降级是 low
    expect(buildDataTrust({ ...good, satelliteWater: { status: 'unavailable', source: 'ndwi' } })?.level).toBe('medium');
  });

  it('② 分数在 0–100 且随降级下降', () => {
    const hi = buildDataTrust(good)!.score;
    const lo = buildDataTrust({ ...good, osm: { degraded: true } })!.score;
    expect(hi).toBeGreaterThan(lo);
    expect(hi).toBeLessThanOrEqual(100);
    expect(lo).toBeGreaterThanOrEqual(0);
  });

  it('③ note 必须点名关键降级（OSM 降级 ⇒ 综合分可能偏高）', () => {
    const t = buildDataTrust({ ...good, osm: { degraded: true, detail: '道路' } })!;
    expect(t.note).toContain('地图要素（OSM）');
    const item = t.items.find((i) => i.key === 'osm')!;
    expect(item.detail).toContain('综合分可能偏高');
    expect(item.detail).toContain('道路');
  });

  it('④ 接线：details.dataTrust + recommendations 同源', () => {
    expect(IDX).toContain('dataTrust: buildDataTrust({');
    expect(IDX).toContain('const dataTrustNote = (() => {');
    expect(IDX).toContain('if (dataTrustNote) recommendations.push(dataTrustNote);');
    // 三路交叉结论先算成变量，details 与 trust 共用（不许各算一次）
    expect(IDX).toContain('const waterCrossForTrust = assessWaterCross(');
    expect(IDX).toContain('waterCrossValidation: waterCrossForTrust,');
    expect(IDX).toContain('satelliteWaterCross: satelliteWaterCrossForTrust,');
    expect(IDX).toContain('satelliteVegetationCross: satelliteVegetationForTrust,');
    // 面板两处（完整卡 + 精简卡）
    expect((PANEL.match(/<DataTrustBlock trust=/g) ?? []).length).toBe(2);
    expect(PANEL).toContain('data-testid="yin_data_trust"');
  });

  it('⑤ 反证：若按"平均"而非木桶，三 high 一 low 会被判 high', () => {
    const t = buildDataTrust({ ...good, osm: { degraded: true } })!;
    const avgLevel = (() => {
      // 若只看分数阈值（>=70 算 high），该场景就会判 high —— 说明木桶是必要的
      const s = t.score;
      return s >= 70 ? 'high' : s >= 45 ? 'medium' : 'low';
    })();
    expect(t.level).toBe('low');
    expect(avgLevel).not.toBe('low'); // 平均口径会漏掉"有一路完全不可信"
  });
});
