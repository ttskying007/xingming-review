/**
 * B4243 — "无读者"必须区分"前端没读"与"**根本没人读**"（B4241 的镜像）
 *
 * ## 现场
 * `npm run audit:report-fields` 报「报告顶层键 111 ｜ 有读者 110 ｜ **无读者 1 → reality**」。
 * 但 `report.reality` **确实有读者**：`src/engine/cross_system/report_event_aggregator.ts`（B216：
 * 现实条件供聚合层婚域方向调制）。根因：`FRONT_DIRS` **只含前端目录** ⇒
 * 「仅引擎消费」被说成「没人消费」。
 *
 * ## 处置（三态）
 * `scripts/lib/report_field_rules.mjs` 的 `verdictOf()`：
 * `read`（前端读）/ `engineOnly`（**只有引擎读 — 前端用不上但引擎在吃，不能删**）/ `generic`（通用词待人工）/ `none`（真死字段）。
 * **顺序关键**：`engineOnly` 必须排在 `none` 之前。
 * 现读数：前端 110 ｜ 仅引擎 **1**（`reality@report_event_aggregator`）｜ 真无读者 **0**。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { summarizeVerdicts, verdictOf } from '../../scripts/lib/report_field_rules.mjs';

const SCRIPT = readFileSync(new URL('../../scripts/audit_report_field_consumption.mjs', import.meta.url), 'utf8');

describe('B4243 锁1：三态判据（顺序是关键）', () => {
  it('前端有读者 ⇒ read（即使引擎也读）', () => {
    expect(verdictOf({ frontReaders: 2, engineReaders: 5 })).toBe('read');
  });

  it('**只有引擎读 ⇒ engineOnly**（不许读成 none —— 这是本批的正题）', () => {
    expect(verdictOf({ frontReaders: 0, engineReaders: 1 })).toBe('engineOnly');
  });

  it('谁都不读 ⇒ none；通用短键 ⇒ generic（且 generic 优先于 none）', () => {
    expect(verdictOf({ frontReaders: 0, engineReaders: 0 })).toBe('none');
    expect(verdictOf({ frontReaders: 0, engineReaders: 0, generic: true })).toBe('generic');
  });

  it('反证：把引擎读者算成"没人读"会让整批字段被误删（用汇总断言）', () => {
    const s = summarizeVerdicts([
      { key: 'reality', frontReaders: 0, engineReaders: 1, generic: false },
      { key: 'baziChart', frontReaders: 3, engineReaders: 0, generic: false },
      { key: 'zombie', frontReaders: 0, engineReaders: 0, generic: false },
    ]);
    expect(s.read).toBe(1);
    expect(s.engineOnly).toEqual(['reality']);
    expect(s.none).toEqual(['zombie']);
    expect(s.total).toBe(3);
  });
});

describe('B4243 锁2：脚本接线（扫引擎目录 + 用共享判据 + 分类打印）', () => {
  it('增加引擎侧扫描，且与前端分开统计', () => {
    expect(SCRIPT).toContain("const ENGINE_DIRS = ['src/engine'];");
    expect(SCRIPT).toContain('const engineReaders = [];');
    expect(SCRIPT).toContain('engineReaders.length');
  });

  it('判据已抽走（不许脚本里再长一份三元表达式）', () => {
    expect(SCRIPT).toContain("await import('./lib/report_field_rules.mjs')");
    expect(SCRIPT).toContain('verdictOf({ frontReaders: readers.length, engineReaders: engineReaders.length, generic })');
    expect(SCRIPT).not.toContain("engineReaders.length > 0 ? 'engineOnly'");
  });

  it('输出分「仅引擎读者」与「真无读者」两行（不许合并成一个"无读者"）', () => {
    expect(SCRIPT).toContain('仅引擎读者（前端用不上，但引擎自己在吃）');
    expect(SCRIPT).toContain('真无读者');
  });
});
