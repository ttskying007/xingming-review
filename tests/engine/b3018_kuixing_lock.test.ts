/**
 * B3018 锁：魁星 j076（《三命通会》论学堂词馆·魁星科名附）
 *
 * 语料锚（docs/gj/sanming_tonghui.html 剥标签行号）：
 * - L724「甲辰一旬十二位谓之魁星…凡人命甲辰至癸丑一旬俱在日时上无不及第两三位者必中
 *   前名」——甲辰旬十位（甲辰乙巳丙午丁未戊申己酉庚戌辛亥壬子癸丑），原文「十二位」与
 *   枚举矛盾从枚举（诚实注记）。
 * - L724「真魁星=甲辰丁未庚戌癸丑四位，逐方旺气加于辰戌丑未之上」——子集强化注记。
 * - L724「又云丁亥辛卯庚戌为魁星日时遇者多占解省殿魁」——变体式并取（超集）。
 * - L5885-5886 诗诀「魁星若也逢官位定是神童腹隐贵」+注「逢官贵学堂则应神童科」——
 *   组合语义注记。
 * - 岁首星（两见干合）/岁窠（命建之月）判据歧义——诚实登记不机判。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const mk = (o: Partial<ShenshaCalcInput>): ShenshaCalcInput =>
  ({ yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '庚', dayZhi: '子', hourGan: '壬', hourZhi: '子', gender: 'male', ...o } as ShenshaCalcInput);
const has = (r: { id: string }[], id: string) => r.map((x) => x.id).includes(id);
const sc = (r: { id: string; score: number }[], id: string) => r.find((x) => x.id === id)!.score;

describe('B3018 魁星 j076（L724 两说并取）', () => {
  it('日柱庚戌（旬内+真魁星位）→命中 +4', () => {
    const r = calcShensha(mk({ dayGan: '庚', dayZhi: '戌' }));
    expect(has(r, 'j076')).toBe(true);
    expect(sc(r, 'j076')).toBe(4);
  });
  it('时柱丁亥（变体式）→命中', () => {
    expect(has(calcShensha(mk({ hourGan: '丁', hourZhi: '亥' })), 'j076')).toBe(true);
  });
  it('日柱甲子且时柱庚午（均非旬位/变体）→不命中', () => {
    // 默认时柱壬子∈甲辰旬——须换非旬位时柱（B3017 教训：默认构造自命中）
    expect(has(calcShensha(mk({ dayGan: '甲', dayZhi: '子', hourGan: '庚', hourZhi: '午' })), 'j076')).toBe(false);
  });
  it('年柱癸丑（旬位但非日时）→不命中（日时口径）', () => {
    // 年柱癸丑∈旬，日柱庚子/时柱庚午均非旬位/变体——年柱命中不算
    const r = calcShensha(mk({ yearGan: '癸', yearZhi: '丑', dayGan: '庚', dayZhi: '子', hourGan: '庚', hourZhi: '午' }));
    expect(has(r, 'j076')).toBe(false);
  });
});

describe('B3019 魁星第三式（五虎遁四位）', () => {
  it('癸巳年日柱丁巳（遁起巳位）→命中', () => {
    // 癸年五虎遁甲寅起：寅甲寅/巳丁巳/申庚申/亥癸亥
    const r = calcShensha(mk({ yearGan: '癸', yearZhi: '巳', dayGan: '丁', dayZhi: '巳', hourGan: '庚', hourZhi: '午' }));
    expect(has(r, 'j076')).toBe(true);
  });
  it('丁卯年时柱乙巳（遁起巳位=乙巳）→命中', () => {
    // 丁年壬寅起：寅壬寅/卯癸卯/辰甲辰/巳乙巳/午丙午/未丁未/申戊申/酉己酉/戌庚戌/亥辛亥
    const r = calcShensha(mk({ yearGan: '丁', yearZhi: '卯', hourGan: '乙', hourZhi: '巳', dayGan: '庚', dayZhi: '子' }));
    expect(has(r, 'j076')).toBe(true);
  });
  it('癸巳年日柱乙巳（非遁起丁巳）→第三式不命中', () => {
    // 乙巳既非甲辰旬（乙巳∈旬！甲辰乙巳——旬内命中，换丙午？丙午也在旬！
    // 甲辰旬含乙巳丙午——须选旬外且非变体的干支：戊寅（旬外：甲辰乙巳丙午丁未戊申
    // 己酉庚戌辛亥壬子癸丑——戊寅不在）
    const r = calcShensha(mk({ yearGan: '癸', yearZhi: '巳', dayGan: '戊', dayZhi: '寅', hourGan: '庚', hourZhi: '午' }));
    expect(has(r, 'j076')).toBe(false);
  });
  it('甲子年（年支子非四生）日柱丁巳→不命中（第三式仅四生年支）', () => {
    // 丁巳∈变体？{丁亥,辛卯,庚戌}不含丁巳——丁巳∈甲辰旬？甲辰旬：甲辰乙巳丙午丁未…
    // 丁巳不在（巳位是乙巳）。甲子年遁起=丙寅/己巳？年支子无遁起面→仅 KUI 集，丁巳不在
    const r = calcShensha(mk({ yearGan: '甲', yearZhi: '子', dayGan: '丁', dayZhi: '巳', hourGan: '庚', hourZhi: '午' }));
    expect(has(r, 'j076')).toBe(false);
  });
});

describe('B3018 库快照与注记诚实登记', () => {
  it('库 375 条 / na 101 / alias 7 / 可算 268（B3023 ×3 后）', () => {
    expect(SHENSHA_LIB.length).toBe(376);
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101);
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7);
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268);
  });
  it('魁星条目注记链完整（两说+真魁星+诗诀+岁首星）', () => {
    const e = SHENSHA_LIB.find((x) => x.id === 'j076')!;
    expect(e.name).toBe('魁星');
    expect(e.score).toBe(4);
    expect(e.meaning).toContain('甲辰');
    expect(e.meaning).toContain('丁亥辛卯庚戌');
    expect(e.meaning).toContain('真魁星');
    expect(e.meaning).toContain('逢官位');
    expect(e.meaning).toContain('岁首星');
    expect(e.meaning).toContain('十二位');
  });
  it('日柱与时柱双柱独立命中（两三位者必中前名=柱级判定）', () => {
    // 同一构造只计条目一次（Map 去重）——断言存在且不重复
    const r = calcShensha(mk({ dayGan: '庚', dayZhi: '戌', hourGan: '丁', hourZhi: '亥' }));
    expect(r.filter((x) => x.id === 'j076').length).toBe(1);
  });
});
