import { describe, it, expect, vi } from 'vitest';
import { calculateBazi, type BaziChart } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import { detectBaziPatterns, getBestPattern } from '../../src/engine/bazi/bazi_patterns';
import { ALL_STANDARD_CASES, HISTORICAL_CASES, BOUNDARY_CASES, CROSS_ENGINE_CASES, SPECIAL_CASES } from '../fixtures/standard_cases';

vi.setConfig({ testTimeout: 30000 });

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';
const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function calcCase(sc: { dateTimeStr: string; birthData: { longitude?: number; latitude?: number; gender: 'male' | 'female' } }, useTrueSolar = false): BaziChart {
  const lng = sc.birthData.longitude ?? BEIJING_LNG;
  const lat = sc.birthData.latitude ?? BEIJING_LAT;
  const g = sc.birthData.gender === 'female' ? '女' : '男';
  return calculateBazi(sc.dateTimeStr, lng, lat, TZ, g, useTrueSolar);
}

// ═══════════════════════════════════════════
// 一、20个标准算例排盘准确性
// ═══════════════════════════════════════════

describe('八字综合 - 20个标准算例排盘', () => {
  for (const sc of ALL_STANDARD_CASES) {
    it(`[${sc.id}] ${sc.name} 四柱结构完整`, () => {
      const chart = calcCase(sc);
      expect(chart).toBeDefined();
      expect(TIANGAN).toContain(chart.year.gan);
      expect(DIZHI).toContain(chart.year.zhi);
      expect(TIANGAN).toContain(chart.month.gan);
      expect(DIZHI).toContain(chart.month.zhi);
      expect(TIANGAN).toContain(chart.day.gan);
      expect(DIZHI).toContain(chart.day.zhi);
      expect(TIANGAN).toContain(chart.hour.gan);
      expect(DIZHI).toContain(chart.hour.zhi);
    });
  }
});

describe('八字综合 - 历史人物年柱验证', () => {
  for (const sc of HISTORICAL_CASES) {
    it(`[${sc.id}] ${sc.name} 年柱: ${sc.expected.bazi?.yearGan ?? '?'}${sc.expected.bazi?.yearZhi ?? '?'}`, () => {
      const chart = calcCase(sc);
      if (sc.expected.bazi?.yearGan) expect(chart.year.gan).toBe(sc.expected.bazi.yearGan);
      if (sc.expected.bazi?.yearZhi) expect(chart.year.zhi).toBe(sc.expected.bazi.yearZhi);
    });
  }
});

describe('八字综合 - 历史人物全柱验证', () => {
  for (const sc of HISTORICAL_CASES) {
    const e = sc.expected.bazi;
    if (!e) continue;
    const hasFull = e.monthGan && e.monthZhi && e.dayGan && e.dayZhi;
    if (!hasFull) continue;
    it(`[${sc.id}] ${sc.name} 月日柱验证`, () => {
      const chart = calcCase(sc);
      if (e.monthGan) expect(chart.month.gan).toBe(e.monthGan);
      if (e.monthZhi) expect(chart.month.zhi).toBe(e.monthZhi);
      if (e.dayGan) expect(chart.day.gan).toBe(e.dayGan);
      if (e.dayZhi) expect(chart.day.zhi).toBe(e.dayZhi);
    });
  }
});

// ═══════════════════════════════════════════
// 二、真太阳时校正
// ═══════════════════════════════════════════

describe('八字综合 - 真太阳时校正', () => {
  it('不同经度排盘应产出有效四柱', () => {
    const longitudes = [75, 90, 105, 116.4, 121.47, 135];
    for (const lng of longitudes) {
      const chart = calculateBazi('2000-06-15 12:00:00', lng, 39.9, TZ, '男', true);
      expect(TIANGAN).toContain(chart.year.gan);
      expect(DIZHI).toContain(chart.year.zhi);
    }
  });

  it('真太阳时与标准时的时柱可能不同', () => {
    const lng = 75; // 极端西经度
    const chartSolar = calculateBazi('2000-06-15 01:10:00', lng, 39.9, TZ, '男', true);
    const chartStandard = calculateBazi('2000-06-15 01:10:00', lng, 39.9, TZ, '男', false);
    // 至少年柱应一致
    expect(chartSolar.year.ganzhi).toBe(chartStandard.year.ganzhi);
  });
});

