/**
 * B1374 玄空秘旨（XKMZ）规则接通锁
 * - 7 条语义桥（feature_registry DERIVE_RULES）复活幽灵 token：fire_metal_clash /
 *   wood_fire_generate / metal_earth_rich / zhen_geng_marshal / wu_you_wine /
 *   ji_shu_banish / lei_di_shackle
 * - 4 条新规则（XKMZ_006/008/025/026）+ 既有 2 条（XKMZ_009/010）全部可被
 *   combo_ms{m}_xs{x} 真实触发，unconsumed=0
 * - 约束锁：delta ≤10、confidence 0.7–0.8、applicableTo 仅 ['yang']
 * - 幽灵 token 登记锁：2145 个无产出死 token 已落盘 docs/数据完整性报告_B1374
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed } from '../../src/engine/fengshui/passages/coverage_audit';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';

function probeYang(combo: string) {
  return executePassageRules({
    type: 'yang',
    yangFeatures: [combo],
    scores: { dragon: 50, sand: 50, water: 50, xue: 50, facing: 50 },
  }).filter(e => e.passageId.startsWith('XKMZ'));
}

describe('B1374 玄空秘旨规则接通', () => {
  const xkmz = getAllPassages().filter(p => p.source === '玄空秘旨');
  const RULED_IDS = ['XKMZ_006', 'XKMZ_008', 'XKMZ_009', 'XKMZ_010', 'XKMZ_025', 'XKMZ_026'];

  it('30 条秘旨中恰有 6 条带规则，全部被产出 token 消费（幽灵复活）', () => {
    expect(xkmz.length).toBe(30);
    const ruled = xkmz.filter(p => p.rule);
    expect(ruled.map(p => p.id).sort()).toEqual([...RULED_IDS].sort());
    expect(ruled.filter(p => !isRuleConsumed(p))).toHaveLength(0);
  });

  it('combo_ms9_xs7（九紫+七赤/六白）触发回禄与午酉花酒双向证据', () => {
    const ids = probeYang('combo_ms9_xs7').map(e => e.passageId);
    expect(ids).toContain('XKMZ_009');
    expect(ids).toContain('XKMZ_006');
  });

  it('combo_ms3_xs9（三碧/四绿+九紫）触发木火通明', () => {
    const ids = probeYang('combo_ms3_xs9').map(e => e.passageId);
    expect(ids).toContain('XKMZ_010');
  });

  it('combo_ms6_xs8（六白/七赤+八白/二黑/五黄）触发坚金遇土主富', () => {
    const ids = probeYang('combo_ms6_xs8').map(e => e.passageId);
    expect(ids).toContain('XKMZ_025');
  });

  it('combo_ms3_xs7（三碧+七赤）触发震庚会局', () => {
    const ids = probeYang('combo_ms3_xs7').map(e => e.passageId);
    expect(ids).toContain('XKMZ_026');
  });

  it('combo_ms7_xs1（七赤+一白）触发鸡鼠徒流', () => {
    const ids = probeYang('combo_ms7_xs1').map(e => e.passageId);
    expect(ids).toContain('XKMZ_008');
  });

  it('无组合 token 时无 XKMZ 证据（负对照）', () => {
    const ev = executePassageRules({
      type: 'yang',
      yangFeatures: ['star_peaks_visible'],
      scores: { dragon: 50, sand: 50, water: 50, xue: 50, facing: 50 },
    });
    expect(ev.filter(e => e.passageId.startsWith('XKMZ'))).toHaveLength(0);
  });

  it('新规则约束锁：delta ≤10、confidence 0.7–0.8、applicableTo 仅 yang', () => {
    for (const p of xkmz.filter(q => RULED_IDS.includes(q.id))) {
      const r = p.rule!;
      expect(Math.abs(r.effect.scoreDelta)).toBeLessThanOrEqual(10);
      expect(r.effect.confidence).toBeGreaterThanOrEqual(0.7);
      expect(r.effect.confidence).toBeLessThanOrEqual(0.8);
      expect(r.applicableTo).toEqual(['yang']);
    }
  });

  it('幽灵 token 登记落盘锁：2145 死 token 清单已登记（后续批次接通）', () => {
    const doc = readFileSync(
      resolve(__dirname, '../../docs/数据完整性报告_B1374_玄空秘旨规则接通与幽灵token登记.md'),
      'utf8',
    );
    expect(doc).toContain('2145');
    expect(doc).toContain('combo_ms9_xs7');
    expect(doc).toContain('genYzFull.ts');
  });
});
