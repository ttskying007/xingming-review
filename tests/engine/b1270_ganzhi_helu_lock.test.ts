/**
 * B1270：干支合禄格实装锁（五行精纪引《八字金书》语证）
 *
 * 语证（docs/gj/txt/wuxing_jingji.txt @79604）：
 * 「【干支合禄格】如甲禄在寅，见甲寅，己亥，乙禄在卯见乙卯庚戌，
 *   丙戊禄在巳，见辛巳丙申，丁己禄在午，见壬午丁未，余仿次，
 *   凡值此主官职崇重，台辅之命。（八字金书）」
 * 外推互证：@81513 阎东叟书禄气亲帝坐段「壬人得丁亥，癸人得戊子」。
 *
 * 规则：日干 D 本禄位 L；年/月/时柱见 ① D+L 干支同体 ② 天干五合 D +
 * 地支六合 L（或支即 L 本禄位）之对。破格：原文未载，不设（诚实化）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPatternDefinitions } from '../../src/engine/bazi/bazi_patterns.ts';
import type { BaziChart } from '../../src/engine/types.ts';

function mk(ganzhi: [string, string, string, string]): BaziChart {
  const [y, m, d, h] = ganzhi;
  return {
    year: { ganzhi: y, gan: y[0], zhi: y[1] },
    month: { ganzhi: m, gan: m[0], zhi: m[1] },
    day: { ganzhi: d, gan: d[0], zhi: d[1] },
    hour: { ganzhi: h, gan: h[0], zhi: h[1] },
  } as unknown as BaziChart;
}

const pat = getAllPatternDefinitions().find((p) => p.name === '干支合禄格')!;
const cond = pat.conditions[0].check as (chart: BaziChart, s?: unknown) => boolean;

describe('B1270 干支合禄格（八字金书语证锁）', () => {
  it('语证锚点：语料存在干支合禄格原文', async () => {
    const { readFileSync } = await import('node:fs');
    const t = readFileSync('docs/gj/txt/wuxing_jingji.txt', 'utf-8');
    expect(t.includes('干支合禄格')).toBe(true);
    expect(t.includes('甲禄在寅，见甲寅')).toBe(true);
  });

  it('原文明列四组全部入格（甲/乙/丙/丁日主）', () => {
    expect(cond(mk(['己亥', '丙子', '甲寅', '丙子']))).toBe(true);  // 甲日他柱甲寅同体
    expect(cond(mk(['己亥', '丙子', '甲子', '己亥']))).toBe(true);  // 甲日见己亥
    expect(cond(mk(['庚戌', '丙子', '乙卯', '丙子']))).toBe(true);  // 乙日同体
    expect(cond(mk(['庚戌', '丙子', '乙丑', '庚戌']))).toBe(true);  // 乙日见庚戌
    expect(cond(mk(['辛巳', '癸巳', '丙午', '丙子']))).toBe(true);  // 丙日见辛巳
    expect(cond(mk(['丙申', '癸巳', '丙午', '丙申']))).toBe(true);  // 丙日见丙申
    expect(cond(mk(['壬午', '甲午', '丁卯', '丙午']))).toBe(true);  // 丁日见壬午
    expect(cond(mk(['丁未', '甲午', '丁卯', '丁未']))).toBe(true);  // 丁日见丁未
  });

  it('外推组（余仿次 + 阎东叟书互证）：庚辛壬癸日主', () => {
    expect(cond(mk(['乙巳', '甲申', '庚午', '丙子']))).toBe(true);  // 庚日见乙巳
    expect(cond(mk(['庚申', '甲申', '庚午', '丙子']))).toBe(true);  // 庚日同体庚申
    expect(cond(mk(['丙辰', '丁酉', '辛丑', '戊子']))).toBe(true);  // 辛日见丙辰
    expect(cond(mk(['丁巳', '辛亥', '壬寅', '庚子']))).toBe(true);  // 壬日见丁巳
    expect(cond(mk(['丁亥', '辛亥', '壬寅', '庚子']))).toBe(true);  // 壬日见丁亥（@81513）
    expect(cond(mk(['戊子', '壬子', '癸丑', '甲子']))).toBe(true);  // 癸日见戊子（@81513）
    expect(cond(mk(['癸子', '壬子', '癸丑', '甲子']))).toBe(true);  // 癸日同体
  });

  it('反例：非合禄柱不入格（近形防误触）', () => {
    expect(cond(mk(['己卯', '丙子', '甲寅', '丙子']))).toBe(false); // 己卯：干合但支非寅非亥合
    expect(cond(mk(['己丑', '丙子', '甲寅', '丙子']))).toBe(false); // 己丑：支合寅？丑不合寅
    expect(cond(mk(['庚子', '丙子', '乙卯', '丙子']))).toBe(false); // 庚子：干合但子非戌
    expect(cond(mk(['辛卯', '癸巳', '丙午', '丙子']))).toBe(false); // 辛卯：干合但支非巳非申
    expect(cond(mk(['己卯', '丙子', '甲寅', '丙子']))).toBe(false);
  });

  it('日柱同体不算（日柱自坐另属禄气相亲格，免混格）+ 无条件假阳性为零', () => {
    // 甲寅日柱（日干甲）他柱无合禄柱 → 不入格
    expect(cond(mk(['丙子', '庚子', '甲寅', '丙子']))).toBe(false);
    // 戊日原文并列（辛巳/丙申）同样入格
    expect(cond(mk(['辛巳', '癸亥', '戊午', '壬子']))).toBe(true);
    expect(cond(mk(['壬午', '甲寅', '己卯', '庚午']))).toBe(true); // 己日见壬午
  });

  it('登记：破格条件原文未载，不设（诚实化红线）', () => {
    expect(pat.breakConditions).toHaveLength(0);
    expect(pat.source).toContain('八字金书');
  });
});
