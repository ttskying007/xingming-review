/**
 * B3013 横关煞（x146）+ 寡鹄煞别名（m027）补建锁测试
 *
 * 语料锚：
 * - 横关煞（双源互证→计分 -2）：《三命通会》L718「丧吊煞　一名横关煞 取命前二辰为丧门
 *   命后二辰为吊客 其或太岁防煞并临大小运限必主祸…若月有羊刃来佐防煞临时则横关也 古歌云
 *   横关恶煞少人知 月禄防神又及时 纵有吉星重疉至 不遭刑戮也倾危」+《五行精纪》L3138-3139
 *   「【横关杀】横关一杀少人知，月禄凶神又及时，纵有吉神重叠至，不遭刑戮也倾危。命前二辰，
 *   命俊二辰（命后二辰形讹），月禄羊刃来佐，凶杀临时是也。如丙午年，乙未月，戊申日，丙辰时
 *   …羊刃在时（按：丙刃在午，年支自坐），月劫杀在申日」。
 *   判定口径（诚实化）：日支或时支临丧门位（年支+2）或吊客位（年支-2），且羊刃来佐——
 *   两路径任一：①月支=日干羊刃（通会「月有羊刃来佐」主口径）②年干羊刃自坐年支（精纪
 *   判例面：丙午年丙刃在午+日支申=丧门位+时支辰=吊客位全合）。
 *   「太岁防煞并临大小运限」属行运叠加（报告层），本库四柱静态面不判定；
 *   丧门（x003）/吊客（x011）/羊刃（x020）各自已有独立扣分，本条为齐临加重形态另计。
 * - 寡鹄煞（m027，alias:孤鸾煞 别名检索条，不物化不计分）：《三命通会》L2176「寒衾少怨
 *   命值孤鸾 独枕早孀 日临寡鹄…寡鹄即孤鸾」+L729「孤鸾寡鹄煞…乙巳丁巳辛亥戊申甲寅
 *   丙午戊午壬子等日 男尅妻女尅夫」——m004 孤鸾煞主条已实装，寡鹄为别名登记。
 * - 聋哑（已实装防回归）：通会 L42-51 六十甲子纳音表注（丙寅火/壬申金/癸酉金/丙子水等
 *   「聋哑」注）——bazi_nayin_annotations.ts 纳音注解表逐柱收录。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';
import { NAYIN_ANNOTATIONS } from '../../src/engine/bazi/bazi_nayin_annotations';

function mk(y: [string, string], m: [string, string], d: [string, string], h: [string, string], gender?: 'male' | 'female'): ShenshaCalcInput {
  return {
    yearGan: y[0], yearZhi: y[1], monthGan: m[0], monthZhi: m[1],
    dayGan: d[0], dayZhi: d[1], hourGan: h[0], hourZhi: h[1],
    ...(gender ? { gender } : {}),
  } as ShenshaCalcInput;
}

const hit = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id);

describe('B3013 横关煞（x146）', () => {
  it('精纪判例路径：丙午年乙未月戊申日丙辰时（年干丙刃自坐午+日支申丧门位+时支辰吊客位）命中', () => {
    const r = calcShensha(mk(['丙', '午'], ['乙', '未'], ['戊', '申'], ['丙', '辰']));
    expect(hit(r, 'x146'), '横关煞应命中（判例原例）').toBe(true);
    // 同时丧门/吊客各自独立命中（加重形态不替代主条）
    expect(hit(r, 'x003'), '丧门独立命中（日支申=午+2）').toBe(true);
    expect(hit(r, 'x011'), '吊客独立命中（时支辰=午-2）').toBe(true);
  });

  it('通会主路径：月支=日干羊刃（甲刃卯）+日支临丧门位命中', () => {
    // 年支子：丧门位=寅（子+2）、吊客位=戌（子-2）
    // 月支卯=甲日干羊刃；日支寅=丧门位
    const r = calcShensha(mk(['壬', '子'], ['丁', '卯'], ['甲', '寅'], ['庚', '午']));
    expect(hit(r, 'x146'), '横关煞应命中（月刃+丧门临时）').toBe(true);
  });

  it('无羊刃佐不成立：月支非日干羊刃且年干刃不自坐', () => {
    // 年支子丧门位寅=日支寅，但月支巳非甲刃、年干壬刃子≠子（壬刃在子！年支子=壬刃自坐……
    // 改年干避自坐：庚年刃在酉）
    const r = calcShensha(mk(['庚', '子'], ['丁', '巳'], ['甲', '寅'], ['庚', '午']));
    expect(hit(r, 'x146'), '无羊刃佐不应命中').toBe(false);
  });

  it('丧吊位不临时不成立：月刃在但日时支非 ±2 位', () => {
    // 甲日干刃卯=月支卯；日支巳时支丑（子+2=寅/子-2=戌 之外）
    const r = calcShensha(mk(['庚', '子'], ['丁', '卯'], ['甲', '巳'], ['辛', '未']));
    expect(hit(r, 'x146'), '丧吊位不临时不应命中').toBe(false);
  });

  it('计分：横关煞 -2（加重形态另计，双源互证计分律）', () => {
    const r = calcShensha(mk(['丙', '午'], ['乙', '未'], ['戊', '申'], ['丙', '辰']));
    const h = r.find((x) => x.id === 'x146');
    expect(h).toBeDefined();
    expect(h!.score).toBe(-2);
  });

  it('lib 登记：x146 method=custom:hengguan base 四柱面', () => {
    const def = SHENSHA_LIB.find((e) => e.id === 'x146');
    expect(def).toBeDefined();
    expect(def!.method).toBe('custom:hengguan');
    expect(def!.name).toBe('横关煞');
    expect(def!.meaning).toContain('横关一杀少人知');
  });
});

describe('B3013 寡鹄煞别名（m027）', () => {
  it('lib 登记：m027 method=alias:孤鸾煞（别名检索条）', () => {
    const def = SHENSHA_LIB.find((e) => e.id === 'm027');
    expect(def).toBeDefined();
    expect(def!.method).toBe('alias:孤鸾煞');
    expect(def!.name).toBe('寡鹄煞');
    expect(def!.meaning).toContain('寡鹄即孤鸾');
  });

  it('孤鸾日命中 m004 而 m027 不物化（alias 行为锁，b957 先例）', () => {
    const r = calcShensha(mk(['庚', '子'], ['丁', '巳'], ['乙', '巳'], ['庚', '辰']));
    expect(hit(r, 'm004'), '孤鸾煞主条命中（乙巳日）').toBe(true);
    expect(hit(r, 'm027'), '寡鹄别名不应物化').toBe(false);
  });
});

describe('B3013 聋哑已实装防回归（纳音注解表）', () => {
  it('通会纳音表注聋哑逐柱收录（丙寅/壬申/癸酉/丙子）', () => {
    for (const jz of ['丙寅', '壬申', '癸酉', '丙子']) {
      const a = (NAYIN_ANNOTATIONS as Record<string, { notes: string[] }>)[jz];
      expect(a, `${jz} 注解应存在`).toBeDefined();
      expect(a.notes, `${jz} 应含聋哑注`).toContain('聋哑');
    }
  });
});

describe('B3013 库快照同步', () => {
  it('快照：total 375 / na 101 / alias 7 / 可算 268（B3023 ×3 后）', () => {
    expect(SHENSHA_LIB.length).toBe(376);
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101);
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7);
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268);
  });

  it('calc 头注同步 268', () => {
    const s = readFileSync('src/engine/bazi/shensha_calc.ts', 'utf-8');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
