/**
 * B3022 锁：通会 L726-740 区段对拍定谳（论正印+论德秀）
 *
 * 语料锚（docs/gj/sanming_tonghui.html 剥标签行号）：
 * - L727-738 论正印段=纳音正库印体系（本家印/贵人夹印/华盖印/文章印/福聚印/祸聚印/
 *   破福成祸/带煞印/临空印/自刑印/凤凰啣印）——判据=纳音+胎元五位组合，属格局语义
 *   非独立煞名目→全段不立条（臆造红线；十神正印已在十神体系承载）。
 * - L740 论德秀=德秀贵人 j072/j073 已实装（B1735，寅午戌月丙丁德戊癸秀等四组）。
 */
import { describe, it, expect } from 'vitest';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';
import { MONTH_GAN_TABLE } from '../../src/engine/bazi/shensha_calc';

const names = SHENSHA_LIB.map((x) => x.name);

describe('B3022 论正印段 L727-738 定谳（纳音印格不立条）', () => {
  it('库无「正印」煞条目（十神域承载，纳音印格属格局语义）', () => {
    expect(names.filter((n) => n.includes('正印'))).toEqual([]);
    expect(names.filter((n) => n.includes('夹印'))).toEqual([]);
    expect(names.filter((n) => n.includes('文章印'))).toEqual([]);
  });
  it('凤凰啣印/福聚印/祸聚印/临空印/自刑印 全部未立条', () => {
    for (const n of ['凤凰啣印', '福聚印', '祸聚印', '临空印', '自刑印', '带煞印']) {
      expect(names.some((x) => x.includes(n))).toBe(false);
    }
  });
});

describe('B3022 论德秀 L740 对拍 j072/j073', () => {
  it('德秀贵人双条在库且判据四组齐（寅午戌/申子辰/巳酉丑/亥卯未）', () => {
    const de = SHENSHA_LIB.find((x) => x.id === 'j072')!;
    const xiu = SHENSHA_LIB.find((x) => x.id === 'j073')!;
    expect(de.name).toBe('德秀贵人（德）');
    expect(xiu.name).toBe('德秀贵人（秀）');
    // L740 四组逐位：寅午戌德丙丁/申子辰德壬癸/巳酉丑德庚辛/亥卯未德甲乙
    expect(MONTH_GAN_TABLE.dexiu_de['寅']).toEqual(['丙', '丁']);
    expect(MONTH_GAN_TABLE.dexiu_de['子']).toEqual(['壬', '癸']);
    expect(MONTH_GAN_TABLE.dexiu_de['酉']).toEqual(['庚', '辛']);
    expect(MONTH_GAN_TABLE.dexiu_de['卯']).toEqual(['甲', '乙']);
    // 秀：寅午戌=戊癸/申子辰=戊己/巳酉丑=乙庚/亥卯未=丁壬
    expect(MONTH_GAN_TABLE.dexiu_xiu['午']).toEqual(['戊', '癸']);
    expect(MONTH_GAN_TABLE.dexiu_xiu['辰']).toEqual(['戊', '己']);
    expect(MONTH_GAN_TABLE.dexiu_xiu['丑']).toEqual(['乙', '庚']);
    expect(MONTH_GAN_TABLE.dexiu_xiu['未']).toEqual(['丁', '壬']);
  });
});
