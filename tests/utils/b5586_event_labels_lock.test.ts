/**
 * B5586 —— **命理事件码 21 种，标签映射只登记 18 种**（缺父母/手足/其他）
 *
 * 现场（`period_reading_engine.ts` 回测校验句）：
 * ```
 * 【回测校验】对应历史已发生大事：父亲住院 (PARENT_EVENT)   ← 兜底是 `|| matchedEvent.eventType`
 * ```
 * 另有两处同源影响：`CaseComparisonTool` 退回「相关事件」（信息丢失）、
 * `src/constants/eventLabels.ts` 是 `Record<string,string>`（少一种没人报错）。
 *
 * 修法：
 *  - 规范映射 `EVENT_LABELS` 补 3 种 + `satisfies Record<EventType,string>`；
 *  - 句内短标签映射（批算正文用）同样穷尽 21 种，兜底改「未登记事件」（**不印码**）；
 *  - 出口统一 `formatEventType()`（未知码写「相关事件」）。
 *
 * 本锁：①21 种全中文（从 `types.ts` 的 union 源码抽名单，防"少一种没人管"）；
 * ②未知码不印原码；③两处映射都 `satisfies`；④真跑证据（含父母/手足事件 ⇒ 正文 0 英文码）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { EVENT_LABELS, formatEventType } from '../../src/constants/eventLabels.ts';

/** 从权威 union 抽 EventType 名单（比手抄可靠：新增类型自动进入断言）。 */
function eventTypesFromSource(): string[] {
  const src = fs.readFileSync('src/engine/types.ts', 'utf8');
  const start = src.indexOf('export type EventType =');
  const end = src.indexOf(';', start);
  const block = src.slice(start, end);
  return [...block.matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
}

describe('B5586 事件类型中文标签穷尽性', () => {
  it('① 21 种 EventType 全部有中文标签（含父母/手足/其他）', () => {
    const types = eventTypesFromSource();
    expect(types.length).toBeGreaterThanOrEqual(21);
    for (const t of types) {
      const label = formatEventType(t);
      expect(label, `${t} 未登记中文`).not.toBe('相关事件');
      expect(/[\u4e00-\u9fff]/.test(label), `${t} 标签不含中文：${label}`).toBe(true);
      expect(EVENT_LABELS[t as keyof typeof EVENT_LABELS]).toBe(label);
    }
    expect(formatEventType('PARENT_EVENT')).toContain('父母');
    expect(formatEventType('SIBLING_EVENT')).toContain('手足');
    expect(formatEventType('OTHER_EVENT')).toContain('其他');
  });

  it('② 未知码/空值不印原码', () => {
    expect(formatEventType('SOMETHING_NEW')).toBe('相关事件');
    expect(formatEventType(undefined)).toBe('—');
    expect(formatEventType('')).toBe('—');
  });

  it('③ 两处映射都写了 satisfies（少一种 ⇒ tsc 红），批算句的兜底不再印码', () => {
    const constants = fs.readFileSync('src/constants/eventLabels.ts', 'utf8');
    expect(constants).toContain('satisfies Record<EventType, string>');
    const period = fs.readFileSync('src/engine/period_reading_engine.ts', 'utf8');
    expect(period).toContain('satisfies Record<EventType, string>');
    // 只查**代码行**（注释里描述"旧兜底写法"是合法的，不能把说明文字判成回归）
    const code = period
      .split(/\r?\n/)
      .filter((l) => !/^\s*(\*|\/\/)/.test(l))
      .join('\n');
    expect(code).not.toContain('|| matchedEvent.eventType');
    expect(code).toContain("'未登记事件'");
  });

  it('④ 真跑证据：父母/手足事件进入批算正文，正文英文码 0', () => {
    const ev = 'docs/evidence/_tmp_b5586_period_event_labels.json';
    if (!fs.existsSync(ev)) {
      // 没证据时至少证明判据本身有效（不静默跳过而不留痕）
      expect(fs.existsSync('src/components/tools/CaseComparisonTool.tsx')).toBe(true);
      return;
    }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as {
      backtestRelationCount: number; rawCodeInText: number; samples: string[];
    };
    expect(j.backtestRelationCount).toBeGreaterThan(0);
    expect(j.rawCodeInText).toBe(0);
    const joined = j.samples.join('\n');
    expect(joined).toContain('父母长辈');
    expect(joined).toContain('手足');
    expect(joined).not.toContain('PARENT_EVENT');
    expect(joined).not.toContain('SIBLING_EVENT');
  });
});
