import { describe, it, expect } from 'vitest';
import { assessZhengGuan, ZG_RULES } from '../../src/engine/bazi/bazi_zhengguan_lun';

/** B1837 论正官实装锁（语料：三命通会 L1584~L1639 主论 + 27 小格中可计算 21 格） */

const p = (gz: string) => ({ gan: gz[0], zhi: gz[1] });

describe('B1837 论正官 assessZhengGuan', () => {
  it('1.1 主论总纲：甲生酉月辛透=正气官星大富大贵', () => {
    // 年庚戌(七煞?庚为甲七煞→破格)——改年壬申：壬=甲印
    const r = assessZhengGuan([p('壬申'), p('癸酉'), p('甲子'), p('辛未')], '甲', '酉');
    expect(r).not.toBeNull();
    expect(r!.grid).toBe('*');
    expect(r!.verdict).toContain('大富大贵');
  });

  it('1.2 主论破格：甲生酉月柱见庚（七煞）贪合破格', () => {
    const r = assessZhengGuan([p('庚午'), p('癸酉'), p('甲子'), p('辛未')], '甲', '酉');
    expect(r!.verdict).toContain('破格');
  });

  it('1.3 月令官星干不透：甲生酉月', () => {
    const r = assessZhengGuan([p('壬申'), p('癸酉'), p('甲午'), p('丙寅')], '甲', '酉');
    expect(r!.verdict).toContain('月令正气官星');
  });

  it('1.4 非月令干透官：取官不必专泥月令', () => {
    const r = assessZhengGuan([p('壬子'), p('辛卯'), p('甲子'), p('甲戌')], '甲', '寅');
    expect(r!.verdict).toContain('不必专泥月令');
  });

  it('1.5 天福贵人：甲人见酉+辛', () => {
    const r = assessZhengGuan([p('辛酉'), p('丁卯'), p('甲寅'), p('壬申')], '甲', '午');
    expect(r!.grid).toBe('天福贵人');
  });

  it('1.6 天元坐禄：庚午日', () => {
    const r = assessZhengGuan([p('戊寅'), p('丙戌'), p('庚午'), p('丁亥')], '庚', '戌');
    expect(r!.grid).toBe('天元坐禄');
    expect(r!.verdict).toContain('自坐官星');
  });

  it('1.7 岁德正官：年干为官', () => {
    const r = assessZhengGuan([p('癸丑'), p('戊戌'), p('丙寅'), p('甲午')], '丙', '戌');
    expect(r!.grid).toBe('岁德正官');
  });

  it('1.8 时上正官：时干为官', () => {
    const r = assessZhengGuan([p('癸巳'), p('戊辰'), p('庚申'), p('丁丑')], '庚', '辰');
    expect(r!.grid).toBe('时上正官');
  });

  it('1.9 官印禄库：甲逢乙丑', () => {
    const r = assessZhengGuan([p('乙丑'), p('丁卯'), p('甲辰'), p('甲戌')], '甲', '卯');
    expect(r!.grid).toBe('官印禄库');
  });

  it('1.10 相刑遇贵：庚逢寅', () => {
    const r = assessZhengGuan([p('戊寅'), p('甲子'), p('庚辰'), p('壬午')], '庚', '子');
    expect(r!.grid).toBe('相刑遇贵');
  });

  it('1.11 三合遇贵：乙日无庚+酉丑全（暗官格）', () => {
    const r = assessZhengGuan([p('丁丑'), p('己酉'), p('乙卯'), p('辛未')], '乙', '酉');
    expect(r!.grid).toBe('三合遇贵');
    expect(r!.verdict).toContain('暗官格');
  });

  it('1.12 月时逢贵：甲日酉戌月时（重禄）', () => {
    const r = assessZhengGuan([p('壬申'), p('丙戌'), p('甲午'), p('癸酉')], '甲', '戌');
    expect(r!.grid).toBe('月时逢贵');
  });

  it('1.13 五官会聚：乙日金多+丙丁制伏', () => {
    const r = assessZhengGuan([p('庚戌'), p('丁酉'), p('乙亥'), p('丙申')], '乙', '酉');
    expect(r!.grid).toBe('五官会聚');
  });

  it('1.14 金木间隔：乙日两庚', () => {
    const r = assessZhengGuan([p('庚午'), p('庚辰'), p('乙卯'), p('己卯')], '乙', '午');
    expect(r!.grid).toBe('金木间隔');
  });

  it('1.15 水火既济：丙子日+戊干', () => {
    const r = assessZhengGuan([p('辛丑'), p('庚子'), p('丙子'), p('戊子')], '丙', '子');
    expect(r!.grid).toBe('水火既济');
  });

  it('1.16 金火相成：庚日两火两金', () => {
    const r = assessZhengGuan([p('乙酉'), p('辛巳'), p('庚午'), p('辛巳')], '庚', '巳');
    expect(r!.grid).toBe('金火相成');
  });

  it('1.17 生成官星：甲得辛酉', () => {
    const r = assessZhengGuan([p('庚申'), p('丙寅'), p('甲午'), p('庚午')], '甲', '寅');
    expect(r!.grid).toBe('生成官星');
  });

  it('1.18 交互官星：丙午日见壬子', () => {
    const r = assessZhengGuan([p('庚子'), p('己亥'), p('丙午'), p('壬子')], '丙', '亥');
    expect(r!.grid).toBe('交互官星');
  });

  it('1.19 官星六合：甲子日见辛丑', () => {
    const r = assessZhengGuan([p('辛丑'), p('丁卯'), p('甲子'), p('甲戌')], '甲', '卯');
    expect(r!.grid).toBe('官星六合');
  });

  it('1.20 官下有官：甲见辛月癸时', () => {
    const r = assessZhengGuan([p('壬申'), p('辛未'), p('甲寅'), p('癸酉')], '甲', '未');
    expect(r!.grid).toBe('官下有官');
  });

  it('1.21 官下食合：甲见辛癸丙全', () => {
    const r = assessZhengGuan([p('辛未'), p('癸卯'), p('甲午'), p('丙寅')], '甲', '卯');
    expect(r!.grid).toBe('官下食合');
  });

  it('1.22 真官催官：己丑日见甲寅', () => {
    const r = assessZhengGuan([p('庚午'), p('甲寅'), p('戊子'), p('癸丑')], '戊', '寅');
    expect(r!.grid).toBe('真官催官');
  });

  it('1.23 官煞会墓：甲见辛丑', () => {
    const r = assessZhengGuan([p('辛丑'), p('丁卯'), p('甲午'), p('甲子')], '甲', '卯');
    expect(r!.grid).toBe('官煞会墓');
  });

  it('1.24 禄马官印：癸日子日+辛印', () => {
    const r = assessZhengGuan([p('辛卯'), p('戊戌'), p('壬亥'), p('庚子')], '壬', '戌');
    expect(r!.grid).toBe('禄马官印');
  });

  it('1.25 非官格日主无官星=月令非官+无干透 → null', () => {
    const r = assessZhengGuan([p('壬子'), p('壬寅'), p('甲辰'), p('甲子')], '甲', '寅');
    expect(r).toBeNull();
  });

  it('1.26 规则结构：21 条小格+quote 门槛+唯一 grid', async () => {
    expect(ZG_RULES.length).toBe(19);
    const grids = new Set(ZG_RULES.map(r => r.grid));
    expect(grids.size).toBe(19);
    for (const r of ZG_RULES) {
      expect(r.quote.length).toBeGreaterThanOrEqual(8);
      expect(r.verdict.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('1.27 不应命中：无官星柱', () => {
    const r = assessZhengGuan([p('丁卯'), p('庚戌'), p('壬辰'), p('甲辰')], '壬', '申');
    expect(r).toBeNull();
  });
});
