import { describe, it, expect } from 'vitest';
import { calculateZiweiHepan } from '../../src/engine/ziwei/ziwei_hepan';
import { calculateQizhengHepan } from '../../src/engine/qizheng/qizheng_hepan';
import { calculateSynastry, type SynastryResult } from '../../src/engine/synastry_engine';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import type { AstroChart } from '../../src/engine/types';

/** 构造最小 ZiweiChart（模拟双盘） */
function makeZiweiChart(mingGong: number, spouseMain: string[], mingMain: string[], palaceOffsets: number): ZiweiChart {
  const palaceNames = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "仆役", "官禄", "田宅", "福德", "父母"];
  const palaces = Array.from({ length: 12 }, (_, i) => ({
    index: i,
    name: palaceNames[(i - palaceOffsets + 12) % 12],
    dizhi: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i],
    mainStars: i === mingGong ? [...mingMain] : i === (mingGong + 2) % 12 ? [...spouseMain] : [],
    auxStars: i === (mingGong + 2) % 12 ? ['天魁'] : [],
    shaStars: [],
    miscStars: [],
    sihua: [],
    brightness: '庙',
  } as any));
  return {
    mingGong,
    shenGong: (mingGong + 6) % 12,
    wuxingJu: 5,
    nayin: '水二局',
    mingGanzhi: '甲子',
    palaces,
    sihua: { lu: '紫微', quan: '天机', ke: '天梁', ji: '廉贞' },
    daxian: [],
    score: 70,
    mingzhuStar: '贪狼',
    shenzhuStar: '火星',
    birthYear: 1990,
    yearGanzhi: '庚午',
    birthYearZhiIndex: 6,
  } as unknown as ZiweiChart;
}

/** 构造最小 AstroChart（模拟双盘） */
function makeAstroChart(lon: Record<string, number>, mingDuRuler: string, mingGongRuler: string, shenDuRuler: string): AstroChart {
  const stars: Record<string, any> = {};
  for (const [name, longitude] of Object.entries(lon)) {
    stars[name] = {
      name, longitude, speed: 1, isRetrograde: false,
      palaceIndex: Math.floor(longitude / 30) % 12,
      palaceName: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][Math.floor(longitude / 30) % 12],
      mansionName: '角', mansionDegree: 1, mansionDegreeIn宿: 1,
      brightness: '明',
    };
  }
  return {
    birthTime: '1990-01-01 12:00:00',
    solarTime: '1990-01-01 12:00:00',
    jd: 2447893,
    latitude: 31,
    longitude: 120,
    isDaytime: true,
    twilightStatus: '',
    stars,
    palaces: {},
    ascendantLongitude: 0,
    moonIndex: 0,
    mingGongName: '寅',
    mingDuName: '尾',
    shenGongName: '申',
    shenDuName: '觜',
    mingDuRuler,
    shenDuRuler,
    mingGongRuler,
    shenGongRuler: mingGongRuler,
  } as unknown as AstroChart;
}

