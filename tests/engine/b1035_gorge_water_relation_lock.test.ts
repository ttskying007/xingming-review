/**
 * B1035 永久测试：过峡束气 ↔ 水（**峡中水法**）
 *
 * 形法通说：过峡为龙脉**束气**之处，最忌**水劫**（水横冲峡中）与**风吹气散**；
 * 峡中有水**护送/界止**则气有所聚。本批量化「峡 ↔ 最近水体」关系并给出**提示**
 * （advisory-only，不改评分）。
 *
 * ⚠️ 诚实标注：只给几何关系与提示，不判定吉凶结果；水之缓急、堤岸高下与是否真「劫」
 *   仍须**实地踏勘**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeGorgeWaterRelation } from '../../src/engine/fengshui/yin/dragon_water_interaction.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const PANEL = read('src/components/panels/yin/YinResultsPanel.tsx');
const MOD = read('src/engine/fengshui/yin/dragon_water_interaction.ts');

/** 东西向龙脉（过峡处走向 ≈ 正东—正西） */
const veinE: Array<[number, number]> = [[29.5, 114.1], [29.5, 114.2], [29.5, 114.3]];

describe('B1035 峡中水法', () => {
  it('水横交峡中（正交且贴近）→ water-cross（提示「水劫」并须实地看冲射）', () => {
    const r = analyzeGorgeWaterRelation({
      gorgePos: [29.5, 114.2],
      veinPath: veinE,
      waterPaths: [[[29.49, 114.2], [29.5, 114.2], [29.51, 114.2]]],
    });
    expect(r.relation).toBe('water-cross');
    expect(r.waterGapM).toBeLessThanOrEqual(150);
    expect(r.crossingAngleDeg).toBeGreaterThanOrEqual(60);
    expect(r.note).toContain('水劫');
    expect(r.note).toContain('实地');
  });

  it('水顺峡而行（近平行）→ water-along（水护送龙）', () => {
    const r = analyzeGorgeWaterRelation({
      gorgePos: [29.5, 114.2],
      veinPath: veinE,
      waterPaths: [[[29.5008, 114.1], [29.5008, 114.2], [29.5008, 114.3]]],
    });
    expect(r.relation).toBe('water-along');
    expect(r.crossingAngleDeg).toBeLessThanOrEqual(25);
    expect(r.note).toContain('护送');
  });

  it('峡近水但斜交 → water-near（宜看对峡心有无冲射）', () => {
    const r = analyzeGorgeWaterRelation({
      gorgePos: [29.5, 114.2],
      veinPath: veinE,
      // 45° 斜向水体，距峡心约数十米
      waterPaths: [[[29.4990, 114.1990], [29.4995, 114.1995], [29.5000, 114.2000]]],
    });
    expect(['water-near', 'water-cross']).toContain(r.relation);
    expect(r.note).toContain('实地');
  });

  it('峡中远处无水 → dry（提示乏水界止、忌风吹气散，须踏勘）', () => {
    const r = analyzeGorgeWaterRelation({
      gorgePos: [29.5, 114.2],
      veinPath: veinE,
      waterPaths: [[[29.45, 114.2], [29.46, 114.2]]],
    });
    expect(r.relation).toBe('dry');
    expect(r.waterGapM).toBeGreaterThan(150);
    expect(r.note).toContain('无水');
    expect(r.note).toContain('踏勘');
  });

  it('无水体数据 → unknown（提示峡中最忌水劫与风吹，宜实地察看）', () => {
    const r = analyzeGorgeWaterRelation({ gorgePos: [29.5, 114.2], veinPath: veinE, waterPaths: [] });
    expect(r.relation).toBe('unknown');
    expect(r.nearestWater).toBeNull();
    expect(r.note).toContain('实地');
  });

  it('阈值可覆盖：放宽 nearDistanceM 后同一输入由 dry 变 water-cross', () => {
    const input = {
      gorgePos: [29.5, 114.2] as [number, number],
      veinPath: veinE,
      waterPaths: [[[29.48, 114.2], [29.49, 114.2], [29.497, 114.2]] as Array<[number, number]>],
    };
    const strict = analyzeGorgeWaterRelation({ ...input, nearDistanceM: 100 });
    const loose = analyzeGorgeWaterRelation({ ...input, nearDistanceM: 3000 });
    expect(strict.relation).toBe('dry');
    expect(loose.relation).toBe('water-cross');
    expect(strict.waterGapM).toBe(loose.waterGapM);
  });

  it('advisory-only 红线：模块不引用评分链路；各结论均附核验/踏勘提示', () => {
    expect(MOD).not.toContain('point_selection');
    expect(MOD).not.toContain('weights');
    expect(MOD).not.toContain('score');
    const notes = [
      analyzeGorgeWaterRelation({ gorgePos: [29.5, 114.2], veinPath: veinE, waterPaths: [[[29.49, 114.2], [29.5, 114.2]]] }).note,
      analyzeGorgeWaterRelation({ gorgePos: [29.5, 114.2], veinPath: veinE, waterPaths: [[[29.5008, 114.2], [29.5008, 114.3]]] }).note,
      analyzeGorgeWaterRelation({ gorgePos: [29.5, 114.2], veinPath: veinE, waterPaths: [[[29.45, 114.2], [29.46, 114.2]]] }).note,
      analyzeGorgeWaterRelation({ gorgePos: [29.5, 114.2], veinPath: veinE, waterPaths: [] }).note,
    ];
    for (const n of notes) expect(/踏勘|实地|察/.test(n)).toBe(true);
  });

  it('面板接线：龙脉特征区展示峡中水法（含四类标签与去星号文案）', () => {
    expect(PANEL).toContain("import { analyzeGorgeWaterRelation } from '../../../engine/fengshui/yin/dragon_water_interaction';");
    expect(PANEL).toContain('analyzeGorgeWaterRelation({');
    expect(PANEL).toContain("gw.relation === 'water-along' ? '峡中水护送'");
    expect(PANEL).toContain("gw.relation === 'water-cross' ? '峡中水横交'");
    expect(PANEL).toContain("gw.relation === 'water-near' ? '峡近水' : '峡中无水'");
    expect(PANEL).toContain("gw.note.replace(/[*]{2}/g, '')");
    // 取该穴 dragonFeatures 的 gorge 与 details 水系路径
    expect(PANEL).toContain('df.gorge ?? (df.gorgeMorphs?.[0]?.pos)');
    expect(PANEL).toContain('waterFeaturesList');
  });
});
