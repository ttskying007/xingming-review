/**
 * B1037 永久测试：坐向 ↔ 水口方位**一致性核验**
 *
 * 形法通说（古籍常见判读）：水口以在**下手方**为常且宜**关锁**；若正对**向首**（当面直去），
 * 古法多以为**去水无情**、气不聚；在**坐山**之后则须别察来龙与后托。
 *
 * 本批为 **advisory-only** 纯判定：只给方位关系与提示，不判定吉凶结论；
 * 「下手/上手」以**向首为基准**做左右判定（右手侧为下水侧）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeOrientationWaterRelation } from '../../src/engine/fengshui/yin/orientation_water_relation.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const SCENE = read('src/components/visualizations/YinTerrain3DScene.tsx');
const MOD = read('src/engine/fengshui/yin/orientation_water_relation.ts');

describe('B1037 坐向 ↔ 水口方位', () => {
  it('坐北朝南（向首 180°）四向判定齐备', () => {
    const sit = 0; // 坐北
    const face = 180; // 朝南
    // 水口正南（向首方）
    const f = analyzeOrientationWaterRelation({ sittingDeg: sit, facingDeg: face, waterGateBearingDeg: 180 });
    expect(f.relation).toBe('at-facing');
    expect(Math.abs(f.relativeToFacingDeg)).toBeLessThanOrEqual(30);
    expect(f.note).toContain('向首方');
    expect(f.note).toContain('实地踏勘');

    // 水口正北（坐山方）
    const b = analyzeOrientationWaterRelation({ sittingDeg: sit, facingDeg: face, waterGateBearingDeg: 0 });
    expect(b.relation).toBe('at-sitting');
    expect(b.note).toContain('坐山方');

    // 水口西南（向首右旋 +45° ⇒ 下手侧）
    const d = analyzeOrientationWaterRelation({ sittingDeg: sit, facingDeg: face, waterGateBearingDeg: 225 });
    expect(d.relation).toBe('descending');
    expect(d.relativeToFacingDeg).toBeGreaterThan(0);
    expect(d.note).toContain('下手方');
    expect(d.note).toContain('关锁');

    // 水口东南（向首左旋 −45° ⇒ 上手侧）
    const a = analyzeOrientationWaterRelation({ sittingDeg: sit, facingDeg: face, waterGateBearingDeg: 135 });
    expect(a.relation).toBe('ascending');
    expect(a.relativeToFacingDeg).toBeLessThan(0);
    expect(a.note).toContain('上手方');
  });

  it('facingDeg 缺省取 坐山+180；角度归一（负角/超 360）', () => {
    const r = analyzeOrientationWaterRelation({ sittingDeg: -30, waterGateBearingDeg: 330 });
    expect(r.sittingDeg).toBe(330);
    expect(r.facingDeg).toBe(150);
    // 水口 330 = 坐山方（与向首 150 相差 180）⇒ at-sitting
    expect(r.relation).toBe('at-sitting');
  });

  it('容差可配置：收紧容差后「向首附近」归入上手/下手', () => {
    const input = { sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 205 }; // δ=+25°
    expect(analyzeOrientationWaterRelation(input).relation).toBe('at-facing'); // 默认 30° 容差
    const strict = analyzeOrientationWaterRelation({ ...input, frontToleranceDeg: 10 });
    expect(strict.relation).toBe('descending');
    // 角差一致（容差只影响归类，不改测量）
    expect(strict.relativeToFacingDeg).toBe(25);
  });

  it('相对角差归一到 (-180, 180]（跨 0° 不跳变）', () => {
    const a1 = analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 10, waterGateBearingDeg: 355 });
    expect(a1.relativeToFacingDeg).toBeGreaterThan(-30);
    expect(a1.relativeToFacingDeg).toBeLessThan(0);
    const a2 = analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 355, waterGateBearingDeg: 10 });
    expect(a2.relativeToFacingDeg).toBeGreaterThan(0);
    expect(a2.relativeToFacingDeg).toBeLessThan(30);
  });

  it('advisory-only 红线：模块不引用评分链路；各结论均附踏勘/察提示', () => {
    expect(MOD).not.toContain('point_selection');
    expect(MOD).not.toContain('weights');
    expect(MOD).not.toContain('score');
    const notes = [
      analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 180 }).note,
      analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 0 }).note,
      analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 225 }).note,
      analyzeOrientationWaterRelation({ sittingDeg: 0, facingDeg: 180, waterGateBearingDeg: 135 }).note,
    ];
    for (const n of notes) expect(/踏勘|察看|察/.test(n)).toBe(true);
  });

  it('3D 接线：生成「水口方位」标注（含相对向首角差与 tone 映射）', () => {
    expect(SCENE).toContain("import { analyzeOrientationWaterRelation } from '../../engine/fengshui/yin/orientation_water_relation';");
    expect(SCENE).toContain('analyzeOrientationWaterRelation({');
    expect(SCENE).toContain('sittingDeg: facing + 180, // 坐山 = 向首对冲');
    expect(SCENE).toContain("ow.relation === 'at-facing' ? '水口当面'");
    expect(SCENE).toContain("ow.relation === 'descending' ? '水口在下手'");
    expect(SCENE).toContain('text: `${tag}（相对向首 ${Math.round(ow.relativeToFacingDeg)}°）`');
    // 依赖项包含 facing 与 waterGateEstimate（否则方位变化不重算）
    // b2771 锚演进：+dragonAuthenticity（B2606-B2607）
    expect(SCENE).toContain('dragonFeatures, facing, waterGateEstimate, dragonAuthenticity]);');
  });
});
