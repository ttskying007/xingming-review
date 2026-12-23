/**
 * B1123 永久测试：紫微迁移域召回缺口修复——starCombo 触发器 + zw-migrate-003
 *
 * 缺口归因（B1123 探针）：案例 A（男 1984-12-10 10:00，甲子）迁移宫在子，
 * 天马（年支子→安寅）与禄存同守财帛宫——zw-migrate-001 条件①「流月迁移宫
 * 有天马」永不满足，迁移域动态规则 5/5 真值年全缺（真值：2006/2009/2010/
 * 2011/2014 五次跳槽换地，此前仅七政 5/5、八字 2/5 召回）。
 *
 * 修复（红线 4 有据实装，B1123b 返工定稿）：
 * - 新增 ZiweiEventTrigger 'starCombo'（stars 全部同守本命一宫，盘面级组合）
 *   与 'liuHuaAspect'（流年化禄星飞入/冲照 stars 同守宫）；
 * - 新规则 zw-migrate-003「禄马交驰 + 流年化禄引动」：《全书》天马注解
 *   「喜与禄存…同守或会照为佳」+「武曲迁移巨商高贾」；引动取流年四化引动
 *   本命格局宫位通则（B368 迭并同型），应期月收敛为流月命宫行至禄马宫或
 *   化禄落宫（B1110 防长驻：首版无流月选择性致 12/12 月长驻窗，已返工）。
 *
 * 修复后探针：紫微迁移召回 0/5 → 1/5（2014 甲年廉贞化禄冲照禄马宫财帛寅，
 * 年带 ~8 年/禄马同守盘 ≤ B364 年锚锁 12）；2006/2009/2010/2011 现状缺
 * （各年化禄落宫均非禄马宫同/冲照——如 2009 己武曲化禄在子非寅/申）。
 * 三系融合层互补：七政 5/5 保底。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event.ts';
import { evaluateRule } from '../../src/engine/ziwei/ziwei_event_rules.ts';

function caseAChart() {
  return calculateZiweiChart({ lunarYear: 1984, lunarMonth: 10, lunarDay: 19, hour: 5, yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe' }) as never;
}
function caseAMigrationWins(year: number): Array<{ eventType: string; probability: number }> {
  const chart = caseAChart();
  const rep = buildZiweiMonthlyEvents(chart, year) as never;
  return (ziweiReportToEventWindows(rep, 1984, chart) as Array<{ eventType: string; probability: number }>)
    .filter((w) => w.eventType === 'MIGRATION_EVENT');
}

describe('B1123 紫微迁移域召回修复（禄马交驰）', () => {
  it('starCombo：案例A 禄存天马同守财帛（寅）→ 触发；无禄马同守盘不触发', () => {
    const chart = caseAChart() as never as Parameters<typeof evaluateRule>[1]['chart'];
    const hit = evaluateRule(
      { id: 't', eventType: 'MIGRATION_EVENT', domain: 'migration', name: 't', baseProb: 0.45, triggers: [{ type: 'starCombo', stars: ['禄存', '天马'] }], conditionText: '', basis: '', auspicious: true } as never,
      { chart, liunianGan: '甲', birthYear: 1984, year: 2014, month: 1 } as never,
    );
    expect(hit.hit).toBe(true);
    expect(hit.evidence.some((e: string) => /财帛/.test(e))).toBe(true);
  });

  it('liuHuaAspect：2014 甲年廉贞化禄（福德申）冲照禄马宫（财帛寅）→ 月窗在场', () => {
    const wins = caseAMigrationWins(2014);
    expect(wins.length).toBeGreaterThan(0);
    expect(wins[0]!.probability).toBeGreaterThan(0.5);
  });

  it('现状锁：2006/2009/2010/2011 化禄落宫均非禄马宫同/冲照（七政 5/5 保底）', () => {
    expect(caseAMigrationWins(2006).length).toBe(0);
    expect(caseAMigrationWins(2009).length).toBe(0);
    expect(caseAMigrationWins(2010).length).toBe(0);
    expect(caseAMigrationWins(2011).length).toBe(0);
  });

  it('防长驻锁（B1110）：禄马同守盘非引动年无月窗（案例A 2015 乙年化禄天机卯）', () => {
    expect(caseAMigrationWins(2015).length).toBe(0);
  });
});
