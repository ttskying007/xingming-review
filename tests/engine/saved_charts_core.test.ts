/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanupOldest, byteLength, createDebouncedPersister } from "../../src/hooks/savedChartsCore";

describe("savedChartsCore.cleanupOldest", () => {
  it("500 条清理仅触发 1 次数组级全量 stringify（O(n) 而非 O(n²)）", () => {
    const entries = Array.from({ length: 500 }, (_, i) => ({
      id: "chart_" + i,
      name: "命盘 " + i,
      payload: "x".repeat(2048),
    }));
    const stringifySpy = vi.spyOn(JSON, "stringify");
    const result = cleanupOldest(entries, 128 * 1024);
    // 数组级 stringify（spy 调用参数是 Array）只允许初始全量 1 次（清理后无需二次验证）
    const arrayLevel = stringifySpy.mock.calls.filter((c) => Array.isArray(c[0]));
    expect(arrayLevel.length).toBeLessThanOrEqual(1);
    expect(result.removedIds.length).toBeGreaterThan(0);
    expect(result.kept.length).toBeLessThan(entries.length);
    expect(result.kept.length).toBeGreaterThan(0);
    // 契约断言：清理结果序列化体积真实不超过目标（估算为上界，无需二次验证也必然成立）
    expect(byteLength(JSON.stringify(result.kept))).toBeLessThanOrEqual(128 * 1024);
    // 从旧到新删除：kept 首条 id 应为第一个保留的
    expect(result.kept[0].id).toBe("chart_" + result.removedIds.length);
    stringifySpy.mockRestore();
  });

  it("体积未超限时不做任何删除", () => {
    const entries = [{ id: "a", v: 1 }, { id: "b", v: 2 }];
    const result = cleanupOldest(entries, 10 * 1024 * 1024);
    expect(result.kept).toHaveLength(2);
    expect(result.removedIds).toHaveLength(0);
  });

  it("单条即超限时保留最新一条（不会死循环）", () => {
    const entries = [
      { id: "a", big: "y".repeat(3000) },
      { id: "b", big: "y".repeat(3000) },
    ];
    const result = cleanupOldest(entries, 1024);
    expect(result.kept.length).toBeLessThanOrEqual(1);
    expect(result.removedIds).toContain("a");
  });

  it("byteLength 以 Blob 精确计算 UTF-8 字节数", () => {
    expect(byteLength("abc")).toBe(3);
    expect(byteLength("中文")).toBe(6);
  });
});

describe("savedChartsCore.createDebouncedPersister", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("500ms 内多次 schedule 合并为一次 flush，且携带最后一次数据", () => {
    const onFlush = vi.fn();
    const p = createDebouncedPersister<string[]>({ delayMs: 500, onFlush });
    p.schedule(["a"]);
    vi.advanceTimersByTime(200);
    p.schedule(["b"]);
    vi.advanceTimersByTime(200);
    p.schedule(["c"]);
    expect(onFlush).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(onFlush).toHaveBeenCalledWith(["c"]);
    p.dispose();
  });

  it("flush() 立即触发回调", () => {
    const onFlush = vi.fn();
    const p = createDebouncedPersister<number[]>({ delayMs: 500, onFlush });
    p.schedule([1]);
    p.flush();
    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(onFlush).toHaveBeenCalledWith([1]);
    p.dispose();
  });

  it("dispose() 后不再触发回调", () => {
    const onFlush = vi.fn();
    const p = createDebouncedPersister<string[]>({ delayMs: 500, onFlush });
    p.schedule(["x"]);
    p.dispose();
    vi.advanceTimersByTime(1000);
    expect(onFlush).not.toHaveBeenCalled();
  });

  it("flush 后再次 schedule 会重新起计时", () => {
    const onFlush = vi.fn();
    const p = createDebouncedPersister<number[]>({ delayMs: 500, onFlush });
    p.schedule([1]);
    p.flush();
    p.schedule([2]);
    expect(onFlush).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    expect(onFlush).toHaveBeenCalledTimes(2);
    expect(onFlush).toHaveBeenLastCalledWith([2]);
    p.dispose();
  });

  it("dispose() 后再 schedule() 不再触发 flush（防复活防护）", () => {
    const onFlush = vi.fn();
    const p = createDebouncedPersister<string[]>({ delayMs: 500, onFlush });
    p.dispose();
    p.schedule("x");
    vi.advanceTimersByTime(1000);
    expect(onFlush).not.toHaveBeenCalled();
  });

  it("flush() 无 pending 时不触发回调", () => {
    const onFlush = vi.fn();
    const p = createDebouncedPersister<number[]>({ delayMs: 500, onFlush });
    p.flush();
    expect(onFlush).not.toHaveBeenCalled();
    p.dispose();
  });
});
