/**
 * B282 卦气对拍测试（《星学大成》@15271 定卦气起例）
 *
 * 语料锚：「定卦气：卦气者六十花甲俱纳于八卦之中也。如甲壬生人卦气在干乙癸生人卦气
 * 在坤六庚生人卦气在震六辛生人卦气在巽六丙生人卦气在艮六丁生人卦气在兊六戊生人
 * 卦气在坎六己生人卦气在离」+原文互证例 @141383「如戊子生人卦气在子月临」。
 */
import { describe, it, expect } from 'vitest';
import {
  GUAGQI_GUA, GUA_ZHENGLI_PALACES, getGuagiPalaces, isGuagiPalace, getQizhengYaoZhai,
} from '../../src/engine/qizheng/qizheng_yaozhai';

describe('B282 卦气十干纳卦完整性', () => {
  it('十干全覆、八卦全用', () => {
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    for (const g of GANS) expect(GUAGQI_GUA[g], `缺干 ${g}`).toBeTruthy();
    expect(new Set(Object.values(GUAGQI_GUA))).toEqual(new Set(['乾', '坤', '艮', '兑', '坎', '离', '震', '巽']));
  });

  it('原文逐句直证：甲壬乾/乙癸坤/庚震/辛巽/丙艮/丁兑/戊坎/己离', () => {
    expect(GUAGQI_GUA['甲']).toBe('乾'); expect(GUAGQI_GUA['壬']).toBe('乾');
    expect(GUAGQI_GUA['乙']).toBe('坤'); expect(GUAGQI_GUA['癸']).toBe('坤');
    expect(GUAGQI_GUA['庚']).toBe('震'); expect(GUAGQI_GUA['辛']).toBe('巽');
    expect(GUAGQI_GUA['丙']).toBe('艮'); expect(GUAGQI_GUA['丁']).toBe('兑');
    expect(GUAGQI_GUA['戊']).toBe('坎'); expect(GUAGQI_GUA['己']).toBe('离');
  });

  it('八卦正位：坎子离午震卯兑酉，乾坤艮巽各二支', () => {
    expect(GUA_ZHENGLI_PALACES['坎']).toEqual(['子']);
    expect(GUA_ZHENGLI_PALACES['离']).toEqual(['午']);
    expect(GUA_ZHENGLI_PALACES['震']).toEqual(['卯']);
    expect(GUA_ZHENGLI_PALACES['兑']).toEqual(['酉']);
    expect(GUA_ZHENGLI_PALACES['乾']).toEqual(['戌', '亥']);
    expect(GUA_ZHENGLI_PALACES['坤']).toEqual(['未', '申']);
    expect(GUA_ZHENGLI_PALACES['艮']).toEqual(['丑', '寅']);
    expect(GUA_ZHENGLI_PALACES['巽']).toEqual(['辰', '巳']);
    // 十干卦气位并集=十二支无漏（甲壬同乾、乙癸同坤，flatMap 含有意重复）
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const all = GANS.flatMap((g) => getGuagiPalaces(g)).sort();
    expect(new Set(all).size).toBe(12);
    expect(all.length).toBe(16); // 甲壬同乾(4)+乙癸同坤(4)+其余六干各二(12)
  });

  it('原文互证例：戊子生人卦气在子（戊→坎→子）', () => {
    expect(isGuagiPalace('戊', '子')).toBe(true);
    expect(getGuagiPalaces('戊')).toEqual(['子']);
    expect(isGuagiPalace('戊', '午')).toBe(false);
  });

  it('getQizhengYaoZhai 输出卦气项（甲→乾戌亥；戊→坎子）', () => {
    const jia = getQizhengYaoZhai('甲', '子');
    const guaItem = jia.items.find((i) => i.label === '卦气');
    expect(guaItem).toBeTruthy();
    expect(guaItem!.star).toBe('乾');
    expect(guaItem!.palace).toBe('戌亥');
    const wu = getQizhengYaoZhai('戊', '辰');
    expect(wu.items.find((i) => i.label === '卦气')!.palace).toBe('子');
  });
});
