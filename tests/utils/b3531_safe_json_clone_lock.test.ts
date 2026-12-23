import { describe, it, expect } from 'vitest';
import { safeJsonClone } from '../../src/utils/safe_json.ts';

/**
 * B3531 — 循环引用安全的 JSON 克隆
 *
 * 实据：`client_errors-2026-10-21.jsonl` 1 条「Converting circular structure to JSON」；
 * 可疑点是 `useAnalysis` / `useYinAnalysis` 里裸 `JSON.parse(JSON.stringify(result))`——
 * 命理报告含规则闭包对象，可能回指自身。
 *
 * 语义：①普通对象行为与 JSON 往返完全一致 ②循环引用不抛错、保留可序列化字段 ③函数被丢弃
 * ④彻底不可序列化时返回 null（调用方已有兜底）。
 */
describe('B3531 safeJsonClone', () => {
  it('普通对象：与 JSON 往返结果一致', () => {
    const src = { a: 1, b: [1, 2, { c: 'x' }], d: { e: null } };
    expect(safeJsonClone(src)).toEqual(JSON.parse(JSON.stringify(src)));
  });

  it('循环引用：不抛错，且保留可序列化字段（重复引用处丢弃）', () => {
    const a: Record<string, unknown> = { name: 'A', n: 1 };
    const b: Record<string, unknown> = { name: 'B', ref: a };
    a.ref = b; // 循环
    const out = safeJsonClone(a) as Record<string, unknown>;
    expect(out).not.toBeNull();
    expect(out.name).toBe('A');
    expect(out.n).toBe(1);
    expect((out.ref as Record<string, unknown>).name).toBe('B');
    // b.ref → a 是重复引用 → 被丢弃（不是循环结构）
    expect((out.ref as Record<string, unknown>).ref).toBeUndefined();
  });

  it('函数属性被丢弃（与 JSON 语义一致）', () => {
    const out = safeJsonClone({ fn: () => 1, k: 2 }) as Record<string, unknown>;
    expect(out.k).toBe(2);
    expect(out.fn).toBeUndefined();
  });

  it('null/undefined/原始值不崩', () => {
    expect(safeJsonClone(null)).toBeNull();
    expect(safeJsonClone(123)).toBe(123);
    expect(safeJsonClone('x')).toBe('x');
    expect(safeJsonClone(undefined)).toBeNull(); // JSON.stringify(undefined) = undefined → parse 抛错 → 宽松模式仍失败 → null
  });
});
