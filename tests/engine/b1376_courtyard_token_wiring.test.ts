/**
 * B1376 天井方位 token 接通锁
 * - genYzGeju court_0..7（GEN_YZGEJU_089-096 天井八宫，delta4/conf0.8）此前为幽灵死规则
 * - residential_layout_engine 接通：户型中 type='courtyard_space' 或 courtyard===true 的房间，
 *   按八方位（正北0…西北7）push court_N
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';

function makeInput(
  courtyardRooms: Array<{ x: number; y: number; width: number; height: number; direction?: string }>,
  onlyCourtyard = false,
): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: [
        // B1450：onlyCourtyard=true 时不含主卧（避免后续批次新增 overall 证据饱和 ±20 上限饿死天井条文）
        ...(onlyCourtyard ? [] : [{ id: 'main', name: '主卧', type: 'master_bedroom', x: 0, y: 0, width: 4, height: 4 }]),
        ...courtyardRooms.map((r, i) => ({ id: `ct${i}`, name: `院心${i}`, type: 'courtyard_space', ...r })),
      ],
    },
    sitting: '子山午向',
    facing: '午',
    favorableElements: ['木'],
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

describe('B1376 天井方位 token 接通', () => {
  it('court_7（天井西北 GEN_YZGEJU_096 delta 4）可被 token 触发（幽灵复活）', () => {
    const ev = executePassageRules({ type: 'yang', yangFeatures: ['residential', 'court_7'] } as any);
    const hit = ev.find(e => e.passageId === 'GEN_YZGEJU_096');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(3, 5); // B1555：钳位后 4×0.75（原 3.2=4×0.8）
  });

  it('户型中院心（courtyard_space，direction 已录入）触发对应 court token', () => {
    const design = designResidentialLayout(makeInput([
      { x: 9, y: 9, width: 3, height: 3, direction: '西北' },
    ]), mockReport);
    const hit = (design as unknown as { passageEvidence: Array<{ passageId: string }> }).passageEvidence
      .find(e => e.passageId === 'GEN_YZGEJU_096');
    expect(hit).toBeDefined();
  });

  it('院心 direction 未录入时按几何中心回退计算（正南方位 → court_4）', () => {
    // 屏幕上方=北：y 底边中点 → 正南
    // B1450 修复说明：仅保留院心房间。原场景含主卧，其后 B1377+ 批次新增的
    // overall 维度证据（GEN_YANGHOUSEA/GEN_ROOMLAYOUT 等 5.1 级）在 B445 ±20 累计上限
    // 内先饱和，把 delta 3.2 的天井证据饿死——机制有意（上限防分值爆表），测试场景改用
    // 仅院心户型验证回退链路（direction 未录 → calculateRoomDirection 几何中心 → court_4 → 条文）。
    const design = designResidentialLayout(makeInput([
      { x: 4.5, y: 9.5, width: 3, height: 2 },
    ], true), mockReport);
    const hit = (design as unknown as { passageEvidence: Array<{ passageId: string }> }).passageEvidence
      .find(e => e.passageId === 'GEN_YZGEJU_093');
    expect(hit).toBeDefined();
  });

  it('无院心时不产出 court token（负对照）', () => {
    const design = designResidentialLayout(makeInput([]), mockReport);
    const evs = (design as unknown as { passageEvidence: Array<{ passageId: string }> }).passageEvidence;
    expect(evs.find(e => /^GEN_YZGEJU_(089|09[0-6])$/.test(e.passageId))).toBeUndefined();
  });
});
