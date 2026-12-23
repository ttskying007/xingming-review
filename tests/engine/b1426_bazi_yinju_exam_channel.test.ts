/**
 * B1426 永久锁：八字「岁运会印局」科甲通道实装（案例A 2002 壬午 八字 EXAM FN 补齐）。
 *
 * 审计（B1426 开局池级复扫）：科甲池六例在通用聚合轴（无显式窗）下七政 5 例真值年缺失
 * ＝B1329 寿程末 40 年轴窗口径（历史真值年在窗外，非引擎 FN，诚实登记不修）；真正缺口为
 * 案例 A 1984-12-10 10:00（甲子 丙子 戊寅 丁巳，日主戊土）真值 2002 壬午——七政✓紫微✓
 * 八字✗（全轴 49 年 EXAM 无 2002）：壬为戊之偏财（study_04 官杀通道不适用）、午非戊之
 * 文昌（申）/学堂（寅）/天乙（丑未）位（study_01/02 不适用）。
 *
 * 实装：bazi_study_05「岁运会印局」——流年支与命局支同属三合局且局五行=日主之印；
 * 半合须含中神（旺支），全合不要求。语证双源（滴天髓任氏注）：「支拱印局……云程直上，
 * 仕至尚书」（全合印局）+「至甲寅年，会火焗……恩科发榜」（月令午+流年寅=半合会局登科，
 * 机制同构）。案例A：流年午+日支寅=半合火局（含中神午），火=戊土之印 → 命中。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { STUDY_MIGRATION_EVENT_RULES } from '../../src/engine/bazi/event_rules_study_migration';
import type { BaziEventContext } from '../../src/engine/bazi/event_rule_common';

const SRC = readFileSync('src/engine/bazi/event_rules_study_migration.ts', 'utf-8');
const CORPUS = readFileSync('docs/gj/txt/ditiansui_chanwei_clean.txt', 'utf-8');

const rule = STUDY_MIGRATION_EVENT_RULES.find(r => r.id === 'bazi_study_05');
expect(rule, 'bazi_study_05 规则应已注册').toBeTruthy();

function mkCtx(over: Partial<{ yearZhi: string; dayGan: string; dayZhi: string; chartZhis: string[] }> = {}): BaziEventContext {
  const { yearZhi = '午', dayGan = '戊', dayZhi = '寅', chartZhis = ['子', '子', '寅', '巳'] } = over;
  return {
    chart: {
      year: { gan: '甲', zhi: chartZhis[0] },
      month: { gan: '丙', zhi: chartZhis[1] },
      day: { gan: dayGan, zhi: dayZhi },
      hour: { gan: '丁', zhi: chartZhis[3] },
    },
    birthYear: 1984, age: 18, year: 2002,
    yearGan: '壬', yearZhi, yearGanZhi: `壬${yearZhi}`,
    dayGan, dayZhi, sex: 'male',
  } as unknown as BaziEventContext;
}

describe('B1426 八字岁运会印局科甲通道', () => {
  it('锁1：案例A 2002 八字 EXAM TP（聚合器口径，bazi 在场）', () => {
    const rep = compileFullReport('1984-12-10 10:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男');
    const evs = collectReportEventWindows(rep as never, 60, { fromYear: 2002, toYear: 2003 })
      .flatMap(e => e.events)
      .filter((e: any) => e.eventType === 'EXAM_CERTIFICATION' && (e.sourceSystems || []).includes('bazi') && e.year === 2002);
    expect(evs.length, '案例A 2002 八字 EXAM 应在场（evidence: ' + evs.map((e: any) => (e.evidence || []).join('')).join(' | ') + '）').toBeGreaterThan(0);
  }, 120_000);

  it('锁2：判定口径——半合含中神 ✓ / 半合无中神 ✗ / 非印局五行 ✗ / 冲位异局 ✗', () => {
    const check = rule!.check;
    // 案例A 同构：戊日主（印=火），流年午+日支寅（半合含中神午）→ 命中
    expect(check(mkCtx())).toBe(true);
    // 全合：流年戌+命局含午寅 → 寅午戌全合火局
    expect(check(mkCtx({ yearZhi: '戌', chartZhis: ['子', '午', '寅', '巳'] }))).toBe(true);
    // 半合无中神：流年戌（无午）+命局寅 → 不命中
    expect(check(mkCtx({ yearZhi: '戌', chartZhis: ['子', '子', '寅', '巳'] }))).toBe(false);
    // 流年支不在任何局（巳在巳酉丑金局，但金非戊印）：流年巳+命局巳丑金半合——金非印 ✗
    expect(check(mkCtx({ yearZhi: '酉', chartZhis: ['子', '子', '丑', '巳'] }))).toBe(false);
    // 非印局：庚日主（印=土），土无三合局 → 不命中
    expect(check(mkCtx({ dayGan: '庚', yearZhi: '午', chartZhis: ['子', '子', '寅', '巳'] }))).toBe(false);
  }, 120_000);

  it('锁3：语证逐字锚定 + 源码注记（双源语证 + B1426 + tier presence-only）', () => {
    expect(CORPUS).toContain('支拱印局');
    expect(CORPUS).toContain('云程直上');
    expect(CORPUS).toContain('会火焗');
    expect(CORPUS).toContain('恩科发榜');
    expect(SRC).toContain("id: 'bazi_study_05'");
    expect(SRC).toContain('B1426');
    expect(SRC).toContain("tier: 'manifestation'");
    expect(SRC).toContain('案例A 标定');
  }, 120_000);

  it('锁4：FP 面口径锁——案例A 全轴 bazi EXAM ≤60 年且 2002 在场（49→54 诚实登记）', () => {
    const rep = compileFullReport('1984-12-10 10:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男');
    const years = collectReportEventWindows(rep as never, 60, { fromYear: 1984, toYear: 2065 })
      .flatMap(e => e.events)
      .filter((e: any) => e.eventType === 'EXAM_CERTIFICATION' && (e.sourceSystems || []).includes('bazi'))
      .map((e: any) => e.year);
    const uniq = [...new Set(years)];
    expect(uniq.includes(2002), '2002 必须在场').toBe(true);
    expect(uniq.length, `EXAM presence 年数（49→54，新通道+5：2002/2038/2050/2062 等，presence-only 弱通道容忍带）应 ≤60，实际 ${uniq.length}`).toBeLessThanOrEqual(60);
  }, 120_000);
});
