/**
 * B3009 返本煞 + 阴阳煞（八字神煞 x144/x145）补建锁测试
 *
 * 语料锚（双源/单源甄别）：
 * - 返本煞（双源互证→计分 -2）：《五行精纪》@3076「【返本杀】（五行无贵气，下克上为返）
 *   五行死绝併来时，有格如闲福不随，更忌日时克年主，定无官贵切须知」+《三命通会》L726
 *   「返本煞　五行无贵气下克上为返…更忌日时克年主定无官贵切须知如甲子金命得戊午日
 *   又胎月日时多带寅巳犯者定主孤立或富或贵一旺便克伤父母尊长」——例：甲子（海中金）
 *   得戊午（天上火）日，火克金=日纳音克年纳音=下克上。
 *   判定口径（诚实化）：基础=日柱或时柱纳音五行克年柱纳音五行（散文+歌诀互证明文）；
 *   「五行无贵气」属格局判域不可机判；「五行死绝并来时」解法分歧仅 caution 不判定；
 *   「胎月日时多带寅巳」加重面为语义注记（报告层），本层不做复合改分。
 * - 阴阳煞（通会单源→不计分 0，B236 天刑先例）：《三命通会》L727「女属阴而喜阳命得
 *   戊午旺火为正阳男属阳而喜阴命得丙子旺水为正阴是阴阳和畅故男得丙子平生多得美妇人
 *   女得戊午平生多逢美男子日上遇之男得美妻女得美夫大忌元辰咸池同宫不论男女皆淫…
 *   更看有无贵贱消息」——判据：男命日柱丙子 / 女命日柱戊午；元辰咸池同宫加重为语义注记。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function mk(y: [string, string], m: [string, string], d: [string, string], h: [string, string], gender?: 'male' | 'female'): ShenshaCalcInput {
  return {
    yearGan: y[0], yearZhi: y[1], monthGan: m[0], monthZhi: m[1],
    dayGan: d[0], dayZhi: d[1], hourGan: h[0], hourZhi: h[1],
    ...(gender ? { gender } : {}),
  } as ShenshaCalcInput;
}

const hit = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id);

describe('B3009 返本煞（x144：日/时纳音克年纳音）', () => {
  it('通会原例：甲子金命得戊午日命中（海中金←天上火下克上）', () => {
    // 甲子=海中金；戊午=天上火；火克金 → 日克年命中
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['壬', '戌']));
    expect(hit(r, 'x144')).toBe(true);
  });

  it('时柱纳音克年纳音亦命中（「日时克年」双柱口径）', () => {
    // 甲子=海中金；戊午=天上火；火克金=时克年（日柱庚辰白蜡金与年比和无克，命中源唯一）
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['庚', '辰'], ['戊', '午']));
    expect(hit(r, 'x144')).toBe(true);
  });

  it('日柱纳音生年纳音不命中（非克）', () => {
    // 甲子=海中金；戊申=大驿土；土生金=生非克
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '申'], ['壬', '戌']));
    expect(hit(r, 'x144')).toBe(false);
  });

  it('日纳音克年纳音但时纳音不克、日不克不命中（无下克上）', () => {
    // 庚子=壁上土；日丙申=山下火：火生土非克
    const r = calcShensha(mk(['庚', '子'], ['戊', '寅'], ['丙', '申'], ['甲', '申']));
    // 甲申=泉中水：土克水=年克时（上克下）非下克上
    expect(hit(r, 'x144')).toBe(false);
  });

  it('双源计分 -2（精纪@3076+通会L726 互证，B276 挂剑先例）', () => {
    const r = calcShensha(mk(['甲', '子'], ['丙', '寅'], ['戊', '午'], ['壬', '戌']));
    expect(r.find((x) => x.id === 'x144')!.score).toBe(-2);
  });
});

describe('B3009 阴阳煞（x145：男丙子女戊午日柱）', () => {
  it('男命日柱丙子命中（旺水正阴）', () => {
    const r = calcShensha(mk(['甲', '戌'], ['丙', '寅'], ['丙', '子'], ['壬', '辰'], 'male'));
    expect(hit(r, 'x145')).toBe(true);
  });

  it('女命日柱戊午命中（旺火正阳）', () => {
    const r = calcShensha(mk(['甲', '戌'], ['丙', '寅'], ['戊', '午'], ['壬', '戌'], 'female'));
    expect(hit(r, 'x145')).toBe(true);
  });

  it('性别互换不命中（男戊午/女丙子非本煞口径）', () => {
    const r1 = calcShensha(mk(['甲', '戌'], ['丙', '寅'], ['戊', '午'], ['壬', '戌'], 'male'));
    const r2 = calcShensha(mk(['甲', '戌'], ['丙', '寅'], ['丙', '子'], ['壬', '辰'], 'female'));
    expect(hit(r1, 'x145')).toBe(false);
    expect(hit(r2, 'x145')).toBe(false);
  });

  it('非日柱口径（原文「日上遇之」）：丙子/戊午落年月时不命中', () => {
    // 丙子在年柱
    const r1 = calcShensha(mk(['丙', '子'], ['丙', '寅'], ['甲', '辰'], ['壬', '申'], 'male'));
    // 戊午在时柱
    const r2 = calcShensha(mk(['甲', '戌'], ['丙', '寅'], ['甲', '辰'], ['戊', '午'], 'female'));
    expect(hit(r1, 'x145')).toBe(false);
    expect(hit(r2, 'x145')).toBe(false);
  });

  it('未提供 gender 不命中（判据涉性别分野，B764 诚实降级同律）', () => {
    const r = calcShensha(mk(['甲', '戌'], ['丙', '寅'], ['丙', '子'], ['壬', '辰']));
    expect(hit(r, 'x145')).toBe(false);
  });

  it('单源不计分 score 0（通会单源，B236 天刑先例）', () => {
    const r = calcShensha(mk(['甲', '戌'], ['丙', '寅'], ['丙', '子'], ['壬', '辰'], 'male'));
    expect(r.find((x) => x.id === 'x145')!.score).toBe(0);
  });
});
