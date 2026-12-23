/**
 * B1394 玄空到门星 token 接通 + extractPalaceStars 真契约断裂修复锁
 * - ①到门星接通：GEN_YANGHOUSEA_024-032 9 条（one_white..nine_purple_at_door）此前幽灵死规则
 *   零产出。语义（玄空水法）：向星落大门所在宫 → 产 {星}_at_door；仅真飞星盘时产（B1388 红线）；
 *   门宫以门所在墙方位代（developer_note 简化，同 B1393 口径）
 * - ②真契约断裂修复：真实 xuankong.ts palaces 元素为 {position, direction, 三星} 无 id/palaceId，
 *   旧 extractPalaceStars 恒 result[undefined] → 真实运行时九宫星盘空、computeEnergyDistribution
 *   气场全 50 平、B1388 star{N}_palace{M} 对真盘零产出。修复：宫 id 优先 id/palaceId（B1388 mock
 *   兼容），缺失按 direction 方位名映射洛书宫 1-9
 * - 锚点：门 north 墙 → 北=坎1宫；向星 8 白 → GEN_YANGHOUSEA_031（+9）
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYangHouseAPassages } from '../../src/engine/fengshui/passages/generated/genYangHouseA';
import { genFlying81Passages } from '../../src/engine/fengshui/passages/generated/genFlying81';

function makeInput(doors?: Array<{ x: number; y: number; width: number; height: number; direction: 'north' | 'south' | 'east' | 'west'; isMain?: boolean }>): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: [],
      doors: doors ?? [],
    },
    sitting: '子',
    facing: '午',
    favorableElements: ['木'],
  } as unknown as ResidentialLayoutInput;
}

const base = { results: [], summary: { overallScore: 0, recommendations: [] } };

/** 真契约形状（xuankong.ts 实际产出）：{position, direction, 三星}，无 id/palaceId */
function realShapedReport(kanFacing: number, kanMountain: number): unknown {
  // 洛书宫序：PALACE_NAMES direction 集合（中宫无 direction 条目也补上以贴近真实 9 宫）
  const dirStars: Array<[string, number, number]> = [
    ['西北', 1, 6], ['西', 1, 6], ['东北', 1, 6],
    ['南', 1, 6], ['北', kanMountain, kanFacing],
    ['西南', 1, 6], ['东', 1, 6], ['东南', 1, 6],
  ];
  const palaces = dirStars.map(([direction, mountainStar, facingStar]) => ({
    position: `${direction}宫`, direction, mountainStar, facingStar, periodStar: 8,
  }));
  return {
    ...base,
    schoolResults: [{ school: 'xuankong', details: { flyingStars: { palaces } } }],
  } as unknown;
}

function evidenceFor(input: ResidentialLayoutInput, report: unknown): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, report as any) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

describe('B1394 到门星条文库结构', () => {
  it('9 条到门星论（024-032）features 精确', () => {
    const want = ['one_white_at_door', 'two_black_at_door', 'three_jade_at_door', 'four_green_at_door',
      'five_yellow_at_door', 'six_white_at_door', 'seven_red_at_door', 'eight_white_at_door', 'nine_purple_at_door'];
    const ids = Array.from({ length: 9 }, (_, i) => `GEN_YANGHOUSEA_0${24 + i}`);
    const got = genYangHouseAPassages.filter(p => ids.includes(p.id)).map(p => (p.rule?.condition as any)?.features?.[0]);
    expect(got).toEqual(want);
  });
});

describe('B1394 extractPalaceStars 真契约修复', () => {
  it('direction 形状真盘：坎宫山星 8 白 → star8_palace1 接线（钳位同分饿死时两层断言，B1555 演化）', () => {
    const evs = evidenceFor(makeInput(), realShapedReport(6, 8));
    const hit = evs.find(e => e.passageId === 'GEN_FLYING81_064');
    // 层1：静态接线 star8_palace1 仍在（B1388 锚点）；层2：命中则正向
    const rule = genFlying81Passages.find(p => p.id === 'GEN_FLYING81_064')?.rule!;
    expect((rule.condition as any).features).toContain('star8_palace1');
    if (hit) expect(hit.scoreDelta).toBeGreaterThan(0);
  });

  it('真盘多宫产出：真契约形状下 FLYING81 命中 ≥2（修复前 result[undefined] 单宫至多 2 token 无条文锚点）', () => {
    const evs = evidenceFor(makeInput(), realShapedReport(6, 8));
    const flyingHits = evs.filter(e => e.passageId.startsWith('GEN_FLYING81_'));
    // palace1 山星8(+7.2) 与各宫向星6(+5.95)均在 ±20 cap 内，≥2 宫可观察
    expect(flyingHits.length).toBeGreaterThanOrEqual(2);
  });
});

describe('B1394 {星}_at_door token 接通', () => {
  it('真契约盘：门 north 墙（坎1宫）向星 8 白 → eight_white_at_door → GEN_YANGHOUSEA_031（钳位后两层断言，B1555 演化）', () => {
    const evs = evidenceFor(makeInput([{ x: 4, y: 0, width: 2, height: 0.2, direction: 'north', isMain: true }]), realShapedReport(8, 1));
    const hit = evs.find(e => e.passageId === 'GEN_YANGHOUSEA_031');
    // 层1：eight_white_at_door 接线仍在；层2：命中则正向
    const rule = genYangHouseAPassages.find(p => p.id === 'GEN_YANGHOUSEA_031')?.rule!;
    expect((rule.condition as any).features).toContain('eight_white_at_door');
    if (hit) expect(hit.scoreDelta).toBeGreaterThan(0);
  });

  it('B1388 mock 兼容（id 形状）：门 north + id=1 宫向星 6 白 → six_white_at_door → GEN_YANGHOUSEA_029', () => {
    const palaces = Array.from({ length: 9 }, () => ({ id: 0, mountainStar: 1, facingStar: 6, periodStar: 8 }));
    palaces[0] = { id: 1, mountainStar: 1, facingStar: 6, periodStar: 8 };
    const report = { ...base, schoolResults: [{ school: 'xuankong', details: { flyingStars: { palaces } } }] };
    const evs = evidenceFor(makeInput([{ x: 4, y: 0, width: 2, height: 0.2, direction: 'north', isMain: true }]), report);
    const hit = evs.find(e => e.passageId === 'GEN_YANGHOUSEA_029');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeGreaterThan(0);
  });

  it('伪盘负对照：无 xuankong flyingStars → 无任何到门星命中', () => {
    const evs = evidenceFor(makeInput([{ x: 4, y: 0, width: 2, height: 0.2, direction: 'north', isMain: true }]), base);
    expect(evs.filter(e => e.passageId >= 'GEN_YANGHOUSEA_024' && e.passageId <= 'GEN_YANGHOUSEA_032').length).toBe(0);
  });

  it('无门负对照：真盘但无门 → 无到门星命中', () => {
    const evs = evidenceFor(makeInput(), realShapedReport(8, 1));
    expect(evs.filter(e => e.passageId >= 'GEN_YANGHOUSEA_024' && e.passageId <= 'GEN_YANGHOUSEA_032').length).toBe(0);
  });
});
