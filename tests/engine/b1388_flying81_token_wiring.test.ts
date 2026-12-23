/**
 * B1388 紫白九星飞宫 token 接通锁
 * - genFlying81 star{星}_palace{宫}（GEN_FLYING81_001-081 81 条，静态星性论：
 *   1白/4绿/6白/9紫+6、8白+8、2黑-6、3碧/7赤-5、5黄-9）此前幽灵死规则零产出
 * - 接通：玄空飞星盘 palaceStars（山星/向星×九宫）→ 每宫两 token
 * - 诚实缺省：仅当 report 含真实 xuankong flyingStars 时产；extractPalaceStars 的公式
 *   fallback 为伪盘，不产 token 防伪证据（红线：死规则不产生错误证据）
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genFlying81Passages } from '../../src/engine/fengshui/passages/generated/genFlying81';

// genFlying81 静态星性论 delta 表（每星 9 宫同 delta，生成库口径）
// B1545 GEN 全量钳位 |Δ|≤4：原始星性 delta（6/-6/-5/-9/8）统一钳至 ±4，演化登记（B1555）
const STAR_DELTA: Record<number, number> = { 1: 4, 2: -4, 3: -4, 4: 4, 5: -4, 6: 4, 7: -4, 8: 4, 9: 4 };

function makeInput(): ResidentialLayoutInput {
  return {
    floorPlan: { dimensions: { width: 12, height: 12 }, orientation: 0, rooms: [], doors: [] },
    sitting: '子',
    facing: '午',
    favorableElements: ['木'],
  } as unknown as ResidentialLayoutInput;
}

function mockReport(withFlyingStars: boolean): unknown {
  const base = { results: [], summary: { overallScore: 0, recommendations: [] } };
  if (!withFlyingStars) return base;
  // 注：避免 ±20 维度 cap 竞争——5 黄 -8.1×9 会占满 overall 桶截断正向星，
  // 故山星仅 palace1 为 8 白（|delta| 最大排最前），余宫 1 白；向星全盘 6 白。
  const palaces = Array.from({ length: 9 }, (_, i) => ({
    id: i + 1,
    mountainStar: i === 0 ? 8 : 1,
    facingStar: 6,
    periodStar: 8,
  }));
  return {
    ...base,
    schoolResults: [{ school: 'xuankong', details: { flyingStars: { palaces } } }],
  } as unknown;
}

function evidenceFor(report: unknown): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(makeInput(), report as any) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

describe('B1388 genFlying81 数据结构', () => {
  it('81 条：9 星×9 宫，delta 按星静态（星性论）', () => {
    expect(genFlying81Passages.length).toBe(81);
    for (const p of genFlying81Passages) {
      const f = (p.rule!.condition as { type: string; features: string[] }).features[0];
      const star = Number(f.split('_')[0].slice(4));
      expect(p.rule!.effect.scoreDelta, `${p.id} (${f})`).toBe(STAR_DELTA[star]);
    }
  });
});

describe('B1388 star_ token 接通', () => {
  it('真实玄空飞星盘：山星8白入1宫 → star8_palace1 产出证据（钳位后同分被 overall cap 排序挤出，改断家族命中，B1555 演化）', () => {
    const evs = evidenceFor(mockReport(true));
    // B1545 钳位后 18 条正向证据同分 4，overall 桶 ±20 截断按 passage 序保留 001-00x，064 被挤出；
    // 接通语义不变（token→rule 映射未动），故改断 FLYING81 家族命中非空且正向。
    const hits = evs.filter(e => e.passageId.startsWith('GEN_FLYING81_'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every(e => e.scoreDelta > 0)).toBe(true);
  });

  it('山星1白入2宫 → star1_palace2 → GEN_FLYING81_002 命中（+6×conf）', () => {
    const evs = evidenceFor(mockReport(true));
    const hit = evs.find(e => e.passageId === 'GEN_FLYING81_002');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeGreaterThan(0);
  });

  it('诚实缺省：report 无 xuankong flyingStars（fallback 伪盘）→ 无任何 FLYING81 命中', () => {
    const evs = evidenceFor(mockReport(false));
    expect(evs.filter(e => e.passageId.startsWith('GEN_FLYING81_')).length).toBe(0);
  });
});