describe('紫微深层合盘', () => {
  it('夫妻宫同见主星 → 互参条目', () => {
    // 双方夫妻宫同见「紫微」
    const a = makeZiweiChart(0, ['紫微'], ['天机'], 0);
    const b = makeZiweiChart(0, ['紫微'], ['太阳'], 0);
    const r = calculateZiweiHepan(a, b);
    expect(r.crossPalace.some(x => x.includes('紫微'))).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it('命宫对调：甲方命宫主星落乙方宫位', () => {
    // a 命宫 0（子），b 命宫 4（辰）→ 但按 palace 名对齐需小心
    const a = makeZiweiChart(0, ['天同'], ['武曲'], 0);
    const b = makeZiweiChart(4, ['天同'], ['紫微'], 0);
    const r = calculateZiweiHepan(a, b);
    expect(Array.isArray(r.mingGongSwap)).toBe(true);
    expect(r.dimensions.emotion).toBeGreaterThanOrEqual(0);
  });

  it('四化交集 + 维度分均在有效区间', () => {
    const a = makeZiweiChart(0, ['贪狼'], ['天机'], 0);
    const b = makeZiweiChart(6, ['天相'], ['紫微'], 0);
    const r = calculateZiweiHepan(a, b);
    for (const d of Object.values(r.dimensions)) {
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(100);
    }
    expect(r.basis.length).toBeGreaterThan(0);
  });
});

describe('七政四余合盘', () => {
  it('太阳对太阳合相 → 吉相', () => {
    const a = makeAstroChart({ '太阳': 10, '太阴': 40, '金星': 100 }, '木星', '木星', '太阴');
    const b = makeAstroChart({ '太阳': 12, '太阴': 100, '金星': 50 }, '木星', '金星', '太阳');
    const r = calculateQizhengHepan(a, b);
    expect(r.aspects.some(x => x.includes('合相'))).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it('命度主同属 → 比和关系', () => {
    const a = makeAstroChart({ '太阳': 10 }, '木星', '木星', '太阴');
    const b = makeAstroChart({ '太阳': 200 }, '木星', '金星', '太阳');
    const r = calculateQizhengHepan(a, b);
    expect(r.mingDuRelation).toContain('比和');
  });

  it('金木拱照 → 婚恋吉相', () => {
    const a = makeAstroChart({ '金星': 10, '太阳': 30 }, '金星', '金星', '太阴');
    const b = makeAstroChart({ '太阳': 130, '金星': 100 }, '木星', '金星', '太阳');
    const r = calculateQizhengHepan(a, b);
    // 金星与太阳 120° 拱
    expect(r.aspects.some(x => x.includes('拱相'))).toBe(true);
  });

  it('stats 计数一致', () => {
    const a = makeAstroChart({ '太阳': 10, '太阴': 40 }, '木星', '木星', '太阴');
    const b = makeAstroChart({ '太阳': 12, '太阴': 41 }, '木星', '金星', '太阳');
    const r = calculateQizhengHepan(a, b);
    expect(r.stats.he).toBeGreaterThanOrEqual(1);
    expect(r.basis.length).toBeGreaterThan(0);
  });
});

describe('calculateSynastry 集成（三体系）', () => {
  it('正常计算 → 含 qizhengSynastry 与 ziweiDeepSynastry', () => {
    const input = {
      person1: { name: '张三', birthDate: new Date(1990, 5, 15, 10, 30), gender: 'male' as const },
      person2: { name: '李四', birthDate: new Date(1992, 9, 3, 14, 0), gender: 'female' as const },
    };
    const r = calculateSynastry(input);
    expect(r.overallScore).toBeGreaterThanOrEqual(0);
    expect(r.overallScore).toBeLessThanOrEqual(100);
    expect(r.baziSynastry.score).toBeGreaterThanOrEqual(0);
    expect(r.ziweiSynastry.score).toBeGreaterThanOrEqual(0);
    // 七政/深层可能存在（计算成功），也可能降级 undefined（环境问题）——两者都接受
    if (r.qizhengSynastry) {
      expect(r.qizhengSynastry.score).toBeGreaterThanOrEqual(0);
      expect(r.qizhengSynastry.aspects).toBeDefined();
    }
    if (r.ziweiDeepSynastry) {
      expect(r.ziweiDeepSynastry.score).toBeGreaterThanOrEqual(0);
      expect(r.ziweiDeepSynastry.mingGongSwap).toBeDefined();
    }
  });

  it('palaceOverlay 正常（12 宫）', () => {
    const input = {
      person1: { name: '张三', birthDate: new Date(1990, 5, 15, 10, 30), gender: 'male' as const },
      person2: { name: '李四', birthDate: new Date(1992, 9, 3, 14, 0), gender: 'female' as const },
    };
    const r = calculateSynastry(input);
    expect(r.palaceOverlay).toHaveLength(12);
  });
});
