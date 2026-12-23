/**
 * B928 永久测试：宫层补建三处——流霞 / 红艳煞 / 元辰
 *
 * 背景（B926/B927 同型「lib 可算星但宫层缺」扫描）：lib 可算条目中「单柱位系」而宫层
 * 未实现者再查得三例（其余缺项属组合系/婚姻系/小儿关煞，按分面设计不入宫层）：
 *  ① 流霞（**岁干查**，lib custom:liuxia，b268 单源不计分）；
 *  ② 红艳煞（日干查，lib ganmap:hongyan:daygan）；
 *  ③ 元辰（年支冲前/后一位按性别，lib x041 custom:yuanchen，B915）。
 *
 * 语料：
 *  - 流霞：神峰通考 L83664「甲鸡乙犬丙羊加，丁是猴乡戊见蛇，己马庚龙辛逐兔，壬猪癸虎是流霞」
 *    → 甲酉/乙戌/丙未/丁申/戊巳/己午/庚辰/辛卯/壬亥/癸寅（**岁干查**，B268 口径；单源只安放不计分 B236 先例）。
 *  - 红艳煞：lib 表 甲午/乙申/丙寅/丁未/戊辰/己辰/庚戌/辛酉/壬子/癸申。
 *  - 元辰：《五行精纪》【论元辰】烛神经「阳男阴女在冲前一位支辰，阴男阳女在冲后一辰」
 *    +三命钤例证（甲子生男→乙未）+常术口诀。
 */
import { describe, it, expect } from 'vitest';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';
import { calcShensha } from '../../src/engine/bazi/shensha_calc';

const GAN = '甲乙丙丁戊己庚辛壬癸'.split('');
const ZHI = '子丑寅卯辰巳午未申酉戌亥'.split('');
const YANG_GAN = ['甲', '丙', '戊', '庚', '壬'];

const LIUXIA: Record<string, string> = {
  甲: '酉', 乙: '戌', 丙: '未', 丁: '申', 戊: '巳', 己: '午', 庚: '辰', 辛: '卯', 壬: '亥', 癸: '寅',
};
const HONGYAN: Record<string, string> = {
  甲: '午', 乙: '申', 丙: '寅', 丁: '未', 戊: '辰', 己: '辰', 庚: '戌', 辛: '酉', 壬: '子', 癸: '申',
};

describe('B928: 宫层流霞（岁干查）', () => {
  it('十干逐位命中（岁干查，B268 同基准）', () => {
    for (const g of GAN) {
      expect(calculatePalaceShensha(LIUXIA[g], '子', '寅', '甲', g, '寅', '子').includes('流霞'), `${g}年 流霞@${LIUXIA[g]}`).toBe(true);
    }
  });

  it('宫层 ↔ 计分 全等对拍（10 干 × 12 时支）', () => {
    for (const g of GAN) {
      for (const z of ZHI) {
        const a = calculatePalaceShensha(z, '子', '寅', '甲', g, '寅', '子').includes('流霞');
        const r = calcShensha({
          yearGan: g, yearZhi: '子', monthGan: '丙', monthZhi: '寅',
          dayGan: '甲', dayZhi: '寅', hourGan: '庚', hourZhi: z,
        } as any);
        const b = r.some((x) => x.name === '流霞' && x.trigger.includes('时柱'));
        expect(a, `${g}日 时${z}`).toBe(b);
      }
    }
  });
});

describe('B928: 宫层红艳煞（日干查）', () => {
  it('十干逐位命中 + 宫层↔计分全等对拍', () => {
    for (const g of GAN) {
      for (const z of ZHI) {
        const a = calculatePalaceShensha(z, '子', '寅', g, '甲', '寅', '子').includes('红艳煞');
        const r = calcShensha({
          yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
          dayGan: g, dayZhi: '寅', hourGan: '庚', hourZhi: z,
        } as any);
        const b = r.some((x) => x.name === '红艳煞' && x.trigger.includes('时柱'));
        expect(a, `${g}日 时${z}`).toBe(b);
      }
    }
    for (const g of GAN) {
      expect(calculatePalaceShensha(HONGYAN[g], '子', '寅', g, '甲', '寅', '子').includes('红艳煞'), `${g}日 红艳@${HONGYAN[g]}`).toBe(true);
    }
  });
});

describe('B928: 宫层元辰（年支冲前/后一位按性别）', () => {
  /** 元辰位（与 lib custom:yuanchen / B915 同规则） */
  function yuanchen(yearZhi: string, gender?: 'male' | 'female'): string {
    const chong = ZHI[(ZHI.indexOf(yearZhi) + 6) % 12];
    const yangGan = YANG_GAN.includes('甲') && ZHI.indexOf(yearZhi) % 2 === 0;
    const yangMale = gender === undefined ? true : (yangGan && gender === 'male') || (!yangGan && gender === 'female');
    return ZHI[(ZHI.indexOf(chong) + (yangMale ? 1 : -1) + 12) % 12];
  }

  it('三命钤例证（甲子生男 → 冲午前一位未）', () => {
    expect(yuanchen('子', 'male')).toBe('未');
    expect(calculatePalaceShensha('未', '子', '寅', '甲', '甲', '寅', '子', 'male').includes('元辰')).toBe(true);
  });

  it('性别四象限（甲子阳年 / 乙丑阴年）', () => {
    expect(calculatePalaceShensha(yuanchen('子', 'male'), '子', '寅', '甲', '甲', '寅', '子', 'male').includes('元辰')).toBe(true);
    expect(calculatePalaceShensha(yuanchen('子', 'female'), '子', '寅', '甲', '甲', '寅', '子', 'female').includes('元辰'), '阳女取冲后一位').toBe(true);
    expect(calculatePalaceShensha(yuanchen('丑', 'male'), '丑', '寅', '甲', '乙', '寅', '子', 'male').includes('元辰'), '阴男取冲后一位').toBe(true);
    expect(calculatePalaceShensha(yuanchen('丑', 'female'), '丑', '寅', '甲', '乙', '寅', '子', 'female').includes('元辰'), '阴女取冲前一位').toBe(true);
  });

  it('未传 gender 时按阳男口径（= 冲前一位，与 B924 默认律一致）', () => {
    for (const yz of ZHI) {
      const chong = ZHI[(ZHI.indexOf(yz) + 6) % 12];
      const pos = ZHI[(ZHI.indexOf(chong) + 1) % 12];
      expect(calculatePalaceShensha(pos, yz, '寅', '甲', '甲', '寅', '子').includes('元辰'), `${yz}年 默认（冲前一位${pos}）`).toBe(true);
    }
  });

  it('宫层 ↔ 计分 全等对拍（12 年支 × 2 性别 × 12 时支）', () => {
    for (const yz of ZHI) {
      const yg = ZHI.indexOf(yz) % 2 === 0 ? '甲' : '乙';
      for (const g of ['male', 'female'] as const) {
        for (const z of ZHI) {
          const a = calculatePalaceShensha(z, yz, '寅', '甲', yg, '寅', '子', g).includes('元辰');
          const r = calcShensha({
            yearGan: yg, yearZhi: yz, monthGan: '丙', monthZhi: '寅',
            dayGan: '甲', dayZhi: '寅', hourGan: '甲', hourZhi: z, gender: g,
          } as any);
          const b = r.some((x) => x.id === 'x041' && x.trigger.includes('时柱'));
          expect(a, `${yz}年 ${g} 时${z}`).toBe(b);
        }
      }
    }
  });
});