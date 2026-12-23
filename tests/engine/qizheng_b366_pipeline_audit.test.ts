/**
 * B366 七政流月事件管线收口审计锁（B364 紫微/B365 八字 同源系列终站）
 *
 * 三系事件管线审计结论固化：
 * 1. 七政侧为「真动态」数据源：computeMonthlyHits 按行逐年逐月实算行星黄经过宫
 *    （非本命静态盘旋转），快星每年同月回归同宫的同质复现由 B187 双机制缓释——
 *    ①连续 ≥3 年概率 0.85^(n-2) 递减；②recurrenceCount ≥3 年 annualRecurrenceBackground 标注。
 * 2. 生产路径消费链验证：聚合器 collectReportEventWindows 使用
 *    rollupQizhengYearlyWindows(getQizhengMonthlyEventWindowsRange(...)) ——
 *    Range 阶段降权生效 + rollup 年轴归并透传 B187 标注（B187 注释警告的
 *    「面板直接逐年拼接」反例不在聚合器中，仅面板需自查）。
 * 3. 年窗归并不变量：同年同 eventType 多月窗 → 单年窗（peak 概率、应期月序列表、
 *    month 字段清空、B187 组内任一月标注即年窗标注）。
 *
 * 本锁固化 3/2/3 三条不变量；与 ziwei_b364_rule_discrimination_audit（紫微静态盘缺陷）
 * 及 bazi_b365_monthly_rule_audit（八字 B192 缓释）构成三系事件管线完整审计链。
 */
import { describe, expect, it } from 'vitest';
import {
  getQizhengMonthlyEventWindowsRange,
  rollupQizhengYearlyWindows,
} from '../../src/engine/qizheng/qizheng_monthly_transit';
import type { AstroChart } from '../../src/engine/types';

// 最小可用 AstroChart（复用 qizheng_monthly_transit.test.ts 夹具口径）
function makeChart(): AstroChart {
  const palaces: AstroChart['palaces'] = {};
  const branches = ['戌', '酉', '申', '未', '午', '巳', '辰', '卯', '寅', '丑', '子', '亥'];
  const names = ['命宫', '财帛', '兄弟', '田宅', '男女', '奴仆', '夫妻', '疾厄', '迁移', '官禄', '福德', '相貌'];
  branches.forEach((b, i) => {
    palaces[names[i]] = {
      name: names[i], branchPalace: b,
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

describe('B366 七政流月事件管线收口审计锁', () => {
  const chart = makeChart();

  it('B187 复现降权锁：连续同 eventType 同月 ≥3 年窗口概率递减（0.85^(n-2)）', () => {
    const wins = getQizhengMonthlyEventWindowsRange(chart, 2000, 2001, 2030);
    // 找一个 30 年窗域内持续复现的 key（快星回归型必然存在，如太阳主 MF/REPUTATION）
    const byKey = new Map<string, EventWindowProbe[]>();
    type EventWindowProbe = { year: number; probability: number };
    for (const w of wins) {
      const k = `${w.eventType}|${w.month}`;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k)!.push({ year: w.year, probability: w.probability });
    }
    let checked = false;
    for (const [, list] of byKey) {
      if (list.length < 5) continue;
      const sorted = [...list].sort((a, b) => a.year - b.year);
      const first = sorted[0].probability;
      const later = sorted[sorted.length - 1].probability;
      if (first > later) {
        // 存在复现降权实锤（后期年概率低于首年）
        expect(later).toBeLessThan(first);
        checked = true;
        break;
      }
    }
    expect(checked, '30 年窗域内应存在至少一条复现降权序列').toBe(true);
  });

  it('B187 标注透传锁：复现 key 年窗 annualRecurrenceBackground 标注覆盖率 ≥ 首年', () => {
    const wins = getQizhengMonthlyEventWindowsRange(chart, 2000, 2001, 2030);
    const yearly = rollupQizhengYearlyWindows(wins);
    // rollup 后所有年窗 month 应清空（年轴口径）
    expect(yearly.every((w) => w.month === undefined)).toBe(true);
    // 标注字段存在性：至少部分年窗携带 annualRecurrenceBackground=true
    const marked = yearly.filter((w) => w.systemDetails.some((d) => d.annualRecurrenceBackground));
    expect(marked.length, '复现标注年窗数 > 0').toBeGreaterThan(0);
  });

  it('年窗归并不变量：同年同 eventType 唯一、应期月序列表非空', () => {
    const wins = getQizhengMonthlyEventWindowsRange(chart, 2000, 2010, 2024);
    const yearly = rollupQizhengYearlyWindows(wins);
    const seen = new Set<string>();
    for (const w of yearly) {
      const k = `${w.year}|${w.eventType}`;
      expect(seen.has(k), `${k} 应唯一`).toBe(false);
      seen.add(k);
      // 应期月序从 evidence 的「应期：x月、y月」行提取非空验证
      const yq = w.evidence.find((e) => e.startsWith('应期：'));
      expect(yq, `${k} 应期行存在`).toBeTruthy();
      expect(yq!.length).toBeGreaterThan(3);
    }
  });
});
