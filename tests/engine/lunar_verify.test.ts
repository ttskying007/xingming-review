import { describe, it, expect } from 'vitest';
import { solarToLunarAccurate, getLeapMonth } from '../../src/engine/utils/lunar_calendar.ts';

// 已知正确的春节（正月初一）公历日期
const KNOWN_CNY: Record<number, [number, number, number]> = {
  1975: [1975, 1, 11], 1976: [1976, 0, 31], 1977: [1977, 1, 18],
  1978: [1978, 1, 7],  1979: [1979, 0, 28], 1980: [1980, 1, 16],
  1981: [1981, 1, 5],  1982: [1982, 0, 25], 1983: [1983, 1, 13],
  1984: [1984, 1, 2],  1985: [1985, 1, 20], 1986: [1986, 1, 9],
  1987: [1987, 0, 29], 1988: [1988, 1, 17], 1989: [1989, 1, 6],
  1990: [1990, 0, 27], 1991: [1991, 1, 15], 1992: [1992, 1, 4],
  1993: [1993, 0, 23], 1994: [1994, 1, 10], 1995: [1995, 0, 31],
  1996: [1996, 1, 19], 1997: [1997, 1, 7], 1998: [1998, 0, 28],
  1999: [1999, 1, 16], 2000: [2000, 1, 5],
};

// 已知闰月信息
const KNOWN_LEAP: Record<number, number> = {
  1974: 4, 1976: 8, 1979: 6, 1982: 4, 1984: 10,
  1987: 6, 1990: 5, 1993: 3, 1995: 8, 1998: 5,
  2001: 4, 2004: 2, 2006: 7, 2009: 5, 2012: 4,
  2014: 9, 2017: 6, 2020: 4, 2023: 2,
};

// 5个测试命例（与 three_systems_5cases.test.ts 保持一致）
const TEST_CASES = [
  { name: '命例1', solar: [1991, 7, 19], expected: { year: 1991, month: 6, day: 8, isLeap: false } },
  { name: '命例2', solar: [1984, 12, 10], expected: { year: 1984, month: 10, day: 18, isLeap: true } },
  { name: '命例3', solar: [1975, 5, 24], expected: { year: 1975, month: 4, day: 14, isLeap: false } },
  { name: '命例4', solar: [1999, 10, 17], expected: { year: 1999, month: 9, day: 9, isLeap: false } },
  { name: '命例5', solar: [1982, 11, 18], expected: { year: 1982, month: 10, day: 4, isLeap: false } },
];

describe('农历转换验证', () => {
  describe('春节日期验证 (1975-2000)', () => {
    for (const [yearStr, [y, m, d]] of Object.entries(KNOWN_CNY)) {
      const year = parseInt(yearStr);
      it(`${year}年春节应为${y}-${m + 1}-${d}`, () => {
        const cnyDate = new Date(y, m, d);
        const lunar = solarToLunarAccurate(cnyDate);
        expect(lunar.year).toBe(year);
        expect(lunar.month).toBe(1);
        expect(lunar.day).toBe(1);
        expect(lunar.isLeap).toBe(false);
      });
    }
  });

  describe('闰月信息验证', () => {
    for (const [yearStr, expectedLeap] of Object.entries(KNOWN_LEAP)) {
      const year = parseInt(yearStr);
      it(`${year}年闰月应为${expectedLeap === 0 ? '无' : expectedLeap + '月'}`, () => {
        const actual = getLeapMonth(year);
        if (actual !== expectedLeap) {
          console.log(`  [MISMATCH] ${year}: expected leap=${expectedLeap}, got leap=${actual}`);
        }
        expect(actual).toBe(expectedLeap);
      });
    }
  });

  describe('5命例农历日期验证', () => {
    for (const tc of TEST_CASES) {
      it(`${tc.name}: ${tc.solar.join('-')} → ${tc.expected.isLeap ? '闰' : ''}${tc.expected.month}月${tc.expected.day}日`, () => {
        const [y, m, d] = tc.solar;
        const solar = new Date(y, m - 1, d);
        const lunar = solarToLunarAccurate(solar);
        console.log(`  ${tc.name}: solar ${tc.solar.join('-')} → lunar ${lunar.year}-${lunar.isLeap ? '闰' : ''}${lunar.month}-${lunar.day} (expected: ${tc.expected.isLeap ? '闰' : ''}${tc.expected.month}-${tc.expected.day})`);
        expect(lunar.year).toBe(tc.expected.year);
        expect(lunar.month).toBe(tc.expected.month);
        expect(lunar.day).toBe(tc.expected.day);
        expect(lunar.isLeap).toBe(tc.expected.isLeap);
      });
    }
  });
});
