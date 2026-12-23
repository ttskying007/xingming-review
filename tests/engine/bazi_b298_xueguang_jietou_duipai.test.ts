/**
 * B298 八字精纪凶杀四条对拍（血光煞/又血光杀/劫头杀/劫头鬼）
 *
 * 语料锚：docs/gj/txt/wuxing_jingji.txt
 *  - @124478【血光杀】子日戌时丑日卯时辰日午时未日酉时/以上是隔角杀…（并广信集）
 *    三源互证：sanming_tonghui.txt @96563「戌日子时丑日卯时辰日午时未日酉时…名血光煞」
 *              shenfeng_tongkao.txt @82558「以日时上起，日与时隔一字…如丑日卯时，辰日午时，未日酉时，戌日子时之类」
 *  - @124493【又血光杀】子人戌，戌人子，丑人卯，卯人丑，辰人午，午人辰，巳人未，未人巳，申人戌，戌人申，酉人亥，亥人酉
 *  - @125517【劫头杀】寅午戍人甲干己亥…（年组劫杀位+年干正财干，十组明文与正财表全合）
 *  - @125537【劫头鬼】寅午戍人甲干辛亥…（年组劫杀位+年干正官干，十组明文与正官表全合）
 *
 * 体例：血光煞三源互证计分（-4）；又血光杀/劫头杀/劫头鬼精纪单源 score 0（B236 先例）。
 * 环形判定：血光煞=时支-日支≡+2（锚日柱）；又血光杀=环形最小距≡2（日/时犯）；劫头=劫杀支+干。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const corpus = readFileSync('docs/gj/txt/wuxing_jingji.txt', 'utf-8').replace(/\r/g, '');
const TONGHUI = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\r/g, '');
const SHENFENG = readFileSync('docs/gj/txt/shenfeng_tongkao.txt', 'utf-8').replace(/\r/g, '');

const get = (id: string) => {
  const e = SHENSHA_LIB.find((x) => x.id === id);
  expect(e, `${id} 应存在`).toBeTruthy();
  return e!;
};

/** 四柱干支 → 计算输入 */
function mk(y: string, m: string, d: string, h: string): ShenshaResult[] {
  return calcShensha({
    yearGan: y[0], yearZhi: y[1],
    monthGan: m[0], monthZhi: m[1],
    dayGan: d[0], dayZhi: d[1],
    hourGan: h[0], hourZhi: h[1],
  });
}

/** result 中是否存在 id 且 trigger 含指定柱 */
function hit(rs: ShenshaResult[], id: string, pillar?: string): boolean {
  return rs.some((r) => r.id === id && (!pillar || r.trigger.includes(pillar)));
}

