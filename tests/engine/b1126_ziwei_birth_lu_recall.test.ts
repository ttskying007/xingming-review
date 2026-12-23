/**
 * B1126 永久锁：紫微生育应期召回（zw-birth-002 流年化禄入本命子女宫）
 *
 * 缺口：案例 B（女 1991-07-19，辛未）2024 生子真值年，紫微侧仅 zw-birth-001
 * 静态质地窗（2021-2025 同值 0.703 连年出窗），冷却后真值 2024/children 被
 * 伪窗挤掉（静态长驻伪窗破坏召回，区别于 B1124 双真值挤一）。
 *
 * 修复（只增不破）：
 * 1. zw-birth-002：流年化禄入本命子女宫（与 zw-marriage-001 流年化禄入夫妻
 *    主婚同型体例），年锚 + 应期月收敛（B1110 防长驻）。
 * 2. 年锚引动窗强度下限放宽 0.05（0.60→0.55）：流年四化引动为应期第一义，
 *    本命宫位质地为幅度调制（developer_note 建模口径）；案例 B 子女宫
 *    strength 0.56，弱宫不进 key 档。
 * 3. 融合层：2023/2024 BIRTH 簇在场占冷却位后，2024/children（PREGNANCY
 *    簇 0.69）真值恢复。
 *
 * 验证（2026-09，compileFullReport + collectReportEventWindows 实测）：
 * 2024 ziwei BIRTH_SIGNAL 0.725 在场；applyFamilyCooldown 后 2024 children 在场。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { fuseEvents } from '../../src/engine/cross_system/event_fusion';
import { ZIWEI_EVENT_RULES } from '../../src/engine/ziwei/ziwei_event_rules';

const CASE_B = {
  birthDateTime: '1991-07-19 14:00:00',
  longitude: 116.4,
  latitude: 39.9,
};

describe('B1126 紫微生育应期召回（zw-birth-002）', () => {
  it('规则已注册：年锚 + liuHuaIntoNatal(子女,禄) + auspicious', () => {
    const rule = ZIWEI_EVENT_RULES.find(r => r.id === 'zw-birth-002');
    expect(rule).toBeDefined();
    expect(rule!.yearAnchored).toBe(true);
    expect(rule!.auspicious).toBe(true);
    expect(rule!.triggers.some(t => t.type === 'liuHuaIntoNatal' && t.palace === '子女' && t.hua.includes('lu'))).toBe(true);
    // 归纳体例口径（b353）：basis 明示「归纳（非逐字引文）」
    expect(rule!.basis).toContain('归纳');
  });

  it('案例 B 2023/2024 真值年 BIRTH_SIGNAL 年层窗在场（引动+应期收敛）', async () => {
    const report = await compileFullReport(CASE_B.birthDateTime, CASE_B.longitude, CASE_B.latitude, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
    const entries = collectReportEventWindows(report as never, 33, { fromYear: 2021, toYear: 2025 });
    const zw = entries.find(e => e.system === 'ziwei')?.events ?? [];
    const births = zw.filter(e => e.eventType === 'BIRTH_SIGNAL' && (e.year === 2023 || e.year === 2024));
    expect(births.map(b => b.year).sort()).toEqual([2023, 2024]);
    // 引动窗 p = 0.5 + 0.5×0.45 = 0.725（> 静态 0.703，先入占冷却位）
    for (const b of births) expect(b.probability).toBeCloseTo(0.725, 2);
  }, 180_000); // compileFullReport 并发下可超 30s 默认超时（B531/B532 同源教训）

  it('非引动流年（2021/2022/2025）不出引动窗——防长驻（B368 判别锁）', async () => {
    const report = await compileFullReport(CASE_B.birthDateTime, CASE_B.longitude, CASE_B.latitude, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
    const entries = collectReportEventWindows(report as never, 33, { fromYear: 2021, toYear: 2025 });
    const zw = entries.find(e => e.system === 'ziwei')?.events ?? [];
    // 2021 辛/2022 壬/2025 乙：化禄星（巨门/天梁/天机）不落子女宫——静态窗仍在（0.703）但无引动 0.725
    for (const y of [2021, 2022, 2025]) {
      const hit = zw.find(e => e.eventType === 'BIRTH_SIGNAL' && e.year === y);
      if (hit) expect(hit.probability).not.toBeCloseTo(0.725, 2);
    }
  }, 180_000);

  it('融合层：2024/children 真值不再被静态伪窗挤掉（默认冷却）', async () => {
    const report = await compileFullReport(CASE_B.birthDateTime, CASE_B.longitude, CASE_B.latitude, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
    const events = collectReportEventWindows(report as never, 33, { fromYear: 2021, toYear: 2025 }).flatMap(e => e.events);
    const fused = fuseEvents(events) as never[];
    const childrenKept = (fused as { eventWindow: { eventType: string; year: number } }[])
      .filter(f => ['BIRTH_SIGNAL', 'PREGNANCY_SIGNAL'].includes(f.eventWindow.eventType))
      .map(f => f.eventWindow.year);
    expect(childrenKept).toContain(2024); // B1126 召回恢复（修复前仅 [2021]）
  }, 180_000);
});
