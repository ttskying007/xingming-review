/**
 * 20个标准算例库 — 基准命盘 + 预期输出快照
 * 用于回归测试和多引擎一致性校验
 */

export interface StandardCase {
  id: string;
  name: string;
  description: string;
  birthData: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    gender: 'male' | 'female';
    longitude?: number;
    latitude?: number;
    city?: string;
  };
  /** 日期时间字符串 (YYYY-MM-DD HH:MM:SS)，供 calculateBazi 使用 */
  dateTimeStr: string;
  /** 时区 */
  timeZone: string;
  expected: {
    bazi?: {
      yearGan?: string; yearZhi?: string;
      monthGan?: string; monthZhi?: string;
      dayGan?: string; dayZhi?: string;
      hourGan?: string; hourZhi?: string;
    };
    ziwei?: {
      mingGong?: number;
      shenGong?: number;
      wuxingJu?: number;
    };
    huangji?: {
      natalGua?: string;
    };
  };
}

// ============================================================
// A. 5个经典历史人物命盘
// ============================================================

export const HISTORICAL_CASES: StandardCase[] = [
  {
    id: 'hist-mao',
    name: '毛泽东',
    description: '1893年12月26日辰时，八字：癸巳 甲子 丁酉 甲辰',
    birthData: { year: 1893, month: 12, day: 26, hour: 8, minute: 0, gender: 'male', longitude: 112.94, latitude: 28.23, city: '韶山' },
    dateTimeStr: '1893-12-26 08:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '癸', yearZhi: '巳', monthGan: '甲', monthZhi: '子', dayGan: '丁', dayZhi: '酉', hourGan: '甲', hourZhi: '辰' },
    },
  },
  {
    id: 'hist-chiang',
    name: '蒋介石',
    description: '1887年10月31日辰时',
    birthData: { year: 1887, month: 10, day: 31, hour: 8, minute: 0, gender: 'male', longitude: 121.55, latitude: 29.87, city: '奉化' },
    dateTimeStr: '1887-10-31 08:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '丁', yearZhi: '亥' },
    },
  },
  {
    id: 'hist-zhou',
    name: '周恩来',
    description: '1898年3月5日午时',
    birthData: { year: 1898, month: 3, day: 5, hour: 12, minute: 0, gender: 'male', longitude: 119.97, latitude: 31.81, city: '淮安' },
    dateTimeStr: '1898-03-05 12:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '戊', yearZhi: '戌' },
    },
  },
  {
    id: 'hist-deng',
    name: '邓小平',
    description: '1904年8月22日午时（时辰取午时代表性）',
    birthData: { year: 1904, month: 8, day: 22, hour: 12, minute: 0, gender: 'male', longitude: 106.55, latitude: 30.47, city: '广安' },
    dateTimeStr: '1904-08-22 12:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '甲', yearZhi: '辰' },
    },
  },
  {
    id: 'hist-sun',
    name: '孙中山',
    description: '1866年11月12日寅时',
    birthData: { year: 1866, month: 11, day: 12, hour: 4, minute: 0, gender: 'male', longitude: 113.38, latitude: 22.55, city: '翠亨村' },
    dateTimeStr: '1866-11-12 04:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '丙', yearZhi: '寅' },
    },
  },
];

// ============================================================
// B. 5个边界条件命盘
// ============================================================

export const BOUNDARY_CASES: StandardCase[] = [
  {
    id: 'boundary-zi-hour',
    name: '子时交界(23:00后)',
    // B311 注：1990-06-15 落在中国夏令时（04-15~09-16），钟面 23:30 对应
    // 真实标准时 22:30 → 亥时；旧期望「子」系 DST 分钟重复累加 bug 固化
    description: 'DST年份23:30钟面=标准时22:30，验证夏令时校正后时辰',
    birthData: { year: 1990, month: 6, day: 15, hour: 23, minute: 30, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '1990-06-15 23:30:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { hourZhi: '亥' },
    },
  },
  {
    id: 'boundary-wu-hour',
    name: '午时边界(12:00)',
    description: '12:00整出生，验证午时边界',
    birthData: { year: 1990, month: 6, day: 15, hour: 12, minute: 0, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '1990-06-15 12:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { hourZhi: '午' },
    },
  },
  {
    id: 'boundary-lichun',
    name: '立春交界(2月4日前后)',
    description: '2月3日出生，年柱应为上一年',
    birthData: { year: 2000, month: 2, day: 3, hour: 12, minute: 0, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '2000-02-03 12:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '己', yearZhi: '卯' }, // 立春前仍为己卯年
    },
  },
  {
    id: 'boundary-extreme-east',
    name: '极端经度(东经135度)',
    description: '日本时区出生的华人命盘',
    birthData: { year: 1995, month: 5, day: 20, hour: 14, minute: 0, gender: 'male', longitude: 135.0, latitude: 35.0, city: '大阪' },
    dateTimeStr: '1995-05-20 14:00:00',
    timeZone: 'Asia/Tokyo',
    expected: {
      bazi: { yearGan: '乙', yearZhi: '亥' },
    },
  },
  {
    id: 'boundary-extreme-date',
    name: '极端日期(1900-01-01)',
    description: '百年边界的极端日期',
    birthData: { year: 1900, month: 1, day: 1, hour: 12, minute: 0, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '1900-01-01 12:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '己', yearZhi: '亥' }, // 1900-01-01 在立春前，为己亥年
    },
  },
];

