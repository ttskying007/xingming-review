/**
 * B4212 — 奇门用神「兜底」必须**在面板上看得见**（承接 B4206）
 *
 * B4206 给 `YongshenResult` 加了 `questionType` / `doorFallback`，把
 * 「未收录事项 ⇒ 按本局值使门取用神」的判定落进了 API —— **但面板没有读者**。
 * b934 的「算了但不显示」闸门当场抓到：
 *   `奇门用神.YongshenResult: questionType, doorFallback`
 * 而那正是 B4076「缺数据给结论」的形态：用户看到「平安 · 开门」，却无从知道
 * 这个用神门是**查表得来**，还是**查不到只好拿值使门顶替**。
 *
 * 本锁保三件事：
 *  1. 面板确实渲染 `questionType`（事项原文）与 `doorFallback`（兜底提示）；
 *  2. 兜底提示**只在** `doorFallback === true` 时出现（不许常显，否则等于没有信息量）；
 *  3. 引擎侧两个字段**真的**按事项是否收录而变化（否则面板永远走同一分支）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeYongshen, generateQimenChart } from '../../src/engine/qimen/qimen_engine.ts';

const PANEL = readFileSync(new URL('../../src/components/panels/QimenPanel.tsx', import.meta.url), 'utf8');

describe('B4212 锁1：面板渲染事项原文与兜底提示', () => {
  it('渲染 result.questionType', () => {
    expect(PANEL).toContain('result.questionType');
    expect(PANEL).toContain('事项：');
  });

  it('doorFallback 为真时才出现兜底提示（条件渲染，不是常显）', () => {
    expect(PANEL).toMatch(/result\.doorFallback\s*&&/);
    expect(PANEL).toContain('未收录事项，按值使门取用神');
  });

  it('提示里有 title 说明口径（不靠用户猜）', () => {
    expect(PANEL).toContain('该事项未收录于用神门对应表');
  });
});

describe('B4212 锁2：引擎字段按事项是否收录而变化', () => {
  // 固定时刻排盘（2024-06-01 10:00 北京时间），只用一张盘检验字段语义
  const chart = generateQimenChart({ year: 2024, month: 6, day: 1, hour: 10 });

  it('已收录事项 ⇒ doorFallback=false 且 questionType 原样回传', () => {
    const r = analyzeYongshen(chart, '财运');
    expect(r.questionType).toBe('财运');
    expect(r.doorFallback).toBe(false);
  });

  it('未收录事项 ⇒ doorFallback=true（面板据此显示 ⚠）', () => {
    const r = analyzeYongshen(chart, '帮我看看今年的运势');
    expect(r.questionType).toBe('帮我看看今年的运势');
    expect(r.doorFallback).toBe(true);
    // 兜底必须有痕：分析文本里要写清「按本局值使门取用神」
    expect(r.analysis).toContain('未收录事项');
  });

  it('反证：两者之间确实存在差异（否则面板那个条件分支永远只有一个走向）', () => {
    const a = analyzeYongshen(chart, '财运');
    const b = analyzeYongshen(chart, '帮我看看今年的运势');
    expect(a.doorFallback).not.toBe(b.doorFallback);
  });
});
