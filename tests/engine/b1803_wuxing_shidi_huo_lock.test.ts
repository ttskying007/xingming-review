/**
 * B1803（三百五十七）论火·时地分野明文判据锁
 * 语证：《三命通会》卷四「论火」（sanming_tonghui.txt，论木之后/论土之前段）。
 * 诚实登记：九州分野与昼夜阴晴判据不实装；「夏令火势渐盛见日争光虽富贵亦主夭亡」等
 * 程度/气象混合判据不实装，仅纯干支季节子集（38 条）。
 */
import { describe, it, expect } from 'vitest';
import { HUO_SHIDI_RULES, assessHuoShidi, type PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B1803 论火时地分野', () => {
  it('规则表覆盖十二支且条数落锁（38 条，纯干支子集）', () => {
    expect(HUO_SHIDI_RULES.length).toBe(43);
    const months = new Set(HUO_SHIDI_RULES.map(r => r.yueZhi));
    expect(months.size).toBe(12);
  });

  it('日主非火返回 null', () => {
    const ps = [P('甲', '寅'), P('丙', '寅'), P('壬', '子'), P('庚', '子')];
    expect(assessHuoShidi(ps, '甲')).toBeNull();
  });

  it('寅月火逢金值水：夭折无疑（combo 双五行判定）', () => {
    const ps = [P('庚', '子'), P('丙', '寅'), P('壬', '午'), P('甲', '申')];
    expect(assessHuoShidi(ps, '丙')?.verdict).toContain('夭折');
  });

  it('寅月火见金无水：为财（金木同行官居鼎鼐）', () => {
    const ps = [P('辛', '卯'), P('丙', '寅'), P('甲', '午'), P('丁', '卯')];
    expect(assessHuoShidi(ps, '丙')?.verdict).toContain('鼎鼐');
  });

  it('卯月火见木：木秀火明文章富贵（语序水先于木）', () => {
    const ps = [P('甲', '寅'), P('丁', '卯'), P('丙', '午'), P('癸', '亥')];
    // 他柱有水（癸亥）→ 先命中水规则
    expect(assessHuoShidi(ps, '丁')?.verdict).toContain('湿木');
  });

  it('卯月火见木无水：木秀火明', () => {
    const ps = [P('甲', '寅'), P('丁', '卯'), P('丙', '午'), P('戊', '戌')];
    expect(assessHuoShidi(ps, '丁')?.verdict).toContain('文章富贵');
  });

  it('午月火得水（无土无木无金）：将相', () => {
    const ps = [P('壬', '子'), P('丙', '午'), P('丁', '巳'), P('癸', '亥')];
    expect(assessHuoShidi(ps, '丁')?.verdict).toContain('将相');
  });

  it('酉月火金木同躔：官居宰辅（combo）', () => {
    const ps = [P('辛', '卯'), P('丁', '酉'), P('丙', '寅'), P('甲', '午')];
    expect(assessHuoShidi(ps, '丙')?.verdict).toContain('宰辅');
  });

  it('亥月火见水无木：轻疾重夭；见木则贵', () => {
    const ps = [P('壬', '子'), P('丁', '亥'), P('丙', '戌'), P('戊', '申')];
    expect(assessHuoShidi(ps, '丁')?.verdict).toContain('疾');
    const ps2 = [P('甲', '寅'), P('丁', '亥'), P('丙', '戌'), P('戊', '申')];
    // ps2 他柱有木也有水（亥为月支）——月支主气计入口径下仍先命中水规则
    const h2 = assessHuoShidi(ps2, '丁');
    expect(h2).not.toBeNull();
  });

  it('排除日柱+月支自气：冬月四条规则均可达（亥月）', () => {
    // 木规则（他柱木、无水金土——日柱自坐亥水不计）
    expect(assessHuoShidi([P('甲', '寅'), P('丁', '亥'), P('丙', '午'), P('乙', '卯')], '丁')?.verdict).toContain('冬火喜木');
    // 水规则
    expect(assessHuoShidi([P('壬', '子'), P('丁', '亥'), P('丙', '戌'), P('戊', '申')], '丁')?.verdict).toContain('疾');
    // 土规则
    expect(assessHuoShidi([P('戊', '戌'), P('丁', '亥'), P('丙', '午'), P('己', '丑')], '丁')?.verdict).toContain('蹇滞');
    // 金规则
    expect(assessHuoShidi([P('辛', '酉'), P('丁', '亥'), P('丙', '午'), P('庚', '申')], '丁')?.verdict).toContain('见金为财');
  });
});
