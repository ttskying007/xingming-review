/**
 * B1271：紫微流年化禄入本命财帛宫召回锁（zw-wealth-006）
 *
 * 断点（案例 A 紫微单系真值复扫）：紫微 wealth 族原仅静态质地应期化窗
 * （zw-wealth-001/002，B364 慢性双峰），无流年飞化动态召回——2009（己丑，
 * 武曲化禄恰入本命财帛宫武曲坐守）紫微单系 wealth 全盲。
 * 语证：《紫微斗数全书》「权禄守财福之位，处世荣华」（docs/gj/txt/
 * ziwei_doushu_quanshu.txt 在仓逐字锚定 @80454 段【原文】部分）。
 * 实装：liuHuaIntoNatal（B1125 类型，流年化禄星落本命财帛宫，非流月旋转），
 * 应期月收敛：流月命宫行至财帛宫（B1110 防长驻）。
 * 对照标注：流年飞化语义为通行四化应用（通则延伸），非逐字「流年」原文。
 */
import { describe, it, expect } from 'vitest';
import { ZIWEI_EVENT_RULES } from '../../src/engine/ziwei/ziwei_event_rules.ts';
import { readFileSync } from 'node:fs';

describe('B1271 紫微流年化禄入财帛召回锁', () => {
  const rule = ZIWEI_EVENT_RULES.find((r) => r.id === 'zw-wealth-006');

  it('规则存在且为年锚 liuHuaIntoNatal 型（非流月旋转 flowSihuaInto）', () => {
    expect(rule).toBeDefined();
    expect(rule!.eventType).toBe('WEALTH_GAIN');
    expect(rule!.yearAnchored).toBe(true);
    expect(rule!.triggers).toHaveLength(1);
    expect(rule!.triggers[0]).toMatchObject({ type: 'liuHuaIntoNatal', palace: '财帛', hua: ['lu'] });
  });

  it('语证锚点：语料存在「权禄守财福之位，处世荣华」原文', () => {
    const t = readFileSync('docs/gj/txt/ziwei_doushu_quanshu.txt', 'utf-8');
    expect(t.includes('权禄守财福之位，处世荣华')).toBe(true);
  });

  it('诚实化：basis 归纳体例（B353 锁约定），含语证锚点与通则延伸对照标注', () => {
    expect(rule!.basis).toContain('据《紫微斗数全书》归纳（非逐字引文）');
    expect(rule!.basis).toContain('权禄守财福之位');
    expect(rule!.basis).toContain('通则延伸');
  });

  it('案例 A（甲子年生，武曲坐财帛）：2009 己丑武曲化禄入本命财帛 → 窗在场；2010 庚寅太阳化禄落子女宫 → 不误触', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const { collectReportEventWindows } = await import('../../src/engine/cross_system/report_event_aggregator');
    const report = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const zw = collectReportEventWindows(report)
      .flatMap((e: { events: unknown[] }) => e.events)
      .filter((ev: { sourceSystems?: string[] }) => (ev.sourceSystems ?? []).includes('ziwei'));
    const hit2009 = (zw as Array<{ year: number; eventType: string; systemDetails?: Array<{ ruleIds?: string[] }> }>)
      .some((ev) => ev.year === 2009 && ev.eventType === 'WEALTH_GAIN'
        && ev.systemDetails?.[0]?.ruleIds?.includes('zw-wealth-006'));
    expect(hit2009).toBe(true);
    // 2010 太阳化禄在子女宫（非财帛），liuHuaIntoNatal 不应命中
    const hit2010 = (zw as Array<{ year: number; eventType: string; systemDetails?: Array<{ ruleIds?: string[] }> }>)
      .some((ev) => ev.year === 2010 && ev.eventType === 'WEALTH_GAIN'
        && ev.systemDetails?.[0]?.ruleIds?.includes('zw-wealth-006'));
    expect(hit2010).toBe(false);
  }, 120000);
});
