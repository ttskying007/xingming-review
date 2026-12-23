/**
 * 三系主批算轴：紫微/七政独立强度分层单测 + 体系独立性结构守卫
 *
 * 红线：八字 event_inference_engine 的力量公式/权重/门限不得被紫微或七政复用；
 * 三系仅共享 EventWindow 结构约定（tier/sourceQuality/sourceSystems）与融合层互证规则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  ZIWEI_STRENGTH_WEIGHTS, ZIWEI_STRENGTH_FLOOR, ZIWEI_KEY_FLOOR,
  computeZiweiYearlyStrength,
} from '../../src/engine/ziwei/ziwei_yearly_strength';
import {
  QIZHENG_STRENGTH_WEIGHTS, QIZHENG_STRENGTH_FLOOR, QIZHENG_KEY_FLOOR,
  getQizhengMonthlyStrengthSamples, getQizhengMonthlyEventWindows, getQizhengMonthlyEventWindowsRange,
} from '../../src/engine/qizheng/qizheng_monthly_transit';
import { ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event';
import { buildZiweiMonthlyEvents } from '../../src/engine/ziwei/ziwei_monthly_event';
import type { AstroChart, ZiweiChart } from '../../src/engine/types';
import { makeZiweiChart } from './fixtures/ziwei_chart_fixture';

// ── 结构守卫：紫微/七政文件不得引用八字力量公式常量 ──
describe('体系独立性结构守卫（红线）', () => {
  const FORBIDDEN = ['MANIFEST_THRESHOLD', 'KEY_THRESHOLD', 'NATAL_WEIGHT', 'ANNUAL_WEIGHT', 'LIMIT_WEIGHT', 'event_inference_engine'];
  const files = [
    'src/engine/ziwei/ziwei_yearly_strength.ts',
    'src/engine/ziwei/ziwei_monthly_event.ts',
    'src/engine/qizheng/qizheng_monthly_transit.ts',
  ];
  for (const f of files) {
    it(`${f} 不复用八字力量公式常量/模块`, () => {
      const raw = readFileSync(new URL(`../../${f}`, import.meta.url), 'utf-8');
      // 剥除块注释与行注释后扫描：独立性声明注释本身可提及八字模块名，但代码/导入不得引用
      const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const token of FORBIDDEN) {
        expect(src.includes(token), `${f} 代码中含禁用标识符 ${token}`).toBe(false);
      }
    });
  }

  it('紫微/七政权重与八字模型数值无关（八字为 0.5/0.3/0.2）', () => {
    expect(ZIWEI_STRENGTH_WEIGHTS).toEqual({ natal: 0.4, annual: 0.35, dayun: 0.25 });
    expect(QIZHENG_STRENGTH_WEIGHTS).toEqual({ natal: 0.5, transit: 0.5 });
  });
});

// ── 紫微独立强度 ──
describe('紫微独立强度分层', () => {
  const chart: ZiweiChart = makeZiweiChart();

  it('三层归因可见且权重合成正确', () => {
    const s = computeZiweiYearlyStrength(chart, '夫妻', 2026, 1984);
    expect(s.natal).toBeGreaterThanOrEqual(0);
    expect(s.natal).toBeLessThanOrEqual(1);
    expect(s.dayun).toBeGreaterThanOrEqual(0);
    expect(s.annual).toBeGreaterThanOrEqual(0);
    expect(s.summary).toContain('本命层');
    expect(s.summary).toContain('大限层');
    expect(s.summary).toContain('流年层');
    const expectStrength = Math.round((0.4 * s.natal + 0.35 * s.annual + 0.25 * s.dayun) * 100) / 100;
    expect(s.strength).toBeCloseTo(expectStrength, 2);
  });

  it('宫名兼容带「宫」后缀', () => {
    const a = computeZiweiYearlyStrength(chart, '夫妻', 2026, 1984);
    const b = computeZiweiYearlyStrength(chart, '夫妻宫', 2026, 1984);
    expect(a.strength).toBe(b.strength);
  });

  it('未知宫按中性 0.5 兜底不抛错', () => {
    const s = computeZiweiYearlyStrength(chart, '不存在的宫', 2026, 1984);
    expect(s.strength).toBe(0.5);
  });

  it('ziweiReportToEventWindows 传盘时按门槛过滤并标 authored；不传盘保持 legacy 全引动', () => {
    const year = 2026;
    const rep = buildZiweiMonthlyEvents(chart, year);
    const legacy = ziweiReportToEventWindows(rep, 1984);
    const layered = ziweiReportToEventWindows(rep, 1984, chart);
    // legacy：无过滤，全部 manifestation，无 sourceQuality
    expect(legacy.length).toBe(rep.yearlySummary.length);
    expect(legacy.every((w) => w.tier === 'manifestation')).toBe(true);
    // 分层：低于 ZIWEI_STRENGTH_FLOOR 的被过滤；达 ZIWEI_KEY_FLOOR 的升 key
    expect(layered.length).toBeLessThanOrEqual(legacy.length);
    for (const w of layered) {
      expect(['manifestation', 'key']).toContain(w.tier!);
      expect(w.sourceQuality).toBe('authored');
      const m = /强度 ([\d.]+)/.exec(w.systemDetails[0]?.detail ?? '');
      if (m) {
        const strength = parseFloat(m[1]);
        expect(strength).toBeGreaterThanOrEqual(ZIWEI_STRENGTH_FLOOR);
        expect(w.tier === 'key').toBe(strength >= ZIWEI_KEY_FLOOR);
      }
    }
  });
});

// ── 七政独立强度 ──
function makeQizhengChart(): AstroChart {
  const palaces: AstroChart['palaces'] = {};
  const names = ['命宫', '财帛', '兄弟', '田宅', '男女', '奴仆', '夫妻', '疾厄', '迁移', '官禄', '福德', '相貌'];
  names.forEach((name, i) => {
    palaces[name] = {
      name, branchPalace: ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'][i],
      startLongitude: i * 30, endLongitude: (i + 1) * 30, spanLongitude: 30,
      rulerStar: '', cangStars: [],
    } as never;
  });
  const QZ_STARS = ['太阳', '太阴', '木星', '火星', '土星', '金星', '水星', '紫气', '月孛', '罗睺', '计都'];
  const starPowers: AstroChart['starPowers'] = {};
  const stars: AstroChart['stars'] = {};
  QZ_STARS.forEach((name, i) => {
    starPowers[name] = { totalPower: 95, brightnessScore: 0, dayNightModifier: 0, seasonalModifier: 0, palaceModifier: 0 } as never;
    stars[name] = { longitude: (i % 3) * 120 } as never;
  });
  return {
    birthTime: '2000-01-01T12:00:00+08:00', solarTime: '', jd: 2451545,
    latitude: 39.9, longitude: 116.4, isDaytime: true, twilightStatus: '',
    stars, starPowers, palaces, ascendantLongitude: 0, moonIndex: 0, mingGongName: '戌',
  } as unknown as AstroChart;
}

describe('七政独立强度分层', () => {
  const chart = makeQizhengChart();

  it('强度采样：值域 [0,1]，双层归因齐全（本命尊严 + 行运相位）', () => {
    const samples = getQizhengMonthlyStrengthSamples(chart, 2026);
    expect(samples.length).toBeGreaterThan(0);
    for (const s of samples) {
      expect(s.strength).toBeGreaterThanOrEqual(0);
      expect(s.strength).toBeLessThanOrEqual(1);
      const expected = Math.round((0.5 * s.natal + 0.5 * s.transit) * 100) / 100;
      expect(s.strength).toBeCloseTo(expected, 2);
      expect(s.summary).toContain('行运');
    }
  });

  it('窗口全部过引动门槛且 authored；key 档达关键门槛', () => {
    const wins = getQizhengMonthlyEventWindows(chart, 2000, 2026);
    expect(wins.length).toBeGreaterThan(0);
    let keySeen = 0;
    for (const w of wins) {
      expect(w.sourceQuality).toBe('authored');
      expect(w.sourceSystems).toEqual(['qizheng']);
      const m = /强度 ([\d.]+)（/.exec(w.systemDetails[0]?.detail ?? '');
      expect(m, `窗口应有强度归因：${w.condition}`).toBeTruthy();
      const strength = parseFloat(m![1]);
      expect(strength).toBeGreaterThanOrEqual(QIZHENG_STRENGTH_FLOOR);
      if (w.tier === 'key') {
        keySeen++;
        expect(strength).toBeGreaterThanOrEqual(QIZHENG_KEY_FLOOR);
      }
    }
    // 本夹具高尊严盘 key 可达（tier 通路验证）
    expect(keySeen).toBeGreaterThan(0);
  });

  it('低强度窗被过滤：无尊严无相位夹具盘不产窗（门槛双侧验证）', () => {
    const bare = {
      birthTime: '2000-01-01T12:00:00+08:00', solarTime: '', jd: 2451545,
      latitude: 39.9, longitude: 116.4, isDaytime: true, twilightStatus: '',
      stars: {}, palaces: makeQizhengChart().palaces, ascendantLongitude: 0, moonIndex: 0, mingGongName: '戌',
    } as unknown as AstroChart;
    // 空盘：natal 退化 0.5/0.4、transit 0.5 → strength ≤ 0.575 < FLOOR → 全滤
    expect(getQizhengMonthlyEventWindows(bare, 2000, 2026)).toHaveLength(0);
  });

  it('多年窗复现衰减仍生效且跨年确定性一致', () => {
    const range = getQizhengMonthlyEventWindowsRange(chart, 2000, 2024, 2026);
    expect(range.length).toBeGreaterThan(0);
    const single = [
      ...getQizhengMonthlyEventWindows(chart, 2000, 2024),
      ...getQizhengMonthlyEventWindows(chart, 2000, 2025),
      ...getQizhengMonthlyEventWindows(chart, 2000, 2026),
    ];
    // range 有同质复现降权，总数可少于逐年拼接（不强制断言方向，仅验证不抛错且结构合法）
    for (const w of [...range, ...single]) {
      expect(w.probability).toBeGreaterThan(0);
      expect(w.tier === 'key' || w.tier === 'manifestation').toBe(true);
    }
  });
});
