import { describe, it, expect } from 'vitest';
import { assessJiRishiduan } from '../../src/engine/bazi/bazi_liushi_rishiduan';

/** B1835 六己日十二时断实装锁（语料：三命通会卷九 L3652~L3917） */

type P = { gan: string; zhi: string };
const mk = (d: P, h: P, m: P, y: P = { gan: '癸', zhi: '巳' }): P[] => [y, m, d, h];

describe('B1835 六己日十二时断 assessJiRishiduan', () => {
  it('1.1 甲子时总纲：明官暗财', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '未' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }), '己', '未', '甲', '子', '午');
    expect(r).not.toBeNull();
    expect(r!.verdict).toContain('明官暗财');
  });

  it('1.2 甲子·己丑 午寅年月化贵夭折', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }), '己', '丑', '甲', '子', '午');
    expect(r!.verdict).toContain('化贵夭折');
  });

  it('1.3 甲子·己卯 辰戌丑未月先破祖后旺贵', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '辰' }), '己', '卯', '甲', '子', '辰');
    expect(r!.verdict).toContain('先破祖后旺');
  });

  it('1.4 乙丑时总纲：专财逢鬼', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '亥' }, { gan: '乙', zhi: '丑' }, { gan: '丙', zhi: '寅' }), '己', '亥', '乙', '丑', '寅');
    expect(r!.verdict).toContain('专财逢鬼');
  });

  it('1.5 乙丑·己丑 时上偏官武职（卯月金水运）', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '丑' }, { gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '卯' }), '己', '丑', '乙', '丑', '卯');
    expect(r!.verdict).toContain('时上偏官');
  });

  it('1.6 乙丑·己未 卯午年月金神入火乡西南运贵', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '未' }, { gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '卯' }), '己', '未', '乙', '丑', '卯');
    expect(r!.verdict).toContain('金神入火乡');
  });

  it('1.7 丙寅时总纲：官印生旺', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '卯' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '戌' }), '己', '卯', '丙', '寅', '戌');
    expect(r!.verdict).toContain('官印生旺');
  });

  it('1.8 丙寅·己巳 四生局全大贵或不善终', () => {
    const r = assessJiRishiduan(mk({ gan: '癸', zhi: '亥' }, { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '申' }), '己', '巳', '丙', '寅', '申');
    expect(r!.verdict).toContain('四生局全');
  });

  it('1.9 丁卯时总纲：暗鬼枭虚（见辛制伏者贵）', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '巳' }, { gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '未' }), '己', '巳', '丁', '卯', '未');
    expect(r!.verdict).toContain('暗鬼枭虚');
  });

  it('1.10 戊辰时总纲：财库专位', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '亥' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }), '己', '亥', '戊', '辰', '戌');
    expect(r!.verdict).toContain('财库专位');
  });

  it('1.11 戊辰·己未 丑月杂气财官吉', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '未' }, { gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '丑' }), '己', '未', '戊', '辰', '丑');
    expect(r!.verdict).toContain('杂气财官');
  });

  it('1.12 己巳时总纲：金火相合', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '酉' }, { gan: '己', zhi: '巳' }, { gan: '庚', zhi: '辰' }), '己', '酉', '己', '巳', '辰');
    expect(r!.verdict).toContain('金火相合');
  });

  it('1.13 己巳·己未 拱禄格（无午字填实）', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '未' }, { gan: '己', zhi: '巳' }, { gan: '丁', zhi: '卯' }), '己', '未', '己', '巳', '卯');
    expect(r!.verdict).toContain('拱禄格');
  });

  it('1.14 庚午时总纲：日禄归时（伏晶格）', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '丑' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '申' }), '己', '丑', '庚', '午', '申');
    expect(r!.verdict).toContain('秋暴'); // 丑日支四季条件条在段总纲前（语料真实结构）
  });

  it('1.15 庚午·己卯 卯月煞旺庚合权贵', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '卯' }, { gan: '庚', zhi: '午' }, { gan: '丁', zhi: '卯' }), '己', '卯', '庚', '午', '卯');
    expect(r!.verdict).toContain('庚合权贵');
  });

  it('1.16 辛未时总纲：食神助官', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' }, { gan: '乙', zhi: '巳' }), '己', '卯', '辛', '未', '巳');
    expect(r!.verdict).toContain('食神助官');
  });

  it('1.17 壬申时总纲：水旺土虚', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '卯' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '戌' }), '己', '卯', '壬', '申', '戌');
    expect(r!.verdict).toContain('水旺土虚');
  });

  it('1.18 壬申·己卯 寅申年月三二品贵', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '卯' }, { gan: '壬', zhi: '申' }, { gan: '丙', zhi: '寅' }), '己', '卯', '壬', '申', '寅');
    expect(r!.verdict).toContain('三二品贵');
  });

  it('1.19 癸酉时总纲：水土浑浊', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '未' }, { gan: '癸', zhi: '酉' }, { gan: '乙', zhi: '寅' }), '己', '未', '癸', '酉', '寅');
    expect(r!.verdict).toContain('水土浑浊');
  });

  it('1.20 癸酉·己卯 时日相逢卯酉主迁移刑伤', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '卯' }, { gan: '癸', zhi: '酉' }, { gan: '乙', zhi: '亥' }), '己', '卯', '癸', '酉', '亥');
    expect(r!.verdict).toContain('卯酉主迁移刑伤');
  });

  it('1.21 甲戌时总纲：妻从夫化', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '巳' }, { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '申' }), '己', '巳', '甲', '戌', '申');
    expect(r!.verdict).toContain('妻从夫化');
  });

  it('1.22 甲戌·己亥 亥卯未水木月行身旺运贵', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '亥' }, { gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }), '己', '亥', '甲', '戌', '亥');
    expect(r!.verdict).toContain('水木月行身旺运');
  });

  it('1.23 乙亥时总纲：官藏煞见', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '丑' }, { gan: '乙', zhi: '亥' }, { gan: '壬', zhi: '申' }), '己', '丑', '乙', '亥', '申');
    expect(r!.verdict).toContain('官藏煞见');
  });

  it('1.24 乙亥·己亥 戌月风宪', () => {
    const r = assessJiRishiduan(mk({ gan: '己', zhi: '亥' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '戌' }), '己', '亥', '乙', '亥', '戌');
    expect(r!.verdict).toContain('戌月风宪');
  });

  it('1.25 非己日主返回 null', () => {
    const r = assessJiRishiduan(mk({ gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }), '戊', '辰', '甲', '子', '午');
    expect(r).toBeNull();
  });

  it('1.26 规则总量与 12 时段覆盖（248 条 + quote 语料子串非空）', async () => {
    const mod = await import('../../src/engine/bazi/bazi_liushi_rishiduan');
    const rules = (mod as any).JI_RI_SHIDUAN_RULES as readonly { hourGanZhi: string; quote: string }[];
    expect(rules.length).toBe(248);
    const hours = new Set(rules.map(r => r.hourGanZhi));
    expect(hours.size).toBe(12);
    for (const r of rules) {
      expect(r.quote.length).toBeGreaterThanOrEqual(2);
    }
  });
});
