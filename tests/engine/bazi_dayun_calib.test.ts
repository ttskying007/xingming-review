import { describe, it, expect } from 'vitest';
import { calculateBazi, get60Ganzhi, findGanzhiIndex } from '../../src/engine/bazi/bazi_engine';

// ═══════════════════════════════════════════
// 三系审计批次：大运起运口径回归（P1 修复 2026-08-30）
// 修复内容：majorLucks.startYear 基准由立春口径年 baziYearNum 改为本地公历出生年，
//          使立春前出生（1月~2月初）的大运序列不再系统性早 1 年；
//          修正后 startYear - age ≡ 公历出生年（周岁口径，全链路自洽）。
// ═══════════════════════════════════════════

const BJ = { lng: 116.4, lat: 39.9, tz: 'Asia/Shanghai' };

describe('大运起运口径（P1 修复回归）', () => {
  it('四柱金例：1949-10-01 14:00 北京 → 己丑 癸酉 甲子 辛未', () => {
    const c = calculateBazi('1949-10-01 14:00:00', BJ.lng, BJ.lat, BJ.tz, '男', true);
    expect(c.year.ganzhi).toBe('己丑');
    expect(c.month.ganzhi).toBe('癸酉');
    expect(c.day.ganzhi).toBe('甲子');
    expect(c.hour.ganzhi).toBe('辛未');
  });

  it('startYear - age ≡ 公历出生年（立春前出生者不再早 1 年）', () => {
    // 立春前出生（1990-01-15，年柱取 1989 己巳）
    const pre = calculateBazi('1990-01-15 12:00:00', BJ.lng, BJ.lat, BJ.tz, '男', true);
    expect(pre.year.ganzhi).toBe('己巳');
    for (const l of pre.majorLucks) {
      expect(l.startYear - l.age).toBe(1990);
    }
    // 首个大运 startYear ≈ 公历出生年 + round(起运岁数)
    expect(pre.majorLucks[0].startYear).toBe(1990 + Math.round(pre.luckStartAge));

    // 立春后出生（1990-08-20，年柱庚午）：修复前后一致，防回归
    const post = calculateBazi('1990-08-20 12:00:00', BJ.lng, BJ.lat, BJ.tz, '女', true);
    expect(post.year.ganzhi).toBe('庚午');
    for (const l of post.majorLucks) {
      expect(l.startYear - l.age).toBe(1990);
    }
  });

  it('顺逆：阳年男顺 / 阴年男逆；大运干支从月柱顺逆推', () => {
    // 1984 甲子年（阳）男 → 顺行
    const yangM = calculateBazi('1984-03-15 12:00:00', BJ.lng, BJ.lat, BJ.tz, '男', true);
    expect(yangM.luckDirection).toBe('顺');
    // 大运从月柱顺推一位：丁卯月 → 戊辰
    expect(yangM.majorLucks[0].ganzhi).toBe('戊辰');
    // 1949 己丑年（阴）男 → 逆行；癸酉月 → 壬申
    const yinM = calculateBazi('1949-10-01 14:00:00', BJ.lng, BJ.lat, BJ.tz, '男', true);
    expect(yinM.luckDirection).toBe('逆');
    expect(yinM.majorLucks[0].ganzhi).toBe('壬申');
    // 1990 庚午年（阳）女 → 逆行；甲申月 → 癸未
    const yangF = calculateBazi('1990-08-20 12:00:00', 120.15, 30.28, 'Asia/Shanghai', '女', true);
    expect(yangF.luckDirection).toBe('逆');
    expect(yangF.majorLucks[0].ganzhi).toBe('癸未');
  });

  it('大运序列连续：每运相差 10 岁/10 年，干支逐位顺/逆推', () => {
    const c = calculateBazi('1984-03-15 12:00:00', BJ.lng, BJ.lat, BJ.tz, '男', true);
    const mIdx = findGanzhiIndex(c.month.ganzhi);
    for (let i = 0; i < c.majorLucks.length; i++) {
      const l = c.majorLucks[i];
      expect(l.ganzhi).toBe(get60Ganzhi(mIdx + (c.luckDirection === '顺' ? i + 1 : -(i + 1))));
      if (i > 0) {
        expect(l.age - c.majorLucks[i - 1].age).toBe(10);
        expect(l.startYear - c.majorLucks[i - 1].startYear).toBe(10);
      }
    }
  });
});
