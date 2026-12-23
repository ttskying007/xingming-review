/**
 * B5106 —— 定盘的引擎失败告警：**12 时辰 × 6 引擎 = 最多 72 条 `console.warn`** → 1 条汇总
 *
 * 现场（`time_rectification.ts` 的 6 处 `catch`）：逐时辰各打一条，且每条都带整段 `err` 堆栈。
 * 用户体验上：一次定盘刷最多 72 条，真正的信息（“只有紫微在 8/12 个时辰失败”）被稀释；
 * 服务端跑时这些行还会进 `prod.log`（与 B5063 的 `[perf]` 同类）。
 *
 * 本批：`rectification_failure_log.ts`（纯函数 + 一张计数表）+ 反推结束打**一条**汇总；
 * **零失败时完全不打印**（正常路径零噪声）。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import {
  noteRectificationFailure, clearRectificationFailures, snapshotRectificationFailures,
  formatRectificationFailures, briefError,
} from '../../src/engine/ai_verification/rectification_failure_log.ts';

const SRC = fs.readFileSync('src/engine/ai_verification/time_rectification.ts', 'utf8');

beforeEach(() => clearRectificationFailures());

describe('B5106 定盘引擎失败：一条汇总代替逐条刷屏', () => {
  it('① 计数 + 保留首例；同一阶段多次只累加', () => {
    for (let i = 0; i < 8; i += 1) noteRectificationFailure('紫微排盘', new Error(`boom-${i}`));
    noteRectificationFailure('八字排盘', new Error('bazi'));
    const snap = snapshotRectificationFailures();
    expect(snap['紫微排盘'].count).toBe(8);
    expect(snap['紫微排盘'].firstMessage).toBe('boom-0'); // 只留第一处（不随次数变化）
    expect(snap['八字排盘'].count).toBe(1);
    expect(Object.keys(snap)).toHaveLength(2);
  });

  it('② 汇总文案：按次数降序、带阶段名与次数、带首例', () => {
    noteRectificationFailure('紫微排盘', new Error('zw'));
    noteRectificationFailure('紫微排盘', new Error('zw2'));
    noteRectificationFailure('八字排盘', new Error('bz'));
    const s = formatRectificationFailures(snapshotRectificationFailures());
    expect(s).toContain('2 类引擎失败');
    expect(s.indexOf('紫微排盘×2')).toBeLessThan(s.indexOf('八字排盘×1')); // 降序
    expect(s).toContain('首例：zw');
  });

  it('③ 反证·零失败 ⇒ 空串（调用方据此不打印，正常路径零噪声）', () => {
    expect(formatRectificationFailures({})).toBe('');
    expect(formatRectificationFailures(snapshotRectificationFailures())).toBe('');
  });

  it('④ `briefError` 截断到 ≤120 字，且不抛（undefined/字符串/裸对象都安全）', () => {
    expect(briefError({ message: 'm'.repeat(500) }).length).toBeLessThanOrEqual(120);
    expect(briefError(new Error('short'))).toBe('short');
    expect(briefError(undefined)).toBe('');
    expect(() => briefError({} as never)).not.toThrow();
    expect(typeof briefError('plain')).toBe('string');
  });

  it('⑤ 接线：6 处逐时辰 `console.warn` 已改计数，且结尾只有**一条**汇总打印', () => {
    // 逐时辰的 6 条模板必须消失
    expect(SRC).not.toMatch(/时辰反推\[\$\{HOUR_NAMES\[shichen\]\}时\]/);
    for (const stage of ['八字排盘', '八字评分', '紫微排盘', '铁板排盘', '邵子排盘', '皇极排盘']) {
      expect(SRC, `缺 noteRectificationFailure('${stage}'`).toContain(`noteRectificationFailure('${stage}'`);
    }
    // 整个文件只剩 1 处 console.warn（就是那条汇总）
    expect((SRC.match(/console\.warn/g) ?? []).length).toBe(1);
    expect(SRC).toContain('formatRectificationFailures(snapshotRectificationFailures())');
    // 本轮开始前清空（跨轮/跨用户不串）
    expect(SRC).toContain('clearRectificationFailures();');
  });

  it('⑥ 反证·失败计数不会跨轮累积（clear 之后归零）', () => {
    noteRectificationFailure('紫微排盘', new Error('a'));
    expect(Object.keys(snapshotRectificationFailures())).toHaveLength(1);
    clearRectificationFailures();
    expect(snapshotRectificationFailures()).toEqual({});
  });
});
