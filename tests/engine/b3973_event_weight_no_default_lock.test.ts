/**
 * B3973 — 三体系事件权重兜「0.28 / 0.26」：漏登记的类型照样产出事件窗
 *
 * ```ts
 * // tieban（2 处）/ shaozi（2 处）/ huangji（2 处）
 * const base = EVENT_BASE_WEIGHT[et] ?? 0.28;
 * ```
 * `EVENT_BASE_WEIGHT` 是 `Partial<Record<EventType, number>>`，各体系只登记本体系能推出的类型
 * （铁板/邵子 16 种、皇极 13 种，而 `EventType` 共 25 种）。缺项时的 0.28/0.26 是**中等偏高**的概率：
 * 一旦打标规则新增类型而忘了登记权重，报告仍会产出一条“28% 概率”的事件窗 —— 读者看不出它没有依据。
 *
 * 处置：缺项一律**跳过**并通过 `event_weight_registry` 登记（`system:EVENT_TYPE`），
 * 让“漏登记”变成一个会自己涨的清单，而不是一条看起来正常的概率。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateTieban } from '../../src/engine/tieban/tieban_engine';
import { tiebanYearlyToEventWindows } from '../../src/engine/tieban/tieban_yearly_events';
import {
  unregisteredEventTypeSkips, resetUnregisteredEventTypeSkips, noteUnregisteredEventType,
} from '../../src/engine/common/event_weight_registry';

const FILES = [
  'src/engine/tieban/tieban_yearly_events.ts',
  'src/engine/tieban/tieban_flow_tiansisheng.ts',
  'src/engine/shaozi/shaozi_yearly_events.ts',
  'src/engine/huangji/huangji_monthly_events.ts',
] as const;
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3973 事件权重兜底', () => {
  it('锁1：四个文件都不再有 0.28/0.26 的事件概率兜底', () => {
    for (const f of FILES) {
      const c = code(fs.readFileSync(f, 'utf8'));
      expect(c.includes('EVENT_BASE_WEIGHT[et] ?? 0.28'), `${f} 仍兜 0.28`).toBe(false);
      expect(c.includes('EVENT_BASE_WEIGHT[et] ?? 0.26'), `${f} 仍兜 0.26`).toBe(false);
      expect(c).toContain('noteUnregisteredEventType');
    }
  });

  it('锁2（行为）：真实铁板盘 —— 事件窗照常产出，且跳过清单为空（兜底目前不可达，但被度量）', () => {
    resetUnregisteredEventTypeSkips();
    const r = calculateTieban({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午', birthYear: 1984,
    } as never);
    const windows = tiebanYearlyToEventWindows(r, 1984);
    expect(windows.length).toBeGreaterThan(0);
    expect(unregisteredEventTypeSkips()).toEqual([]);
  });

  it('锁3（机制锁）：登记表按 system 分桶、去重', () => {
    resetUnregisteredEventTypeSkips();
    noteUnregisteredEventType('tieban', 'OTHER_EVENT');
    noteUnregisteredEventType('tieban', 'OTHER_EVENT');
    noteUnregisteredEventType('huangji', 'CHILD_RISK');
    expect(unregisteredEventTypeSkips()).toEqual(['tieban:OTHER_EVENT', 'huangji:CHILD_RISK']);
    expect(unregisteredEventTypeSkips('tieban')).toEqual(['tieban:OTHER_EVENT']);
    expect(unregisteredEventTypeSkips('shaozi')).toEqual([]);
    resetUnregisteredEventTypeSkips();
  });

  it('锁4（一致性）：三体系表都只登记真实存在的 EventType 键（防拼错导致整类失效）', async () => {
    const { EVENT_TYPES_LIST } = await import('../../src/engine/common/event_weight_registry') as unknown as { EVENT_TYPES_LIST?: string[] };
    // 若未导出枚举清单，则从 types.ts 源码解析（保持锁独立于实现细节）
    const typesSrc = fs.readFileSync('src/engine/types.ts', 'utf8');
    const start = typesSrc.indexOf('export type EventType =');
    const body = typesSrc.slice(start, typesSrc.indexOf(';', start));
    const known = new Set(body.split('|').map((s) => s.trim().replace(/^"|"$/g, '')).filter(Boolean));
    expect(known.size).toBeGreaterThanOrEqual(20);
    for (const f of FILES) {
      const src = fs.readFileSync(f, 'utf8');
      const i = src.indexOf('const EVENT_BASE_WEIGHT');
      const block = src.slice(i, src.indexOf('};', i));
      const keys = [...block.matchAll(/([A-Z][A-Z_]+)\s*:/g)].map((m) => m[1])
        .filter((k) => k !== 'EVENT_BASE_WEIGHT');
      expect(keys.length).toBeGreaterThan(10);
      for (const k of keys) expect(known.has(k), `${f} 键「${k}」不是合法 EventType`).toBe(true);
    }
    void EVENT_TYPES_LIST;
  });
});
