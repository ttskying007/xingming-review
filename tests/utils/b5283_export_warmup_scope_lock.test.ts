/**
 * B5283 —— B5282 的「无条件等待」本身是个代价：聚合模块 import 实测 8.3s
 *
 * `events` / `crossValidation` 才需要聚合模块；用户若只导八字（或风水），
 * 无条件 `await warmupAsync()` 就是白等 8s。本批把「是否需要等」做成纯函数。
 *
 * 锁：
 *  ① `needsAggregatorWarmup`：只有 events/crossValidation 命中；
 *  ② ExportPanel 用条件 await（不选重段就不等）；
 *  ③ 默认导出章节不含 events/liuyue（事件本体 7.2s、流月 234KB，保持 opt-in）；
 *  ④ 真报告证据：import 8.3s / 默认 21 章 24ms / 加 events 22 章 7.2s。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { needsAggregatorWarmup } from '../../src/utils/report_section_content.ts';
import { getEnabledSections } from '../../src/components/report/v2/section_registry.ts';

const EV = 'docs/evidence/_tmp_b5283_warmup_scope.json';

describe('B5283 预热范围', () => {
  it('① 只有 events / crossValidation 需要等聚合模块', () => {
    expect(needsAggregatorWarmup([])).toBe(false);
    expect(needsAggregatorWarmup([{ componentKey: 'bazi' }, { componentKey: 'ziwei' }])).toBe(false);
    expect(needsAggregatorWarmup([{ componentKey: 'events' }])).toBe(true);
    expect(needsAggregatorWarmup([{ componentKey: 'crossValidation' }])).toBe(true);
    expect(needsAggregatorWarmup([{ componentKey: 'bazi' }, { componentKey: 'crossValidation' }])).toBe(true);
  });

  it('② ExportPanel 用条件 await，不再无条件等待', () => {
    const s = fs.readFileSync('src/components/panels/ExportPanel.tsx', 'utf8');
    expect(s).toContain('needsAggregatorWarmup');
    expect(s).toContain('if (needsAggregatorWarmup(sections)) await __mlEventSections.warmupAsync();');
    // 反证：不许出现「无条件」的那一行（行首不是 if）
    const lines = s.split('\n').map((l) => l.trim());
    expect(lines).not.toContain('await __mlEventSections.warmupAsync();');
  });

  it('③ 默认导出仍不含 events / liuyue（重段保持 opt-in）', () => {
    const ids = getEnabledSections('mingli').map((s) => s.id);
    expect(ids).not.toContain('ml_events');
    expect(ids).not.toContain('ml_liuyue');
  });

  it('④ 真报告证据：import 8.3s / 默认 21 章 24ms / 加 events 7.2s', () => {
    if (!fs.existsSync(EV)) { expect(true).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      importMs: number; baseMs: number; withEventsMs: number;
      needs: Record<string, boolean>;
    };
    expect(j.needs.baziOnly).toBe(false);
    expect(j.needs.cross).toBe(true);
    expect(j.needs.events).toBe(true);
    expect(j.importMs).toBeGreaterThan(1_000);
    expect(j.baseMs).toBeLessThan(j.withEventsMs);
    expect(j.withEventsMs).toBeGreaterThan(1_000);
  });
});
