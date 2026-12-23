/**
 * B2899：《子平真诠》论正官取运段（L232-236）双模式实装锁
 *
 * ① 型喜忌 T1-T5（assessZhenquanGuanQuyun，原局静态行运指引）
 * ② 运层守卫 W1-W4（assessZhenquanGuanQuyunDayun，逐大运判定）
 * ③ 语证行号锚（L232-236 引文逐条核）
 * ④ 接线锚（bazi_comprehensive_report.ts huaqiNotes 链）
 * ⑤ 诚实登记（薛相公寅巳申三刑不判原局刑冲；T5 频次近似简化；官藏身旺财轻判不出）
 *
 * 锚盘构造证据：npx tsx tests/engine/_probe_b2899.ts（十神直构+实跑 40 行为证据）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanGuanQuyun, assessZhenquanGuanQuyunDayun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const P = (s: string) => ({ gan: s[0], zhi: s[1] });

describe('B2899 子平真诠官格取运（L232-236）', () => {
  it('T1 正官带煞三分支', () => {
    const t1 = assessZhenquanGuanQuyun(['辛巳', '庚申', '乙丑', '壬午'].map(P));
    expect(t1[0]?.verse).toBe('带煞伤食不碍');
    const jieHe = assessZhenquanGuanQuyun(['乙丑', '庚戌', '甲申', '丙寅'].map(P));
    expect(jieHe[0]?.verse).toBe('带煞用劫合煞');
    const shangHe = assessZhenquanGuanQuyun(['丙寅', '辛巳', '乙未', '丁亥'].map(P));
    expect(shangHe[0]?.verse).toBe('带煞用伤合煞');
    const remote = assessZhenquanGuanQuyun(['丁亥', '辛巳', '乙未', '丙寅'].map(P));
    expect(remote[0]?.verse).toBe('带煞伤食不碍');
  });

  it('T2 伤食用印制/印叠', () => {
    const t2 = assessZhenquanGuanQuyun(['癸亥', '辛酉', '甲申', '丁卯'].map(P));
    expect(t2[0]?.verse).toBe('伤食用印制');
    const die = assessZhenquanGuanQuyun(['癸亥', '辛酉', '甲申', '癸酉'].map(P));
    expect(die[0]?.verse).toBe('伤食用印印叠');
  });

  it('T3 佩印喜财乡/官重身轻', () => {
    const t3 = assessZhenquanGuanQuyun(['癸未', '辛酉', '甲寅', '甲子'].map(P));
    expect(t3[0]?.verse).toBe('佩印喜财乡');
    const gz = assessZhenquanGuanQuyun(['癸丑', '辛酉', '甲子', '辛未'].map(P));
    expect(gz[0]?.verse).toBe('佩印官重身轻');
  });

  it('T4 用财喜印身旺', () => {
    const t4 = assessZhenquanGuanQuyun(['乙亥', '甲申', '乙卯', '戊寅'].map(P));
    expect(t4[0]?.verse).toBe('用财喜印身旺');
    expect(t4[0]?.quote).toBe('正官用财，运喜印绶身旺之地，切忌食伤');
  });

  it('T5 财印双分支（薛相公/金状元 B2897 古例盘复用）', () => {
    const xm = assessZhenquanGuanQuyun(['甲申', '壬申', '乙巳', '戊寅'].map(P));
    expect(xm[0]?.verse).toBe('用财印助身');
    const jz = assessZhenquanGuanQuyun(['乙卯', '丁亥', '丁未', '庚戌'].map(P));
    expect(jz[0]?.verse).toBe('用财印助身');
  });

  it('非官格不出注', () => {
    expect(assessZhenquanGuanQuyun(['庚午', '戊子', '壬午', '庚子'].map(P))).toHaveLength(0);
  });

  // ── ② 运层守卫 ──
  const BASE = ['癸未', '辛酉', '甲寅', '甲子'];

  it('W1-W4 运层守卫四判', () => {
    expect(assessZhenquanGuanQuyunDayun(BASE.map(P), '丙寅')[0]?.verse).toBe('运逢合官');
    expect(assessZhenquanGuanQuyunDayun(BASE.map(P), '庚午').map((w) => w.verse)).toContain('运逢杂煞');
    expect(assessZhenquanGuanQuyunDayun(BASE.map(P), '辛巳').map((w) => w.verse)).toContain('运逢重官');
    expect(assessZhenquanGuanQuyunDayun(BASE.map(P), '己卯').map((w) => w.verse)).toContain('运支冲提');
  });

  it('W4 三刑：局2+运1凑齐（丑戌未/子卯二支）+负例', () => {
    const xing = assessZhenquanGuanQuyunDayun(['癸丑', '辛丑', '甲子', '甲戌'].map(P), '己卯');
    expect(xing.map((w) => w.verse)).toContain('运支刑局');
    // 负例：丑月官格盘局丑寅戌+运卯 → 无冲无刑基 → 0 支层注
    const neg = assessZhenquanGuanQuyunDayun(['癸丑', '辛丑', '甲寅', '甲戌'].map(P), '己卯');
    expect(neg.filter((w) => w.verse === '运支冲提' || w.verse === '运支刑局')).toHaveLength(0);
  });

  it('运层负例：甲运无守卫不出注', () => {
    expect(assessZhenquanGuanQuyunDayun(BASE.map(P), '甲戌')).toHaveLength(0);
  });

  // ── ③ 语证行号锚 ──
  it('语证 L232-236：11 条引文逐条命中', () => {
    const corpus = readFileSync(resolve(__dirname, '../../docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');
    const blob = corpus.slice(231, 236).join('\n');
    const quotes = [
      '正官而用财印，身稍轻则取助身，官稍轻则助官',
      '正官用财，运喜印绶身旺之地，切忌食伤',
      '若身旺而财轻官弱，即仍取财官运可也',
      '正官佩印，运喜财乡，伤食反吉',
      '若官重身轻而佩印，则身旺为宜，不必财运也',
      '正官带伤食而用印制，运喜官旺印旺之乡，财运切忌',
      '若印绶叠出，财运亦无害矣',
      '正官而带煞，伤食反为不碍',
      '其命中用劫合煞，则财运可行，伤食可行，身旺，印绶亦可行，只不过复露七煞',
      '若命用伤官合煞，则伤食与财俱可行，而不宜逢印矣',
      '若官露而不可逢合，不可杂煞，不可重官。与地支刑冲，不问所就何局，皆不利也',
    ];
    for (const q of quotes) expect(blob).toContain(q);
  });

  // ── ④ 接线锚 ──
  it('接线：bazi_comprehensive_report.ts B2899 块源锚', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessZhenquanGuanQuyun');
    expect(src).toContain('官格取运·');
  });

  // ── ⑤ 诚实登记锁 ──
  it('诚实登记：薛相公寅巳申三刑原局不判刑冲（W 层主语是行运）', () => {
    // 薛相公 甲申壬申乙巳戊寅：地支寅巳申三刑齐会原局，但古例大贵 → W4 刑冲判据限运层
    const xm = assessZhenquanGuanQuyun(['甲申', '壬申', '乙巳', '戊寅'].map(P));
    expect(xm.map((n) => n.verse)).not.toContain('提纲刑冲');
  });
});
