/**
 * B1524 永久锁：覆盖第六十波——地理五诀幽灵清理（2 改挂/收敛 + 3 撤除）。
 *
 * - DLWJ_010 藏风聚气: features 收敛为 ['water_gathering_hall']（registry L244 derived 可达；
 *   移除幽灵 wind_sheltered/back_mountain_support），Δ9→+2/0.7
 * - DLWJ_014 龙高虎低: dragon_higher_tiger_lower(幽灵) → dragon_tiger_balanced(registry L296)，Δ6→+2/0.7
 * - DLWJ_009 窝钳乳突 / DLWJ_023 水口局方位 / DLWJ_026 水破长生：
 *   registry 无等价 token 且引擎无观测路径（C 档），撤除 rule、条文保留供检索。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const body = read('src/engine/fengshui/passages/dili_wujue.ts');

describe('B1524 覆盖第六十波（地理五诀幽灵清理）', () => {
  it('DLWJ_010 收敛为 registry 可达单 token', () => {
    const p = getAllPassages().find((x) => x.id === 'DLWJ_010');
    expect((p!.rule!.condition as { features: string[] }).features).toEqual(['water_gathering_hall']);
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(p!.rule!.effect.confidence).toBe(0.7);
  });

  it('DLWJ_014 改挂 dragon_tiger_balanced', () => {
    const p = getAllPassages().find((x) => x.id === 'DLWJ_014');
    expect((p!.rule!.condition as { features: string[] }).features).toEqual(['dragon_tiger_balanced']);
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(p!.rule!.effect.confidence).toBe(0.7);
  });

  it('DLWJ_009/023/026 幽灵 rule 已撤除（条文仍在）', () => {
    for (const id of ['DLWJ_009', 'DLWJ_023', 'DLWJ_026']) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p).toBeDefined();
      expect(p!.rule).toBeUndefined();
    }
  });

  it('DLWJ_050 附带收敛为 mingtang_present（同书 wind_sheltered 清理）', () => {
    const p = getAllPassages().find((x) => x.id === 'DLWJ_050');
    expect((p!.rule!.condition as { features: string[] }).features).toEqual(['mingtang_present']);
  });

  it('旧幽灵 token 不回潮（本波六条）', () => {
    for (const t of ['wind_sheltered', 'back_mountain_support', 'hairpin_point', 'water_breaks_birth', 'water_gate_direction_match', 'dragon_higher_tiger_lower', 'nest_point', 'water_gate_direction_match', 'water_breaks_birth']) {
      expect(body.includes("'" + t + "'")).toBe(false);
    }
  });
});
