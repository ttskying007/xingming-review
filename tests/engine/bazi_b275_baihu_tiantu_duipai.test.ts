/**
 * B275 白虎杀+天屠杀补建对拍测试
 *
 * 语料锚（双源）：
 * - 白虎杀：《五行精纪》「白虎杀（位在纳音旺处对宫）：水土须来午上寻，金人切忌卯来侵，
 *   木居酉位火居子，克命凶为白虎神，其神主血光横死」；《三命通会》「白虎煞即五行胎神
 *   是也，如庚申庚寅之木见癸酉日时之类」——胎位（木胎酉/金胎卯/水土胎午/火胎子）
 *   与旺位对宫（木旺卯冲酉/金旺酉冲卯/水土旺子冲午/火旺午冲子）同一支位，自洽互证。
 * - 天屠杀：通会@99108 与精纪@124943 同文同表：「除子日午时、午日子时外，其余丑日亥时、
 *   亥日丑时、寅日戌时、戌日寅时、卯日酉时、酉日卯时、辰日申时、申日辰时、巳日未时、
 *   未日巳时，依次逐两位数之。君子犯者主异疾肠风脚气，小人损肢折体，重犯者主徒配」
 *   ——日时支环形相隔二位、子午冲对除外；锚定日柱。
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

describe('B275 白虎杀对拍（年命纳音胎位）', () => {
  // 通会原例：庚申（剑锋金）→白虎位卯；精纪歌四行全表
  const TABLE: Array<{ y: [string, string]; wx: string; zhi: string }> = [
    { y: ['庚', '申'], wx: '木', zhi: '酉' },  // 通会原例「庚申之木见癸酉」：庚申石榴木→酉
    { y: ['戊', '辰'], wx: '木', zhi: '酉' },  // 木居酉位
    { y: ['丙', '子'], wx: '水', zhi: '午' },  // 水土须来午上寻
    { y: ['庚', '辰'], wx: '金', zhi: '卯' },  // 金人忌卯：白蜡金
    { y: ['甲', '子'], wx: '金', zhi: '卯' },
    { y: ['丙', '寅'], wx: '火', zhi: '子' },  // 火居子位
    { y: ['庚', '午'], wx: '土', zhi: '午' },
  ];

  for (const c of TABLE) {
    it(`${c.y.join('')}（${c.wx}命）白虎位=${c.zhi}`, () => {
      // 白虎位支置日柱；月时支远离各白虎位（申/戌 均非白虎位）
      const r = calcShensha(mk(c.y, ['丙', '申'] as [string, string], ['甲', c.zhi], ['壬', '戌'] as [string, string]));
      expect(hit(r, 'x102'), `${c.y.join('')}命白虎应在${c.zhi}`).toBe(true);
    });
  }

  it('白虎位不在盘支时零命中（木命盘支无酉）', () => {
    const r = calcShensha(mk(['庚', '申'], ['丙', '申'] as [string, string], ['甲', '午'], ['壬', '戌'] as [string, string]));
    expect(hit(r, 'x102')).toBe(false);
  });

  it('score -4（双源计分档）', () => {
    const r = calcShensha(mk(['庚', '申'], ['丙', '申'] as [string, string], ['甲', '酉'], ['壬', '戌'] as [string, string]));
    expect(r.find((x) => x.id === 'x102')!.score).toBe(-4);
  });
});

describe('B275 天屠杀对拍（日时隔二位除子午）', () => {
  const PAIRS: Array<[string, string]> = [
    ['丑', '亥'], ['亥', '丑'], ['寅', '戌'], ['戌', '寅'],
    ['卯', '酉'], ['酉', '卯'], ['辰', '申'], ['申', '辰'],
    ['巳', '未'], ['未', '巳'],
  ];

  for (const [d, h] of PAIRS) {
    it(`原文对 ${d}日${h}时命中日柱`, () => {
      const r = calcShensha(mk(['甲', '辰'], ['丙', '寅'] as [string, string], ['戊', d], ['壬', h] as [string, string]));
      expect(hit(r, 'x103'), `${d}日${h}时应命中天屠杀`).toBe(true);
    });
  }

  it('子午冲对除外：子日午时/午日子时不命中', () => {
    const r1 = calcShensha(mk(['甲', '辰'], ['丙', '寅'] as [string, string], ['戊', '子'], ['壬', '午'] as [string, string]));
    const r2 = calcShensha(mk(['甲', '辰'], ['丙', '寅'] as [string, string], ['戊', '午'], ['壬', '子'] as [string, string]));
    expect(hit(r1, 'x103')).toBe(false);
    expect(hit(r2, 'x103')).toBe(false);
  });

  it('非隔二位对零命中（丑日丑时/丑日未时六合）', () => {
    const r1 = calcShensha(mk(['甲', '辰'], ['丙', '寅'] as [string, string], ['戊', '丑'], ['壬', '丑'] as [string, string]));
    const r2 = calcShensha(mk(['甲', '辰'], ['丙', '寅'] as [string, string], ['戊', '丑'], ['壬', '未'] as [string, string]));
    expect(hit(r1, 'x103')).toBe(false);
    expect(hit(r2, 'x103')).toBe(false);
  });

  it('score -3 且锚定日柱（不重复计他柱）', () => {
    const r = calcShensha(mk(['甲', '辰'], ['丙', '寅'] as [string, string], ['戊', '丑'], ['壬', '亥'] as [string, string]));
    const hits = r.filter((x) => x.id === 'x103');
    expect(hits.length).toBe(1);
    expect(hits[0].score).toBe(-3);
  });
});