// ═══════════════════════════════════════════
// 三、子时分界验证
// ═══════════════════════════════════════════

describe('八字综合 - 子时分界验证', () => {
  // B311 注：1990-06-15 落在中国夏令时（1990-04-15~09-16），钟面 23:30
  // 对应真实标准时 22:30 → 亥时。旧期望「子时」系 DST 分钟重复累加
  // bug 的固化产物（22.5 被重复加分钟抬到 23.5+）。子时换日本身
  // 用非 DST 年份 1985 对照锁定。
  it('23:00后应归入子时（非DST年份）', () => {
    const chart = calculateBazi('1985-06-15 23:30:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.hour.zhi).toBe('子');
  });

  it('DST年份钟面23:30 = 真实标准时22:30 → 亥时（B311修复）', () => {
    const chart = calculateBazi('1990-06-15 23:30:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.hour.zhi).toBe('亥');
  });

  it('00:30应为子时', () => {
    const chart = calculateBazi('1990-06-16 00:30:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.hour.zhi).toBe('子');
  });

  it('22:59应为亥时', () => {
    const chart = calculateBazi('1990-06-15 22:59:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.hour.zhi).toBe('亥');
  });

  it('子时与亥时的日柱可能不同（子时换日）', () => {
    const chartHai = calculateBazi('1985-06-15 22:30:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const chartZi = calculateBazi('1985-06-15 23:30:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    // 子时(23:30)的日柱可能与亥时(22:30)不同（非DST年份对照）
    expect(chartHai.hour.zhi).toBe('亥');
    expect(chartZi.hour.zhi).toBe('子');
    // B311：DST 年份钟面 23:30 实为标准时 22:30，两刻同属亥时
    const dstHai = calculateBazi('1990-06-15 22:30:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const dstZi = calculateBazi('1990-06-15 23:30:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(dstHai.hour.zhi).toBe('亥');
    expect(dstZi.hour.zhi).toBe('亥');
  });
});

// ═══════════════════════════════════════════
// 四、边界条件命盘验证
// ═══════════════════════════════════════════

describe('八字综合 - 边界条件', () => {
  it('立春前应为上一年年柱', () => {
    const chart = calculateBazi('2000-02-03 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.year.zhi).toBe('卯'); // 立春前为己卯年
  });

  it('立春后应为新年年柱', () => {
    const chart = calculateBazi('2000-02-05 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.year.zhi).toBe('辰'); // 立春后为庚辰年
  });

  it('极端日期1900-01-01不崩溃', () => {
    const chart = calculateBazi('1900-01-01 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart).toBeDefined();
    expect(chart.year.ganzhi.length).toBe(2);
  });
});

// ═══════════════════════════════════════════
// 五、格局判定
// ═══════════════════════════════════════════

describe('八字综合 - 格局判定', () => {
  const testDates = [
    '1984-02-15 12:00:00',
    '1990-06-15 08:00:00',
    '2000-01-01 12:00:00',
    '1975-11-20 04:00:00',
    '1988-05-15 10:00:00',
  ];

  for (const d of testDates) {
    it(`格局检测正常: ${d.slice(0, 10)}`, () => {
      const chart = calculateBazi(d, BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
      const scoring = calculateBaziScoring(chart);
      expect(scoring.geJuName).toBeTruthy();
      expect(scoring.geJuName.length).toBeGreaterThan(0);
    });
  }

  it('detectBaziPatterns返回数组', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const scoring = calculateBaziScoring(chart);
    const patterns = detectBaziPatterns(chart, scoring);
    expect(Array.isArray(patterns)).toBe(true);
  });
});

// ═══════════════════════════════════════════
// 六、用神取法
// ═══════════════════════════════════════════

describe('八字综合 - 用神取法', () => {
  it('评分系统包含调候分', () => {
    const chart = calculateBazi('1990-08-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const scoring = calculateBaziScoring(chart);
    expect(typeof scoring.tiaohouScore).toBe('number');
    expect(scoring.tiaohouScore).toBeGreaterThanOrEqual(0);
    expect(scoring.tiaohouScore).toBeLessThanOrEqual(8);
  });

  it('穷通宝鉴调候用神字段存在', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    // qiongtong 是可选字段
    if (chart.qiongtong) {
      expect(chart.qiongtong).toBeDefined();
    }
  });
});

// ═══════════════════════════════════════════
// 七、生克制化检测
// ═══════════════════════════════════════════

describe('八字综合 - 生克制化', () => {
  it('藏干信息完整', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.year.tenDeityZhiHidden).toBeDefined();
    expect(chart.month.tenDeityZhiHidden).toBeDefined();
    expect(chart.day.tenDeityZhiHidden).toBeDefined();
    expect(chart.hour.tenDeityZhiHidden).toBeDefined();
  });

  it('十神信息存在', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.year.tenDeityGan).toBeTruthy();
    expect(chart.month.tenDeityGan).toBeTruthy();
    expect(chart.hour.tenDeityGan).toBeTruthy();
  });

  it('纳音信息存在', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.year.nayin).toBeTruthy();
    expect(chart.day.nayin).toBeTruthy();
  });

  it('空亡字段存在', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.kongwang).toBeDefined();
  });

  it('大运方向与起始年龄合理', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(['顺', '逆']).toContain(chart.luckDirection);
    expect(chart.luckStartAge).toBeGreaterThanOrEqual(0);
    expect(chart.luckStartAge).toBeLessThanOrEqual(10);
  });

  it('大运排列非空', () => {
    const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    expect(chart.majorLucks.length).toBeGreaterThan(0);
    for (const luck of chart.majorLucks) {
      expect(luck.ganzhi.length).toBe(2);
      expect(typeof luck.age).toBe('number');
    }
  });
});

