import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** Validate a single pillar: 2 chars, first in TIANGAN, second in DIZHI */
function isValidPillar(ganzhi: string): boolean {
  if (!ganzhi || ganzhi.length !== 2) return false;
  return TIANGAN.includes(ganzhi[0]) && DIZHI.includes(ganzhi[1]);
}

/** 五虎遁月：寅月天干 = (2 * yearGanIdx + 2) % 10 */
function expectedMonthGan(yearGan: string, monthZhi: string): string {
  const yearGanIdx = TIANGAN.indexOf(yearGan);
  const monthZhiIdx = DIZHI.indexOf(monthZhi);
  // 寅月(offset 0)天干 = (2*yearGanIdx+2)%10, 卯月(offset 1)...
  const yinOffset = (monthZhiIdx + 10) % 12; // 寅=0, 卯=1, ..., 丑=11
  const startStemIdx = (2 * yearGanIdx + 2) % 10;
  return TIANGAN[(startStemIdx + yinOffset) % 10];
}

/** 五鼠遁时：子时天干 = (2 * dayGanIdx) % 10 */
function expectedHourGan(dayGan: string, hourZhi: string): string {
  const dayGanIdx = TIANGAN.indexOf(dayGan);
  const hourZhiIdx = DIZHI.indexOf(hourZhi);
  const startStemIdx = (2 * dayGanIdx) % 10;
  return TIANGAN[(startStemIdx + hourZhiIdx) % 10];
}

describe('E2E Accuracy - 八字排盘（5个已知命例）', () => {
  const testCases = [
    {
      name: '命例1: 2000年3月15日午时 (北京)',
      datetime: '2000-03-15 12:00:00',
      longitude: 116.4,
      latitude: 39.9,
      gender: '男',
      expectedYearZhi: '辰', // 庚辰年 (立春后)
    },
    {
      name: '命例2: 1984年5月20日巳时 (北京)',
      datetime: '1984-05-20 10:00:00',
      longitude: 116.4,
      latitude: 39.9,
      gender: '女',
      expectedYearZhi: '子', // 甲子年
    },
    {
      name: '命例3: 1990年8月10日申时 (上海)',
      datetime: '1990-08-10 15:00:00',
      longitude: 121.47,
      latitude: 31.23,
      gender: '男',
      expectedYearZhi: '午', // 庚午年
    },
    {
      name: '命例4: 2024年3月1日子时 (广州)',
      datetime: '2024-03-01 00:30:00',
      longitude: 113.26,
      latitude: 23.13,
      gender: '女',
      expectedYearZhi: '辰', // 甲辰年
    },
    {
      name: '命例5: 1960年11月15日酉时 (北京)',
      datetime: '1960-11-15 18:00:00',
      longitude: 116.4,
      latitude: 39.9,
      gender: '男',
      expectedYearZhi: '子', // 庚子年
    },
  ];

  for (const tc of testCases) {
    describe(tc.name, () => {
      it('四柱结构完整且格式合法', async () => {
        const { calculateBazi } = await import('../../src/engine/bazi/bazi_engine');
        const chart = calculateBazi(tc.datetime, tc.longitude, tc.latitude, 'Asia/Shanghai', tc.gender);
        expect(chart).toBeDefined();
        // Year pillar
        expect(isValidPillar(chart.year.ganzhi)).toBe(true);
        // Month pillar
        expect(isValidPillar(chart.month.ganzhi)).toBe(true);
        // Day pillar
        expect(isValidPillar(chart.day.ganzhi)).toBe(true);
        // Hour pillar
        expect(isValidPillar(chart.hour.ganzhi)).toBe(true);
      });

      it('年柱地支与预期一致', async () => {
        const { calculateBazi } = await import('../../src/engine/bazi/bazi_engine');
        const chart = calculateBazi(tc.datetime, tc.longitude, tc.latitude, 'Asia/Shanghai', tc.gender);
        expect(chart.year.zhi).toBe(tc.expectedYearZhi);
      });

      it('月柱天干符合五虎遁月规则', async () => {
        const { calculateBazi } = await import('../../src/engine/bazi/bazi_engine');
        const chart = calculateBazi(tc.datetime, tc.longitude, tc.latitude, 'Asia/Shanghai', tc.gender);
        const expected = expectedMonthGan(chart.year.gan, chart.month.zhi);
        expect(chart.month.gan).toBe(expected);
      });

      it('时柱天干符合五鼠遁时规则', async () => {
        const { calculateBazi } = await import('../../src/engine/bazi/bazi_engine');
        const chart = calculateBazi(tc.datetime, tc.longitude, tc.latitude, 'Asia/Shanghai', tc.gender, false);
        // useTrueSolarTime=false to avoid solar time edge cases
        const expected = expectedHourGan(chart.day.gan, chart.hour.zhi);
        expect(chart.hour.gan).toBe(expected);
      });
    });
  }
});