// ============================================================
// C. 5个多引擎一致性命盘
// ============================================================

export const CROSS_ENGINE_CASES: StandardCase[] = [
  {
    id: 'cross-01',
    name: '常规命盘A',
    description: '1984年立春后出生（甲子年）— 多引擎基础一致性',
    birthData: { year: 1984, month: 2, day: 15, hour: 0, minute: 30, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '1984-02-15 00:30:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '甲', yearZhi: '子' },
    },
  },
  {
    id: 'cross-02',
    name: '常规命盘B',
    description: '1990年午时出生 — 庚午年',
    birthData: { year: 1990, month: 8, day: 10, hour: 12, minute: 0, gender: 'male', longitude: 121.47, latitude: 31.23, city: '上海' },
    dateTimeStr: '1990-08-10 12:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '庚', yearZhi: '午' },
    },
  },
  {
    id: 'cross-03',
    name: '常规命盘C',
    description: '2000年巳时出生 — 庚辰年',
    birthData: { year: 2000, month: 6, day: 15, hour: 10, minute: 0, gender: 'female', longitude: 113.26, latitude: 23.13, city: '广州' },
    dateTimeStr: '2000-06-15 10:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '庚', yearZhi: '辰' },
    },
  },
  {
    id: 'cross-04',
    name: '常规命盘D',
    description: '1975年酉时出生 — 乙卯年',
    birthData: { year: 1975, month: 11, day: 20, hour: 18, minute: 0, gender: 'male', longitude: 104.07, latitude: 30.67, city: '成都' },
    dateTimeStr: '1975-11-20 18:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '乙', yearZhi: '卯' },
    },
  },
  {
    id: 'cross-05',
    name: '常规命盘E',
    description: '2024年辰时出生 — 甲辰年',
    birthData: { year: 2024, month: 3, day: 15, hour: 8, minute: 0, gender: 'female', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '2024-03-15 08:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '甲', yearZhi: '辰' },
    },
  },
];

// ============================================================
// D. 5个特殊配置命盘
// ============================================================

export const SPECIAL_CASES: StandardCase[] = [
  {
    id: 'special-female',
    name: '女命格局',
    description: '女命，验证女命专用格局与大运逆排',
    birthData: { year: 1988, month: 5, day: 15, hour: 10, minute: 0, gender: 'female', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '1988-05-15 10:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '戊', yearZhi: '辰' },
    },
  },
  {
    id: 'special-leap-month',
    name: '闰月出生',
    description: '2020年闰四月十五出生',
    birthData: { year: 2020, month: 6, day: 5, hour: 14, minute: 0, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '2020-06-05 14:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '庚', yearZhi: '子' },
    },
  },
  {
    id: 'special-overseas',
    name: '海外时区(纽约)',
    description: '西经74度纽约出生',
    birthData: { year: 1992, month: 9, day: 10, hour: 22, minute: 0, gender: 'male', longitude: -74.0, latitude: 40.71, city: 'New York' },
    dateTimeStr: '1992-09-10 22:00:00',
    timeZone: 'America/New_York',
    expected: {
      bazi: { yearGan: '壬', yearZhi: '申' },
    },
  },
  {
    id: 'special-dst',
    name: '夏令时期间出生',
    description: '1988年7月夏令时期间',
    birthData: { year: 1988, month: 7, day: 20, hour: 14, minute: 0, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '1988-07-20 14:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '戊', yearZhi: '辰' },
    },
  },
  {
    id: 'special-extreme',
    name: '从格/化格极端',
    description: '极端从弱格局 — 满盘克泄',
    birthData: { year: 1984, month: 5, day: 20, hour: 10, minute: 0, gender: 'male', longitude: 116.4, latitude: 39.9, city: '北京' },
    dateTimeStr: '1984-05-20 10:00:00',
    timeZone: 'Asia/Shanghai',
    expected: {
      bazi: { yearGan: '甲', yearZhi: '子' },
    },
  },
];

// ============================================================
// 导出全部20个标准算例
// ============================================================

export const ALL_STANDARD_CASES: StandardCase[] = [
  ...HISTORICAL_CASES,
  ...BOUNDARY_CASES,
  ...CROSS_ENGINE_CASES,
  ...SPECIAL_CASES,
];
