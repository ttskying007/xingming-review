/**
 * B1357 永久锁：bazi EXAM 判据 presence-only 护栏（B1333 同构负结果标定）。
 * 标定结论（docs/标定报告_B1357_bazi_EXAM_F面标定.md）：
 *   TP 1781×2 走 study_02 弱通道（manifestation），FP 1776 走 study_01 强通道
 *   → 无可分离阈值；弱通道不可移除/收紧（丢 TP）；域语义维持通道信号。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const SRC = readFileSync(join(__dirname, '../../src/engine/bazi/event_rules_study_migration.ts'), 'utf8');
const rep = compileFullReport('1765-06-01 08:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 40, { fromYear: 1774, toYear: 1782 }).flatMap((e) => e.events);

describe('B1357 bazi EXAM presence-only 护栏锁', () => {
  it('锁1 源码：study_01 判据表达式在场（文昌∩印星/用神，未收紧为单一强条件）', () => {
    expect(SRC).toContain('return (wc && yin) || (wc && yong);');
  });

  it('锁2 源码：study_02 弱通道 manifestation tier 在场（双 TP 年级锚依赖，不可移除）', () => {
    expect(SRC).toContain("id: 'bazi_study_02'");
    expect(SRC).toContain("tier: 'manifestation'");
  });

  it('锁3 行为：1781 TP（弱通道）与 1776 FP（强通道）同帧在场——presence-only 未被过度收紧', () => {
    const y1781 = evs.filter((w) => w.year === 1781 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    const y1776 = evs.filter((w) => w.year === 1776 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(y1781.length).toBeGreaterThan(0);
    expect(y1776.length).toBeGreaterThan(0);
    expect((y1781[0] as { tier?: string }).tier).toBe('manifestation'); // TP 依赖弱通道
  });
});