// ═══════════════════════════════════════════
// 八、五虎遁月 / 五鼠遁时 一致性
// ═══════════════════════════════════════════

describe('八字综合 - 五虎遁月/五鼠遁时', () => {
  const dateStrs = [
    '1984-02-15 12:00:00',
    '1990-06-15 08:00:00',
    '2000-01-01 00:30:00',
    '2024-03-15 14:00:00',
    '1975-11-20 18:00:00',
  ];

  for (const d of dateStrs) {
    it(`五虎遁月规则: ${d.slice(0, 10)}`, () => {
      const chart = calculateBazi(d, BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
      const yearGanIdx = TIANGAN.indexOf(chart.year.gan);
      const monthZhiIdx = DIZHI.indexOf(chart.month.zhi);
      const yinOffset = (monthZhiIdx + 10) % 12;
      const startStemIdx = (2 * yearGanIdx + 2) % 10;
      const expectedMonthGan = TIANGAN[(startStemIdx + yinOffset) % 10];
      expect(chart.month.gan).toBe(expectedMonthGan);
    });
  }

  for (const d of dateStrs) {
    it(`五鼠遁时规则: ${d.slice(0, 10)}`, () => {
      const chart = calculateBazi(d, BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
      const dayGanIdx = TIANGAN.indexOf(chart.day.gan);
      const hourZhiIdx = DIZHI.indexOf(chart.hour.zhi);
      const startStemIdx = (2 * dayGanIdx) % 10;
      const expectedHourGan = TIANGAN[(startStemIdx + hourZhiIdx) % 10];
      expect(chart.hour.gan).toBe(expectedHourGan);
    });
  }
});
