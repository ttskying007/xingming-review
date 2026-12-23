/**
 * 批次 79：紫微流月事件「事件宫所落本命宫」回归（F3 修复）
 *
 * 根因：ziweiReportToEventWindows 把规则语义宫名（如「夫妻宫」）误读本命同名宫传给
 * computeZiweiYearlyStrength——真实案例 A（男 1984-12-10 10:00，2024-12 结婚）中
 * zw-marriage-002 于流月 6 月命中（流月夫妻宫落本命交友宫，天相庙），但强度分层却
 * 评估本命夫妻宫（空宫 strength=0.45 < FLOOR 0.60）导致婚窗全灭。
 * 修复：月事件携带 natalPalace（流月事件宫所落本命宫名），强度分层优先取之。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { getFlowPalaceIndex, type ZiweiEventTriggerContext } from '../../src/engine/ziwei/ziwei_event_rules.ts';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event.ts';
import { compileFullReport } from '../../src/engine/processor.ts';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator.ts';
import type { FullXMSYReport, SystemVersionConfig } from '../../src/engine/types.ts';

/** 案例 A 男命盘（与本命报告 palace 布局逐宫一致，见 _probe_f3_chart 实测） */
function caseAChart() {
  return calculateZiweiChart({
    lunarYear: 1984, lunarMonth: 10, lunarDay: 18, hour: 5, // 农历十月十八 午时
    yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe',
  });
}

const yearGan = (year: number): string => ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'][((year - 4) % 10 + 10) % 10];
const yearZhi = (year: number): string => ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][((year - 4) % 12 + 12) % 12];

describe('批次79 流月事件宫所落本命宫（F3）', () => {
  const chart = caseAChart();

  it('月事件 natalPalace = 流月事件宫所落本命宫名（逐月逐事件核验）', () => {
    const res = buildZiweiMonthlyEvents(chart, 2024);
    let checked = 0;
    for (const m of res.months) {
      const ctx: ZiweiEventTriggerContext = { chart, liunianGan: yearGan(2024), liunianZhi: yearZhi(2024), lunarMonth: m.month, age: 41 };
      for (const ev of m.events) {
        expect(ev.natalPalace).toBeDefined();
        const semantic = ev.palace.replace(/宫$/, '');
        const landing = chart.palaces[getFlowPalaceIndex(ctx, semantic)]?.name;
        expect(ev.natalPalace).toBe(landing);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('yearlySummary 聚合 natalPalaces 且与月事件一致', () => {
    const res = buildZiweiMonthlyEvents(chart, 2024);
    for (const s of res.yearlySummary) {
      expect(Array.isArray(s.natalPalaces)).toBe(true);
      if (s.hitCount > 0) expect(s.natalPalaces.length).toBeGreaterThan(0);
    }
  });
});

describe('批次79 真实命例回归（案例 A 男命 2024 结婚年）', () => {
  it('紫微 2024 婚窗不再被强度门限压掉', () => {
    const chart = caseAChart();
    const res = buildZiweiMonthlyEvents(chart, 2024);
    const windows = ziweiReportToEventWindows(res, 1984, chart);
    const marriage = windows.filter((w) => w.eventType === 'MARRIAGE_FORMATION');
    expect(marriage.length).toBeGreaterThan(0);
    // 婚窗分层对象应为流月触发所落本命宫（交友，天相庙）而非本命夫妻宫（空宫）
    const detail = marriage[0].systemDetails?.[0]?.detail ?? '';
    expect(detail).not.toContain('空宫（空宫）');
  });

  it('端到端：compileFullReport 聚合后紫微 2024 含 MARRIAGE_FORMATION', () => {
    const CONFIG: SystemVersionConfig = {
      sourceEdition: 'XMSY_V1_GUJI',
      siyuAlgorithm: 'CONSTANT_DRIVE',
      mansionSystem: 'CLASSICAL_LIMIT',
      dayNightPrecision: false,
    };
    const report: FullXMSYReport = compileFullReport('1984-12-10T10:00:00', 116.4, 39.9, CONFIG, 'Asia/Shanghai', '男');
    const ziweiEntry = collectReportEventWindows(report, 40, { fromYear: 2024, toYear: 2024 }).find((en) => en.system === 'ziwei');
    expect(ziweiEntry).toBeDefined();
    const marriage2024 = ziweiEntry!.events.filter((e) => e.year === 2024 && e.eventType === 'MARRIAGE_FORMATION');
    expect(marriage2024.length).toBeGreaterThan(0);
  }, 60_000);
});
