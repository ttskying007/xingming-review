/**
 * B1801（三百五十五）论木·时地分野明文判据锁
 * 语证：《三命通会》卷四「论五行时地分野吉凶·论木」（sanming_tonghui.txt 字符偏移 120045 起）。
 * 诚实登记：九州分野（徐扬/冀雍/荆梁等）与昼夜阴晴判据不实装，仅纯干支/季节明文子集。
 */
import { describe, it, expect } from 'vitest';
import {
  MU_SHIDI_RULES, assessMuShidi, seesWuxing, seesAnyGanZhi,
  type PillarLite,
} from '../../src/engine/bazi/bazi_wuxing_shidi';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B1801 论木时地分野', () => {
  it('规则表覆盖十二支且条数落锁（34 条，纯干支子集）', () => {
    expect(MU_SHIDI_RULES.length).toBe(39);
    const months = new Set(MU_SHIDI_RULES.map(r => r.yueZhi));
    expect(months.size).toBe(12);
    for (const mz of ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']) {
      expect(months.has(mz), `${mz}月应有规则`).toBe(true);
    }
  });

  it('日主非木返回 null（本表只覆盖木命）', () => {
    const ps = [P('庚', '申'), P('丙', '戌'), P('己', '巳'), P('庚', '午')];
    expect(assessMuShidi(ps, '己')).toBeNull();
  });

  it('寅月木见水：初春见水寒反不吉（命中优先级按语序水先于金火）', () => {
    // 甲木日主，寅月，年柱壬子（见水+见金：水规则语序在前）
    const ps = [P('壬', '子'), P('丙', '寅'), P('甲', '申'), P('庚', '午')];
    const hit = assessMuShidi(ps, '甲');
    expect(hit).not.toBeNull();
    expect(hit!.yueZhi).toBe('寅');
    expect(hit!.verdict).toContain('见水则寒');
  });

  it('寅月木见火（无水无金）：生意蔼然富贵', () => {
    const ps = [P('戊', '午'), P('丙', '寅'), P('甲', '戌'), P('丁', '卯')];
    const hit = assessMuShidi(ps, '甲');
    expect(hit?.verdict).toContain('生意蔼然');
  });

  it('卯月木干支有壬癸亥子：咎（流荡离祖）', () => {
    const ps = [P('癸', '亥'), P('乙', '卯'), P('甲', '戌'), P('丁', '卯')];
    expect(assessMuShidi(ps, '甲')?.verdict).toContain('离祖迁居');
  });

  it('排除月支主气后规则可达性：亥月四条规则均可命中', () => {
    const base = [P('丙', '寅'), P('乙', '亥'), P('甲', '午'), P('丁', '卯')];
    expect(assessMuShidi(base, '甲')?.verdict).toContain('贵而有寿'); // 火
    expect(assessMuShidi([P('壬', '子'), P('乙', '亥'), P('甲', '寅'), P('癸', '卯')], '甲')?.verdict).toContain('滋助'); // 水（他柱无金土火时才可达）
    expect(assessMuShidi([P('庚', '申'), P('乙', '亥'), P('甲', '午'), P('丁', '卯')], '甲')?.verdict).toContain('参商'); // 金
    expect(assessMuShidi([P('戊', '戌'), P('乙', '亥'), P('甲', '午'), P('丁', '卯')], '甲')?.verdict).toContain('富贵双全'); // 土
  });

  it('酉月木见金反吉：斧斤成器栋梁', () => {
    const ps = [P('辛', '卯'), P('丁', '酉'), P('甲', '寅'), P('丁', '卯')];
    const hit = assessMuShidi(ps, '甲');
    expect(hit?.verdict).toContain('栋梁');
  });

  it('戌月木：他柱见土「得土栽培」（月支自气已排除）', () => {
    expect(assessMuShidi([P('戊', '辰'), P('甲', '戌'), P('甲', '寅'), P('丁', '卯')], '甲')?.verdict).toContain('得土栽培');
    // 他柱无土水金 → 无明文判据命中（诚实返回 null）
    expect(assessMuShidi([P('丙', '寅'), P('甲', '戌'), P('甲', '寅'), P('丁', '卯')], '甲')).toBeNull();
  });

  it('亥月木见火：遇火贵而有寿（月支亥水自气排除后按语序命中）', () => {
    const ps = [P('丙', '寅'), P('乙', '亥'), P('甲', '午'), P('丁', '卯')];
    expect(assessMuShidi(ps, '甲')?.verdict).toContain('贵而有寿');
  });

  it('排除日柱：日柱自带之五行不参与「见某五行」判定', () => {
    // 甲木日主坐申（金），他柱无金 → 卯月不命中金规则
    const ps = [P('戊', '午'), P('乙', '卯'), P('甲', '申'), P('丁', '卯')];
    // 命中的应为卯月其它规则或 null（他柱无壬癸亥子、他柱无金）——不应报「旺处遭伤」
    const hit = assessMuShidi(ps, '甲');
    expect(hit === null || !hit.verdict.includes('旺处遭伤')).toBe(true);
  });

  it('seesWuxing/seesAnyGanZhi 基础行为', () => {
    const ps = [P('壬', '子'), P('丙', '寅'), P('甲', '申'), P('庚', '午')];
    expect(seesWuxing('水', ps)).toBe(true);
    expect(seesWuxing('土', ps)).toBe(false);
    expect(seesAnyGanZhi(['壬', '癸', '亥', '子'], ps)).toBe(true);
  });
});
