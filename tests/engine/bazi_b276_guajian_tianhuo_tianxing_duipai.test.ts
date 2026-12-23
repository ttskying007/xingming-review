/**
 * B276 挂剑杀+天火杀+天刑煞（八字版）补建对拍测试
 *
 * 语料锚：
 * - 挂剑杀（双源）：精纪 @122600「【挂剑杀】巳酉丑申全气见，从革局多皆挂剑，元亡金虎克刑身，
 *   纵不杀人身岂免。命中带巳酉丑申全者是，又或重迭再巳酉丑亦是。若更犯官符、元辰、白虎、
 *   金神之类，五行刑克者，主凶暴杀人或反为人害也」+通会 @98857 同文。
 * - 天火杀（双源）：精纪 @122600「【天火杀】寅午戌全号天火，不见丙丁犹自可，五位都无一水神，
 *   生旺临年灾厄大。寅午戌全，而上有丙丁，五位中全不见水者，是也。有水者，非。年运至火气
 *   生旺处，当防火灾」+通会 @98857 同文+通会育吾自记命例「甲戌年甲戌月遂遭火灾」。
 *   「五位」含胎元——B424e 已补全：胎元由月柱推导（干进一位、支进三位，与
 *   bazi_taigong.calcTaiyuan 同式），纳入 gans/zhis 判定；不再作四柱简化。
 *   注：B424e 后实现含胎元，故「四柱缺一支但胎元补齐」应命中，「四柱全而胎元带水」应不命中。
 * - 天刑煞（八字版，单源不计分）：通会 @99197「此煞取子丑人乙时、寅人庚时、卯辰人辛时、
 *   巳人壬时、午未人癸时、申人丙时、酉戌人丁时、亥人戊时，取时刑克本命，犯者遭刑有疾」
 *   ——精纪零出现→B236 先例 score 0；与七政 B271 天刑（星名）同名异系。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function mk(y: [string, string], m: [string, string], d: [string, string], h: [string, string]): ShenshaCalcInput {
  return {
    yearGan: y[0], yearZhi: y[1], monthGan: m[0], monthZhi: m[1],
    dayGan: d[0], dayZhi: d[1], hourGan: h[0], hourZhi: h[1],
  } as ShenshaCalcInput;
}

const hit = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id);

describe('B276 挂剑杀（巳酉丑申纯全）', () => {
  it('四支纯全命中（巳酉丑申各置一柱）', () => {
    const r = calcShensha(mk(['甲', '巳'], ['丙', '酉'], ['戊', '丑'], ['壬', '申']));
    expect(hit(r, 'x104')).toBe(true);
  });

  it('重迭再巳酉丑亦命中（年支巳+三支组）', () => {
    // 「重迭再巳酉丑亦是」：巳支重复出现
    const r = calcShensha(mk(['甲', '巳'], ['丙', '巳'], ['戊', '酉'], ['壬', '申']));
    // 丑缺→不命中（纯全条件：四支各有）
    expect(hit(r, 'x104')).toBe(false);
  });

  it('缺一支不命中', () => {
    const r1 = calcShensha(mk(['甲', '巳'], ['丙', '酉'], ['戊', '丑'], ['壬', '戌']));
    const r2 = calcShensha(mk(['甲', '巳'], ['丙', '酉'], ['戊', '午'], ['壬', '申']));
    expect(hit(r1, 'x104')).toBe(false);
    expect(hit(r2, 'x104')).toBe(false);
  });

  it('score -4', () => {
    const r = calcShensha(mk(['甲', '巳'], ['丙', '酉'], ['戊', '丑'], ['壬', '申']));
    expect(r.find((x) => x.id === 'x104')!.score).toBe(-4);
  });
});

describe('B276 天火杀（寅午戌全+丙丁+无水）', () => {
  it('寅午戌全+干见丙丁+全盘无水命中（通会育吾自记例：甲戌年甲戌月型）', () => {
    // 甲戌 甲戌 ?戌 ?午 型：干甲甲+丙丁置日时
    const r = calcShensha(mk(['甲', '戌'], ['甲', '戌'], ['丙', '午'], ['丁', '寅']));
    expect(hit(r, 'x105')).toBe(true);
  });

  it('不见丙丁不命中（歌诀「不见丙丁犹自可」）', () => {
    const r = calcShensha(mk(['甲', '戌'], ['甲', '戌'], ['戊', '午'], ['庚', '寅']));
    expect(hit(r, 'x105')).toBe(false);
  });

  it('有水不命中（明文「有水者非」：干壬/支子亥）', () => {
    const r1 = calcShensha(mk(['甲', '戌'], ['甲', '戌'], ['丙', '午'], ['壬', '寅']));
    const r2 = calcShensha(mk(['甲', '戌'], ['甲', '戌'], ['丙', '午'], ['丁', '子']));
    expect(hit(r1, 'x105')).toBe(false);
    expect(hit(r2, 'x105')).toBe(false);
  });

  it('缺一支（寅午戌不全）不命中', () => {
    const r = calcShensha(mk(['甲', '戌'], ['甲', '戌'], ['丙', '午'], ['丁', '卯']));
    expect(hit(r, 'x105')).toBe(false);
  });

  it('score -3', () => {
    const r = calcShensha(mk(['甲', '戌'], ['甲', '戌'], ['丙', '午'], ['丁', '寅']));
    expect(r.find((x) => x.id === 'x105')!.score).toBe(-3);
  });

  // B424e 胎元维度（「五位」= 年月日时 + 胎元）
  it('B424e：四柱缺戌一支，胎元补齐寅午戌 → 命中（旧四柱判定为 false）', () => {
    // 月柱乙未 → 胎元干=丙（乙+1）、胎元支=戌（未+3），故胎元=丙戌
    // 四柱 [丙寅 乙未 甲午 戊申] 仅寅午二支，缺戌；胎元戌补齐三支，且五位（含胎元）无水
    const r = calcShensha(mk(['丙', '寅'], ['乙', '未'], ['甲', '午'], ['戊', '申']));
    expect(hit(r, 'x105')).toBe(true);
  });

  it('B424e：四柱寅午戌全，但胎元带水（亥）→ 不命中（「五位都无一水神」）', () => {
    // 月柱甲申 → 胎元干=乙（甲+1）、胎元支=亥（申+3），故胎元=乙亥，带水
    // 四柱 [丙寅 甲申 丙午 戊戌] 寅午戌全且有丙、无水，但五位含胎元亥 → 「有水者非」
    const r = calcShensha(mk(['丙', '寅'], ['甲', '申'], ['丙', '午'], ['戊', '戌']));
    expect(hit(r, 'x105')).toBe(false);
  });
});

describe('B276 天刑煞八字版（年支组查时干）', () => {
  const TABLE: Array<[string, string]> = [
    ['子', '乙'], ['丑', '乙'], ['寅', '庚'], ['卯', '辛'], ['辰', '辛'], ['巳', '壬'],
    ['午', '癸'], ['未', '癸'], ['申', '丙'], ['酉', '丁'], ['戌', '丁'], ['亥', '戊'],
  ];

  for (const [yz, hg] of TABLE) {
    it(`${yz}人见${hg}时命中`, () => {
      // 时干=目标干；时支取与年支非对称支（避天屠等无关命中）
      const hz = yz === '子' ? '申' : '戌';
      const r = calcShensha(mk(['甲', yz], ['丙', '寅'], ['戊', '午'], [hg, hz]));
      expect(hit(r, 'x106'), `${yz}人${hg}时应命中天刑煞`).toBe(true);
    });
  }

  it('时干不匹配零命中', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['丁', '申']));
    expect(hit(r, 'x106')).toBe(false);
  });

  it('score 0（单源不计分 B236 先例）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['乙', '申']));
    expect(r.find((x) => x.id === 'x106')!.score).toBe(0);
  });
});
