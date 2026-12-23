/**
 * B920 永久测试：岁驾/岁殿勘误（三面口径统一）+ 伏尸/剑锋无锚废置
 *
 * 语料（《星学大成》明文+例证）：
 * ①论岁驾：「只看他命支神宫主是也，若是子年生子宫便是驾，主星居其上则曰临驾」
 *   → 岁驾 = 年支（=太岁；与 B636 跨系锁20「太岁≡岁驾」一致）。
 * ②论岁殿：「只防他命天元干神宫主是，且如丙辰生人，从辰上起甲数至午见丙便是岁殿也，
 *   余仿此」→ 岁殿 = 年支 + 年干序号（丙辰：辰=甲、巳=乙、午=丙 → 午）。
 * ③剑锋：《星学大成·剑锋大煞本干神》「四仲月前金位…乙辛丁巳癸阴干」——干神/月系，
 *   非年支系。
 * ④伏尸：《五行精纪》【伏尸杀】「庚戌见甲戌」（B294 已实装组合系）；
 *   《星学大成》「伏尸卷舌栏干贯索四刑星宫度歌」——宫度星系。
 *
 * 勘误（B920）：宫层旧 `palaceZhi === yearZhi` 同推 伏尸/剑锋/岁殿/岁驾 四星——
 * 岁驾正确、岁殿错（应为年支+年干序号）、伏尸/剑锋无锚（已废置留注）。
 * lib 旧 j028 岁驾 offset:1（年支+1）、j029 岁殿 offset:11（年支−1）——均无锚且互相矛盾。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput, type ShenshaResult } from '../../src/engine/bazi/shensha_calc';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const GAN = '甲乙丙丁戊己庚辛壬癸';

/** 60 甲子（阳干配阳支） */
const SIXTY: Array<[string, string]> = (() => {
  const out: Array<[string, string]> = [];
  for (let i = 0; i < 60; i++) out.push([GAN[i % 10], ZHI[i % 12]]);
  return out;
})();

function mkSuidian(yearGan: string, yearZhi: string, dayZhi: string): ShenshaCalcInput {
  return {
    yearGan, yearZhi, monthGan: '丙', monthZhi: '寅',
    dayGan: '戊', dayZhi, hourGan: '庚', hourZhi: '申',
  } as ShenshaCalcInput;
}

const hitDay = (r: ShenshaResult[], id: string): boolean =>
  r.some((x) => x.id === id && x.trigger.includes('日柱'));
const hitAny = (r: ShenshaResult[], id: string): boolean => r.some((x) => x.id === id);

describe('B920: 岁驾 = 年支（《星学大成·论岁驾》）', () => {
  it('宫层 12 年支：岁驾位 = 年支（子年生子宫便是驾）', () => {
    for (const z of ZHI.split('')) {
      expect(calculatePalaceShensha(z, z, '寅', '戊', '甲', '寅', '申').includes('岁驾'), `${z}年岁驾@${z}`).toBe(true);
    }
  });

  it('计分 12 年支：岁驾命中位 = 年支（lib j028 勘误后）', () => {
    for (const z of ZHI.split('')) {
      const yg = ZHI.indexOf(z) % 2 === 0 ? '甲' : '乙';
      expect(hitDay(calcShensha(mkSuidian(yg, z, z)), 'j028'), `${z}年 日支${z} 应为岁驾`).toBe(true);
      const other = ZHI[(ZHI.indexOf(z) + 1) % 12];
      expect(hitDay(calcShensha(mkSuidian(yg, z, other)), 'j028'), `${z}年 日支${other} 不应为岁驾（旧 offset:1 错位）`).toBe(false);
    }
  });
});

describe('B920: 岁殿 = 年支 + 年干序号（《星学大成·论岁殿》例证）', () => {
  it('星学大成例证：丙辰生人 → 岁殿在午', () => {
    const pal = calculatePalaceShensha('午', '辰', '寅', '戊', '丙', '寅', '申');
    expect(pal.includes('岁殿'), '丙辰年 岁殿@午').toBe(true);
    // 负断言：太岁位（辰）不再是岁殿
    expect(calculatePalaceShensha('辰', '辰', '寅', '戊', '丙', '寅', '申').includes('岁殿')).toBe(false);
  });

  it('60 甲子穷举：宫层岁殿位 ≡ 年支+年干序号', () => {
    for (const [yg, yz] of SIXTY) {
      const pos = ZHI[(ZHI.indexOf(yz) + GAN.indexOf(yg)) % 12];
      expect(calculatePalaceShensha(pos, yz, '寅', '戊', yg, '寅', '申').includes('岁殿'), `${yg}${yz}年 岁殿@${pos}`).toBe(true);
    }
  });

  it('60 甲子穷举：计分岁殿位 ≡ 宫层岁殿位（宫层↔计分一致性）', () => {
    for (const [yg, yz] of SIXTY) {
      const pos = ZHI[(ZHI.indexOf(yz) + GAN.indexOf(yg)) % 12];
      expect(hitDay(calcShensha(mkSuidian(yg, yz, pos)), 'j029'), `${yg}${yz}年 计分岁殿@${pos}`).toBe(true);
    }
  });
});

describe('B920: 伏尸/剑锋 无锚废置（宫层）', () => {
  it('宫层太岁位不再出现伏尸/剑锋（12 年支）', () => {
    for (const z of ZHI.split('')) {
      const pal = calculatePalaceShensha(z, z, '寅', '戊', '甲', '寅', '申');
      expect(pal.includes('伏尸'), `${z}年 伏尸不应在太岁位`).toBe(false);
      expect(pal.includes('剑锋'), `${z}年 剑锋不应在太岁位`).toBe(false);
    }
  });

  it('岁驾仍在太岁位（仅废置伏尸/剑锋，岁驾保留）', () => {
    for (const z of ZHI.split('')) {
      expect(calculatePalaceShensha(z, z, '寅', '戊', '甲', '寅', '申').includes('岁驾')).toBe(true);
    }
  });
});

describe('B920: 条目锁', () => {
  it('j028 岁驾=offset:0:year / j029 岁殿=custom:suidian', () => {
    expect(SHENSHA_LIB.find((d) => d.id === 'j028')?.method).toBe('offset:0:year');
    expect(SHENSHA_LIB.find((d) => d.id === 'j029')?.method).toBe('custom:suidian');
    expect(SHENSHA_LIB.find((d) => d.id === 'j029')?.base).toBe('年支·年干');
  });

  it('剑锋 lib 条目仍为 alias:羊刃（不受宫层废置影响）', () => {
    expect(SHENSHA_LIB.find((d) => d.id === 'x086')?.method).toBe('alias:羊刃');
  });
});