describe('B298 精纪凶杀四条对拍', () => {
  it('四条目均已登记且计分体例正确', () => {
    const xg = get('x120');
    expect(xg.name).toBe('血光煞');
    expect(xg.score).toBe(-4); // 三源互证计分
    expect(get('x121').name).toBe('又血光杀');
    expect(get('x121').score).toBe(0); // 单源
    expect(get('x122').name).toBe('劫头杀');
    expect(get('x122').score).toBe(0);
    expect(get('x123').name).toBe('劫头鬼');
    expect(get('x123').score).toBe(0);
  });

  it('语料直录校验：四条【】标题与起例明文均在精纪中', () => {
    expect(corpus).toContain('【血光杀】');
    expect(corpus).toContain('子日戌时丑日卯时辰日午时未日酉时');
    expect(corpus).toContain('【又血光杀】');
    expect(corpus).toContain('子人戌，戌人子，丑人卯，卯人丑，辰人午，午人辰');
    expect(corpus).toContain('【劫头杀】');
    expect(corpus).toContain('寅午戍人，甲干己亥，丙干辛亥，戊干癸亥，庚干乙亥，壬干丁亥');
    expect(corpus).toContain('巳酉丑人，乙干戊寅，丁干庚寅，己干壬寅，辛干甲寅，癸干丙寅');
    expect(corpus).toContain('【劫头鬼】');
    expect(corpus).toContain('寅午戍人，甲干辛亥，丙干癸亥，戊干乙亥，庚干丁亥，壬干己亥');
  });

  it('双源互证：血光煞四组日时在通会/神峰同表出现', () => {
    expect(TONGHUI).toContain('戌日子时丑日卯时辰日午时未日酉时');
    expect(SHENFENG).toContain('丑日卯时，辰日午时，未日酉时，戌日子时');
  });

  it('血光煞命中：丑日卯时（时-日≡+2）', () => {
    const r = mk('甲子', '丙子', '乙丑', '己卯');
    expect(hit(r, 'x120', '日柱')).toBe(true);
  });

  it('血光煞命中：戌日子时（环形 +2）', () => {
    const r = mk('甲子', '丙子', '甲戌', '丙子');
    expect(hit(r, 'x120', '日柱')).toBe(true);
  });

  it('血光煞不误报：子日午时（原文特除，gap=6）不犯；寅日辰时（gap=2 同构扩展组）命中', () => {
    const r1 = mk('甲子', '丙子', '甲子', '庚午');
    expect(hit(r1, 'x120')).toBe(false);
    const r2 = mk('甲子', '丙子', '丙寅', '壬辰');
    expect(hit(r2, 'x120', '日柱')).toBe(true);
  });

  it('又血光杀命中：子人日见戌（环形最小距 2）', () => {
    const r = mk('甲子', '丙子', '庚戌', '戊寅');
    expect(hit(r, 'x121', '日柱')).toBe(true);
  });

  it('又血光杀命中：戌人日/时见子（对称方向）', () => {
    const r = mk('甲戌', '丙子', '甲子', '丙子');
    expect(hit(r, 'x121', '日柱')).toBe(true);
    expect(hit(r, 'x121', '时柱')).toBe(true);
  });

  it('又血光杀不误报：相距一位（丑人见子）与相距六位（子人见午）不犯', () => {
    const r = mk('乙丑', '丙子', '甲子', '丙子');
    expect(hit(r, 'x121')).toBe(false);
    const r2 = mk('甲子', '丙子', '庚午', '戊辰');
    expect(hit(r2, 'x121', '日柱')).toBe(false);
  });

  it('劫头杀命中：寅午戌人（甲年）劫杀位亥上见己（正财干）', () => {
    const r = mk('甲寅', '丙子', '丁卯', '己亥');
    expect(hit(r, 'x122', '时柱')).toBe(true);
  });

  it('劫头杀命中：巳酉丑人（乙年）劫杀位寅上见戊（正财干）', () => {
    const r = mk('乙巳', '丙子', '丁卯', '戊寅');
    expect(hit(r, 'x122', '时柱')).toBe(true);
  });

  it('劫头杀不误报：劫杀位上非财干（甲年亥上见辛）不犯', () => {
    const r = mk('甲寅', '丙子', '丁卯', '辛亥');
    expect(hit(r, 'x122')).toBe(false);
  });

  it('劫头鬼命中：寅午戌人（甲年）劫杀位亥上见辛（正官干）', () => {
    const r = mk('甲寅', '丙子', '丁卯', '辛亥');
    expect(hit(r, 'x123', '时柱')).toBe(true);
  });

  it('劫头鬼命中：申子辰人（丙年）劫杀位巳上见癸（正官干）', () => {
    const r = mk('丙申', '庚辰', '丁卯', '癸巳');
    expect(hit(r, 'x123', '时柱')).toBe(true);
  });

  it('劫头鬼不误报：劫杀位上见财干（甲年亥上见己）判劫头杀不判劫头鬼', () => {
    const r = mk('甲寅', '丙子', '丁卯', '己亥');
    expect(hit(r, 'x123')).toBe(false);
  });

  it('劫头杀/鬼不误报：非劫杀支上见财官干不犯', () => {
    const r = mk('甲寅', '丙子', '丁卯', '己巳');
    expect(hit(r, 'x122')).toBe(false);
    expect(hit(r, 'x123')).toBe(false);
  });

  it('原文逐干明文抽查：庚年劫头杀=乙（申子辰组劫杀位巳，原文「庚干乙巳」）', () => {
    const r = mk('庚申', '甲申', '丁卯', '乙巳');
    expect(hit(r, 'x122', '时柱')).toBe(true);
  });
});
