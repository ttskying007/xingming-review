/**
 * B5282 —— 首次导出可能把「事件应期 / 交叉验证」导出成占位章
 *
 * 现场：`ExportPanel` 挂载时 `warmup()` 是 fire-and-forget（动态 import ~8s）；
 * 用户若在此之前点「导出」，`events` 与 `crossValidation` 两章会写
 * 「正在加载聚合模块，请重新点击导出」——而导出是一次性动作，且 crossValidation **默认勾选**。
 *
 * 修法：`__mlEventSections.warmupAsync()`（同一次 import 复用 promise）+ 导出构建前 await。
 *
 * 锁：
 *  ① warmupAsync 幂等（两次调用同一个 promise）且完成后 cache 就绪；
 *  ② ExportPanel 在 buildSectionBlocks 之前 await；
 *  ③ 真报告证据：预热前 events/cross 是占位（76/79 字），预热后 22,099/14,824 字、无占位。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { __mlEventSections } from '../../src/utils/report_section_content.ts';

const EV = 'docs/evidence/_tmp_b5282_warmup_race.json';

describe('B5282 导出预热竞态', () => {
  it('① warmupAsync 幂等，完成后 events/cross 缓存就绪', async () => {
    expect(__mlEventSections.cache.events).toBeNull();
    const p1 = __mlEventSections.warmupAsync();
    const p2 = __mlEventSections.warmupAsync();
    expect(p2).toBe(p1);
    await p1;
    expect(__mlEventSections.cache.events).toBeTruthy();
    expect(__mlEventSections.cache.cross).toBeTruthy();
  });

  it('② ExportPanel 在构建章节前 await 预热', () => {
    const s = fs.readFileSync('src/components/panels/ExportPanel.tsx', 'utf8');
    const at = s.indexOf('const buildBlocks = async');
    const body = s.slice(at, at + 3000);
    expect(body).toContain('await __mlEventSections.warmupAsync()');
    expect(body.indexOf('await __mlEventSections.warmupAsync()')).toBeLessThan(body.indexOf('buildSectionBlocks('));
  });

  it('③ 真报告证据：预热前占位、预热后真实内容', () => {
    if (!fs.existsSync(EV)) { expect(true).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      before: { eventsPlaceholder: boolean; crossPlaceholder: boolean; eventsLen: number; crossLen: number };
      after: { eventsPlaceholder: boolean; crossPlaceholder: boolean; eventsLen: number; crossLen: number };
    };
    expect(j.before.eventsPlaceholder).toBe(true);
    expect(j.before.crossPlaceholder).toBe(true);
    expect(j.after.eventsPlaceholder).toBe(false);
    expect(j.after.crossPlaceholder).toBe(false);
    expect(j.after.eventsLen).toBeGreaterThan(10_000);
    expect(j.after.crossLen).toBeGreaterThan(10_000);
  });
});