describe('E2E Accuracy - 紫微排盘基础验证', () => {
  it('calculateZiweiChart should return valid mingGong/shenGong positions', async () => {
    const { calculateZiweiChart } = await import('../../src/engine/ziwei/ziwei_engine');
    // 甲子年正月初一子时 男命
    const chart = calculateZiweiChart({
      lunarYear: 1984,
      lunarMonth: 1,
      lunarDay: 1,
      hour: 0,
      yearGan: '甲',
      yearZhi: '子',
      gender: 'male',
    });
    expect(chart).toBeDefined();
    // mingGong should be 0-11
    expect(chart.mingGong).toBeGreaterThanOrEqual(0);
    expect(chart.mingGong).toBeLessThan(12);
    // shenGong should be 0-11
    expect(chart.shenGong).toBeGreaterThanOrEqual(0);
    expect(chart.shenGong).toBeLessThan(12);
  });

  it('mingGong formula: monthPos - hourIdx (mod 12)', async () => {
    const { calculateZiweiChart } = await import('../../src/engine/ziwei/ziwei_engine');
    // 正月(hour=0): monthPos = 2+0=2(寅), mingGong = 2-0 = 2(寅)
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 0,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.mingGong).toBe(2); // 寅宫
  });

  it('shenGong formula: monthPos + hourIdx (mod 12)', async () => {
    const { calculateZiweiChart } = await import('../../src/engine/ziwei/ziwei_engine');
    // 正月午时(hour=6): monthPos=2(寅), shenGong = 2+6 = 8(申)
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.shenGong).toBe(8); // 申宫
  });

  it('wuxingJu should be 2-6', async () => {
    const { calculateZiweiChart } = await import('../../src/engine/ziwei/ziwei_engine');
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 6, lunarDay: 15, hour: 4,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    expect(chart.wuxingJu).toBeGreaterThanOrEqual(2);
    expect(chart.wuxingJu).toBeLessThanOrEqual(6);
  });

  it('12 palaces should all have valid names', async () => {
    const { calculateZiweiChart } = await import('../../src/engine/ziwei/ziwei_engine');
    const chart = calculateZiweiChart({
      lunarYear: 2000, lunarMonth: 3, lunarDay: 10, hour: 6,
      yearGan: '庚', yearZhi: '辰', gender: 'female',
    });
    expect(chart.palaces.length).toBe(12);
    const expectedNames = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母'];
    for (const name of expectedNames) {
      expect(chart.palaces.some(p => p.name === name)).toBe(true);
    }
  });
});

describe('E2E Accuracy - 铁板考刻法范围验证', () => {
  it('kaoKeMethod1 keNumber should be in range 0-95', async () => {
    const { kaoKeMethod1 } = await import('../../src/engine/tieban/tieban_engine');
    // Test all 12 hourZhi × several yearGan/monthGan combos
    const hourZhis = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const ganCombos = [
      { yearGan: '甲', monthGan: '丙' },
      { yearGan: '乙', monthGan: '戊' },
      { yearGan: '丙', monthGan: '庚' },
      { yearGan: '丁', monthGan: '壬' },
      { yearGan: '戊', monthGan: '甲' },
      { yearGan: '己', monthGan: '丙' },
      { yearGan: '庚', monthGan: '戊' },
      { yearGan: '辛', monthGan: '庚' },
    ];
    for (const hourZhi of hourZhis) {
      for (const combo of ganCombos) {
        const result = kaoKeMethod1({ ...combo, hourZhi });
        expect(result.keNumber).toBeGreaterThanOrEqual(0);
        expect(result.keNumber).toBeLessThanOrEqual(95);
      }
    }
  });

  it('different hourZhi should produce different keNumber ranges', async () => {
    const { kaoKeMethod1 } = await import('../../src/engine/tieban/tieban_engine');
    const ke1 = kaoKeMethod1({ yearGan: '甲', monthGan: '丙', hourZhi: '子' });
    const ke2 = kaoKeMethod1({ yearGan: '甲', monthGan: '丙', hourZhi: '午' });
    // Different 时辰 should generally produce different keNumbers
    expect(ke1.keNumber).not.toBe(ke2.keNumber);
  });
});

describe('E2E Accuracy - 邵子条文ID范围验证', () => {
  it('raw clause IDs should be 1-6144', async () => {
    const { loadFullShaoziClauses } = await import('../../src/engine/shaozi/shaozi_clauses_full');
    const clauses = loadFullShaoziClauses();
    expect(clauses.length).toBe(6144);
    expect(clauses[0].id).toBe(1);
    expect(clauses[clauses.length - 1].id).toBe(6144);
  });

  it('offset clause IDs should be in range 1111-7254', async () => {
    const { getAllShaoziClauses } = await import('../../src/engine/shaozi/shaozi_clause_index');
    const clauses = getAllShaoziClauses();
    expect(clauses.length).toBe(6144);
    for (const clause of clauses) {
      expect(clause.id).toBeGreaterThanOrEqual(1111);
      expect(clause.id).toBeLessThanOrEqual(7254);
    }
  });
});
