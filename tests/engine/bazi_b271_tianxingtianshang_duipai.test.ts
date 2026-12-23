/**
 * B271 天刑/天伤补建对拍测试（时支相对位·单源不计分）
 *
 * 语料锚：《五行精纪》@124239 引《广录》：
 * 「【天刑天伤】时前一辰为天刑，主克害宗族，时后二辰为天伤，主疾病折伤。」
 * - 天刑 = 时支顺行一位（如子时→丑）；天伤 = 时支逆行二位（如子时→戌）。
 * - 单源（通会/探源/三车/协纪均无此二名时支起例）→ B236 先例只安放不计分（score 0）。
 * - 与紫微系天伤（全书十九见）、果老蓦越（驾后一位）同名异系，B261 先例并行不混植。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';

function input(p: { y: [string, string]; m: [string, string]; d: [string, string]; h: [string, string] }): ShenshaCalcInput {
  return {
    yearGan: p.y[0], yearZhi: p.y[1],
    monthGan: p.m[0], monthZhi: p.m[1],
    dayGan: p.d[0], dayZhi: p.d[1],
    hourGan: p.h[0], hourZhi: p.h[1],
  } as ShenshaCalcInput;
}

const hasId = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id && x.dim === 'natal');
const findId = (r: ShenshaResult[], id: string): ShenshaResult | undefined => r.find((x) => x.id === id);

describe('B271 天刑（时前一辰）', () => {
  it('子时→丑宫见丑支命中（年支丑柱）', () => {
    const r = calcShensha(input({
      y: ['甲', '丑'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['壬', '子'] as [string, string],
    }));
    expect(hasId(r, 'n043')).toBe(true);
    expect(findId(r, 'n043')!.trigger).toContain('年柱');
  });

  it('午时→未宫：月柱见未命中', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['辛', '未'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['戊', '午'] as [string, string],
    }));
    expect(hasId(r, 'n043')).toBe(true);
    expect(findId(r, 'n043')!.trigger).toContain('月柱');
  });

  it('负断言：子时盘无天刑位支（戌）命中 n044 而非 n043', () => {
    const r = calcShensha(input({
      y: ['甲', '戌'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['壬', '子'] as [string, string],
    }));
    expect(hasId(r, 'n044')).toBe(true);
    expect(hasId(r, 'n043')).toBe(false);
  });
});

describe('B271 天伤（时后二辰）', () => {
  it('子时→戌宫：年支戌命中', () => {
    const r = calcShensha(input({
      y: ['甲', '戌'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['壬', '子'] as [string, string],
    }));
    expect(findId(r, 'n044')!.trigger).toContain('年柱');
  });

  it('辰时→寅宫：月支寅命中', () => {
    const r = calcShensha(input({
      y: ['甲', '戌'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['庚', '辰'] as [string, string],
    }));
    expect(hasId(r, 'n044')).toBe(true);
    expect(findId(r, 'n044')!.trigger).toContain('月柱');
  });

  it('跨支位回卷：寅时→子宫（逆行二位过界）', () => {
    const r = calcShensha(input({
      y: ['甲', '子'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['丙', '寅'] as [string, string],
    }));
    expect(hasId(r, 'n044')).toBe(true);
  });

  it('负断言：子时盘丑支不命中天伤（丑=时前一辰系天刑位）', () => {
    const r = calcShensha(input({
      y: ['甲', '丑'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['壬', '子'] as [string, string],
    }));
    expect(hasId(r, 'n044')).toBe(false);
    expect(hasId(r, 'n043')).toBe(true);
  });
});

describe('B271 单源不计分与同名异系注记', () => {
  it('score === 0（B236 先例）', () => {
    const r = calcShensha(input({
      y: ['甲', '丑'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['壬', '子'] as [string, string],
    }));
    expect(findId(r, 'n043')!.score).toBe(0);
    // 子时盘仅丑（天刑位）在局，天伤位戌不在局——另案断言天伤 score
    const r2 = calcShensha(input({
      y: ['甲', '戌'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['壬', '子'] as [string, string],
    }));
    expect(findId(r2, 'n044')!.score).toBe(0);
  });

  it('与小儿关煞 c043 天刑关同名异系并行（B261 先例）', () => {
    const r = calcShensha(input({
      y: ['甲', '丑'], m: ['丙', '寅'] as [string, string],
      d: ['戊', '辰'] as [string, string], h: ['壬', '子'] as [string, string],
    }));
    expect(findId(r, 'n043')).toBeDefined();
  });
});
