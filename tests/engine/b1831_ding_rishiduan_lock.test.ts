import { describe, it, expect } from 'vitest';
import { assessDingRishiduan } from '../../src/engine/bazi/bazi_liushi_rishiduan';

/** B1831 六丁日十二时断实装锁（语料：三命通会卷七 L3133~L3390） */

type P = { gan: string; zhi: string };
const mk = (d: P, h: P, m: P, y: P = { gan: '壬', zhi: '寅' }): P[] => [y, m, d, h];

describe('B1831 六丁日十二时断 assessDingRishiduan', () => {
  it('1.1 庚子时总纲：身衰鬼旺（丁亥日冬月 fallback）', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '亥' }, { gan: '庚', zhi: '子' }, { gan: '癸', zhi: '亥' }), '丁', '亥', '庚', '子', '亥');
    expect(r).not.toBeNull();
    expect(r!.dayZhi).toBe('*');
    expect(r!.verdict).toContain('身衰鬼旺');
  });

  it('1.2 庚子·丁丑 亥子年月贵（阴柔不怕水）', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '丑' }, { gan: '庚', zhi: '子' }, { gan: '癸', zhi: '亥' }), '丁', '丑', '庚', '子', '亥');
    expect(r!.verdict).toContain('亥子年月贵');
  });

  it('1.3 庚子·丁卯 忌癸巳月破祖凶', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '子' }, { gan: '癸', zhi: '巳' }), '丁', '卯', '庚', '子', '巳');
    expect(r!.verdict).toContain('癸巳月破祖凶');
  });

  it('1.4 辛丑时总纲：丑为财库（时上库财局）', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '丑' }, { gan: '庚', zhi: '午' }), '丁', '卯', '辛', '丑', '午');
    expect(r!.verdict).toContain('财库');
  });

  it('1.5 辛丑·丁酉 申酉戌财旺从之最吉', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '酉' }, { gan: '辛', zhi: '丑' }, { gan: '戊', zhi: '申' }), '丁', '酉', '辛', '丑', '申');
    expect(r!.verdict).toContain('申酉戌财旺从之最吉');
  });

  it('1.6 壬寅时总纲：丁壬化木（防金乡破格）', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '未' }, { gan: '壬', zhi: '寅' }, { gan: '癸', zhi: '未' }), '丁', '未', '壬', '寅', '未');
    expect(r!.verdict).toContain('化木');
  });

  it('1.7 壬寅·丁亥 子月大贵（日贵格官印俱全）', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '亥' }, { gan: '壬', zhi: '寅' }, { gan: '庚', zhi: '子' }), '丁', '亥', '壬', '寅', '子');
    expect(r!.verdict).toContain('子月大贵');
  });

  it('1.8 癸卯时总纲：身衰鬼旺化鬼为官', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '丑' }, { gan: '癸', zhi: '卯' }, { gan: '壬', zhi: '寅' }), '丁', '丑', '癸', '卯', '寅');
    expect(r!.verdict).toContain('鬼旺');
  });

  it('1.9 癸卯·丁未 冬生亥子煞重身柔大贵', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '未' }, { gan: '癸', zhi: '卯' }, { gan: '壬', zhi: '子' }), '丁', '未', '癸', '卯', '子');
    expect(r!.verdict).toContain('煞重身柔大贵');
  });

  it('1.10 甲辰时总纲：印绶官库', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '申' }), '丁', '卯', '甲', '辰', '申');
    expect(r!.verdict).toContain('印绶官库');
  });

  it('1.11 甲辰·丁卯 卯月金水运近侍权贵', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '癸', zhi: '卯' }), '丁', '卯', '甲', '辰', '卯');
    expect(r!.verdict).toContain('近侍权贵');
  });

  it('1.12 乙巳时总纲：伤官暗里防枭', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '亥' }, { gan: '乙', zhi: '巳' }, { gan: '戊', zhi: '未' }), '丁', '亥', '乙', '巳', '未');
    expect(r!.verdict).toContain('伤官暗里');
  });

  it('1.13 乙巳·丁巳 巳月倒冲亥壬为官', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '巳' }, { gan: '乙', zhi: '巳' }, { gan: '辛', zhi: '巳' }), '丁', '巳', '乙', '巳', '巳');
    expect(r!.verdict).toContain('倒冲');
  });

  it('1.14 丙午时总纲：日禄居时青云得路', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '丑' }, { gan: '丙', zhi: '午' }, { gan: '己', zhi: '巳' }), '丁', '丑', '丙', '午', '巳');
    expect(r!.verdict).toContain('建禄');
  });

  it('1.15 丙午·丁卯 卯字刑破白丁（条件条抢在总纲前）', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '卯' }, { gan: '丙', zhi: '午' }, { gan: '癸', zhi: '卯' }), '丁', '卯', '丙', '午', '卯');
    expect(r!.verdict).toContain('卯字刑破白丁');
  });

  it('1.16 丙午·丁未 年月忌壬癸字', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '未' }, { gan: '丙', zhi: '午' }, { gan: '壬', zhi: '子' }), '丁', '未', '丙', '午', '子');
    expect(r!.verdict).toContain('忌壬癸');
  });

  it('1.17 丁未时总纲：火托木局', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '酉' }, { gan: '丁', zhi: '未' }, { gan: '戊', zhi: '申' }), '丁', '酉', '丁', '未', '申');
    expect(r!.verdict).toContain('火托木局');
  });

  it('1.18 丁未·丁未 八专太旺', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '未' }, { gan: '丁', zhi: '未' }, { gan: '戊', zhi: '申' }), '丁', '未', '丁', '未', '申');
    expect(r!.verdict).toContain('八专太旺');
  });

  it('1.19 戊申时总纲：天元背禄', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '丑' }, { gan: '戊', zhi: '申' }, { gan: '壬', zhi: '寅' }), '丁', '丑', '戊', '申', '寅');
    expect(r!.verdict).toContain('天元背禄');
  });

  it('1.20 戊申·丁卯 春伤官用印', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '申' }, { gan: '甲', zhi: '寅' }), '丁', '卯', '戊', '申', '寅');
    expect(r!.verdict).toContain('伤官用印');
  });

  it('1.21 己酉时总纲：学堂遇贵', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '丑' }, { gan: '己', zhi: '酉' }, { gan: '庚', zhi: '子' }), '丁', '丑', '己', '酉', '子');
    expect(r!.verdict).toContain('学堂遇贵');
  });

  it('1.22 己酉·丁卯 忌乙卯冲破不贵', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '卯' }, { gan: '己', zhi: '酉' }, { gan: '乙', zhi: '巳' }), '丁', '卯', '己', '酉', '巳');
    expect(r!.verdict).toContain('冲破不贵');
  });

  it('1.23 庚戌时总纲：墓中逢败', () => {
    // 丁巳段有恒真兜底（身旺不行财官运平常）——总纲用丁酉段（月支辰不中其秋月条）
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '酉' }, { gan: '庚', zhi: '戌' }, { gan: '戊', zhi: '辰' }), '丁', '酉', '庚', '戌', '辰');
    expect(r!.dayZhi).toBe('*');
    expect(r!.verdict).toContain('墓中逢败');
  });

  it('1.24 庚戌·丁亥 寅卯亥火金运位至六卿', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '亥' }, { gan: '庚', zhi: '戌' }, { gan: '乙', zhi: '亥' }), '丁', '亥', '庚', '戌', '亥');
    expect(r!.verdict).toContain('六卿');
  });

  it('1.25 辛亥时总纲：财官双美印长生', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '丑' }, { gan: '辛', zhi: '亥' }, { gan: '戊', zhi: '戌' }), '丁', '丑', '辛', '亥', '戌');
    expect(r!.verdict).toContain('财官双美');
  });

  it('1.26 辛亥·丁亥 卯未三合印局大贵', () => {
    const r = assessDingRishiduan(mk({ gan: '丁', zhi: '亥' }, { gan: '辛', zhi: '亥' }, { gan: '癸', zhi: '卯' }), '丁', '亥', '辛', '亥', '卯');
    expect(r!.verdict).toContain('三合印局大贵');
  });

  it('1.27 非丁日主返回 null', () => {
    const r = assessDingRishiduan(mk({ gan: '丙', zhi: '子' }, { gan: '庚', zhi: '子' }, { gan: '癸', zhi: '亥' }), '丙', '子', '庚', '子', '亥');
    expect(r).toBeNull();
  });

  it('1.28 规则总量与 12 时段覆盖（221 条 + quote 语料子串非空）', async () => {
    const mod = await import('../../src/engine/bazi/bazi_liushi_rishiduan');
    const rules = (mod as any).DING_RI_SHIDUAN_RULES as readonly { hourGanZhi: string; quote: string; verdict: string }[];
    expect(rules.length).toBe(221);
    const hours = new Set(rules.map(r => r.hourGanZhi));
    expect(hours.size).toBe(12);
    for (const r of rules) {
      expect(r.quote.length).toBeGreaterThanOrEqual(2); // 短条（春印/夏平/秋富等）为语料两字词直引，>=2 字
    }
  });
});
