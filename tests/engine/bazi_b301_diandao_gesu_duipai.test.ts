/**
 * B301 八字精纪凶杀二条对拍（颠倒杀/隔宿杀）
 *
 * 语料锚：docs/gj/txt/wuxing_jingji.txt
 *  - @30895【颠倒杀】寅丑巳辰申未亥戌/以上日时上犯者，君子主玷责，庶人徒刑，又名惆怅杀，
 *    主咨嗟不足，虽富贵亦然。（广信集）
 *    双源：sanming_tonghui.txt @96609「或以寅日丑时巳日辰时申日未时亥日戌时名惆怅煞
 *    主咨嗟不足虽富贵亦然君子玷责庶人刑徒」（血光煞 x120 同段后文）
 *  - @141256「隔宿者，子人见亥，亥人见子，戍人兑丑，丑人见戍，各两位依次数之…日时遇着
 *    定主孤独，少失六亲，不然主异姓等事，年时犯，若不过房，必尅父母。（沉芝源髓）」
 *    双源：sanming_tonghui.txt @96686「沈芝又以子人见亥亥人见子丑人见戌戌人见丑寅人见酉
 *    酉人见寅卯人见申申人见卯辰人见未未人见辰巳人见午午人见巳各两位依次数之…」
 *
 * 体例：双源计分（颠倒杀 -3 / 隔宿杀 -2）；精纪「戍人兑丑」形讹照录（B265 律）；
 * 颠倒杀明文仅四组无「之类」推广语→不扩展全 12 组（红线 2）；隔宿杀反射映射 i↔11-i。
 * 同位甄别：离鄕杀（三合中位=将星 j014 同位）、一杀相合（=劫头杀 x122 同位异名）仅台账注记不入。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const corpus = readFileSync('docs/gj/txt/wuxing_jingji.txt', 'utf-8').replace(/\r/g, '');
const TONGHUI = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\r/g, '');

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

describe('B301 精纪凶杀二条对拍（颠倒杀/隔宿杀）', () => {
  it('两条目均已登记且计分体例正确', () => {
    const dd = get('x124');
    expect(dd.name).toBe('颠倒杀');
    expect(dd.score).toBe(-3); // 双源计分
    expect(dd.method).toBe('custom:diandaosha');
    const gs = get('x125');
    expect(gs.name).toBe('隔宿杀');
    expect(gs.score).toBe(-2); // 双源计分
    expect(gs.method).toBe('custom:gesusha');
  });

  it('语料直录校验：颠倒杀【】标题与四组起例明文在精纪/通会双源均现', () => {
    // 精纪 @30895（广信集）
    expect(corpus).toContain('【颠倒杀】');
    expect(corpus).toContain('寅丑巳辰申未亥戌');
    expect(corpus).toContain('以上日时上犯者，君子主玷责，庶人徒刑，又名惆怅杀，主咨嗟不足，虽富贵亦然。（广信集）');
    // 通会 @96609
    expect(TONGHUI).toContain('或以寅日丑时巳日辰时申日未时亥日戌时名惆怅煞');
    expect(TONGHUI).toContain('君子玷责庶人刑徒');
  });

  it('语料直录校验：隔宿杀沉芝源髓句在精纪/通会双源均现', () => {
    // 精纪 @141256（前一个【】头为【破分杀】@140204，隔宿无独立【】头）
    expect(corpus).toContain('隔宿者，子人见亥，亥人见子，戍人兑丑，丑人见戍，各两位依次数之');
    expect(corpus).toContain('日时遇着定主孤独，少失六亲，不然主异姓等事，年时犯，若不过房，必尅父母。（沉芝源髓）');
    // 通会 @96686（沈芝，全十二对明文）
    expect(TONGHUI).toContain('沈芝又以子人见亥亥人见子丑人见戌戌人见丑寅人见酉酉人见寅卯人见申申人见卯辰人见未未人见辰巳人见午午人见巳');
  });

  it('颠倒杀命中：寅日丑时（四组之一，锚日柱）', () => {
    const r = mk('甲子', '丙子', '丙寅', '己丑');
    expect(hit(r, 'x124', '日柱')).toBe(true);
  });

  it('颠倒杀命中：亥日戌时（环形日-时≡+1，四孟日全测）', () => {
    for (const [d, h] of [['寅', '丑'], ['巳', '辰'], ['申', '未'], ['亥', '戌']] as const) {
      const r = mk('甲子', '丙子', `甲${d}`, `乙${h}`);
      expect(hit(r, 'x124', '日柱'), `${d}日${h}时应命中`).toBe(true);
    }
  });

  it('颠倒杀反例：日支非四孟不犯（辰日卯时/子日亥时等 gap≡1 但不在明文组）', () => {
    // 辰日卯时：gap≡+1 但辰∉{寅巳申亥}——明文仅四组，无「之类」不扩展
    const r1 = mk('甲子', '丙子', '甲辰', '丁卯');
    expect(hit(r1, 'x124')).toBe(false);
    // 子日亥时：同理
    const r2 = mk('甲子', '丙子', '甲子', '乙亥');
    expect(hit(r2, 'x124')).toBe(false);
    // 丑日子时：同理
    const r3 = mk('甲子', '丙子', '乙丑', '丙子');
    expect(hit(r3, 'x124')).toBe(false);
    // 四孟日但时支不合：寅日寅时 gap=0
    const r4 = mk('甲子', '丙子', '丙寅', '丙寅');
    expect(hit(r4, 'x124')).toBe(false);
  });

  it('隔宿杀命中：子年见亥/亥年见子（反射 i↔11-i，日/时柱）', () => {
    // 子年，日支亥
    const r1 = mk('甲子', '丙子', '乙亥', '丙寅');
    expect(hit(r1, 'x125', '日柱')).toBe(true);
    // 亥年，时支子
    const r2 = mk('癸亥', '甲子', '甲戌', '丙子');
    expect(hit(r2, 'x125', '时柱')).toBe(true);
  });

  it('隔宿杀命中：通会全十二对逐一验证（反射映射）', () => {
    const pairs = ['子亥', '亥子', '丑戌', '戌丑', '寅酉', '酉寅', '卯申', '申卯', '辰未', '未辰', '巳午', '午巳'];
    for (const [yz, rz] of pairs) {
      const r = mk(`甲${yz}`, '丙子', `乙${rz}`, '丙寅');
      expect(hit(r, 'x125', '日柱'), `${yz}年见${rz}日应命中`).toBe(true);
    }
  });

  it('隔宿杀反例：非反射对不犯，且无自见（年支同支日不命中）', () => {
    // 子年见丑日：距 1 非反射
    const r1 = mk('甲子', '丙子', '乙丑', '丙寅');
    expect(hit(r1, 'x125')).toBe(false);
    // 子年见戌日：距 2（这是 x121 又血光杀的结构，不犯隔宿）
    const r2 = mk('甲子', '丙子', '甲戌', '丙寅');
    expect(hit(r2, 'x125')).toBe(false);
    // 无自见：子年子日不命中（反射 11-i≠i 恒成立）
    const r3 = mk('甲子', '丙子', '甲子', '丙寅');
    expect(hit(r3, 'x125')).toBe(false);
  });

  it('隔宿杀与 x121 又血光杀结构不相交：子亥/寅酉等反射对距≠2', () => {
    // 反射对环形最小距：子亥=1、丑戌=3、寅酉=5、辰未=3、巳午=1——均≠2，与又血光杀无重叠
    const dist = (a: number, b: number) => Math.min((a - b + 12) % 12, (b - a + 12) % 12);
    for (const [a, b] of [[0, 11], [1, 10], [2, 9], [3, 8], [4, 7], [5, 6]]) {
      expect(dist(a, b), `反射对 ${a}/${b} 距不应为 2`).not.toBe(2);
    }
  });
});
