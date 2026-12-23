/**
 * B440 紫微大限不变量守门
 *
 * 通行口径：《全书》大限法——阳男阴女顺行、阴男阳女逆行；起限岁=五行局数；
 * 每限十年共 12 限；首限自命宫起。
 * 引擎：ziwei_engine.ts 步骤11（daxian 排法）。
 * 此前仅 comprehensive L204 断 startAge=wuxingJu 单点，本批补全结构不变量。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { GAN_YINYANG } from '../../src/engine/ziwei/ziwei_stars';

describe('B440 大限结构不变量（《全书》大限法）', () => {
  it('10 组盘：首限=命宫、方向=阳男阴女顺/阴男阳女逆、12 限连续十年段', () => {
    const cases = [
      { gan: '庚', zhi: '午', gender: 'male' },    // 阳男顺
      { gan: '庚', zhi: '午', gender: 'female' },  // 阳女逆
      { gan: '辛', zhi: '未', gender: 'male' },    // 阴男逆
      { gan: '辛', zhi: '未', gender: 'female' },  // 阴女顺
      { gan: '甲', zhi: '子', gender: 'male' },
      { gan: '甲', zhi: '子', gender: 'female' },
      { gan: '乙', zhi: '丑', gender: 'male' },
      { gan: '乙', zhi: '丑', gender: 'female' },
      { gan: '壬', zhi: '戌', gender: 'male' },
      { gan: '癸', zhi: '亥', gender: 'female' },
    ];
    for (const c of cases) {
      const chart = calculateZiweiChart({
        lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
        yearGan: c.gan, yearZhi: c.zhi, gender: c.gender,
      } as any);
      const yang = GAN_YINYANG[c.gan] === '阳';
      const forward = (yang && c.gender === 'male') || (!yang && c.gender === 'female');
      // 首限=命宫
      expect(chart.daxian[0].palace, `${c.gan}${c.zhi}${c.gender} 首限`).toBe(chart.mingGong);
      // 方向
      const step = forward ? 1 : -1;
      for (let i = 0; i < 12; i++) {
        expect(chart.daxian[i].palace).toBe((chart.mingGong + step * i + 12 * 2) % 12);
      }
      // 起限岁=局数，每限 10 年连续
      expect(chart.daxian[0].startAge).toBe(chart.wuxingJu);
      for (let i = 0; i < 12; i++) {
        expect(chart.daxian[i].startAge).toBe(chart.wuxingJu + i * 10);
        expect(chart.daxian[i].endAge).toBe(chart.wuxingJu + (i + 1) * 10 - 1);
      }
    }
  });

  it('方向极端锚：甲干阳男顺（命宫+1）/甲干阳女逆（命宫-1）', () => {
    const m = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 1, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    } as any);
    expect(GAN_YINYANG['甲']).toBe('阳');
    expect(m.daxian[1].palace).toBe((m.mingGong + 1) % 12);
    const f = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 1, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'female',
    } as any);
    expect(f.daxian[1].palace).toBe((m.mingGong - 1 + 12) % 12);
  });
});
