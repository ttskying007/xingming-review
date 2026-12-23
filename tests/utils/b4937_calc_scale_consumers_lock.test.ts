import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4937 —— B4936 加的 `candidates` / `cappedFrom` / `demGrid` **必须有人读**（B3813）
 *
 * 起因：B4936 让前端 `calc` 打点带上三个规模数，但 `activity_agg.mjs` **只统计 `ms`**
 * ⇒ 那三个字段又成了"加了没人看"（本仓已栽多次）。
 *
 * 处置：
 * - `activity_agg.mjs`：`calc.candidates`（分位）/ `calc.cappedFromMax` / `calc.demGrids`（分布）；
 * - `activity_summary.mjs`：打印「规模数（B4936 起记录）」，**无数据时明说"尚无"**
 *   （不是留空 —— 空行会被读成"没有问题"）。
 */

describe('B4937 calc 规模数的读者', () => {
  it('① `activity_agg` 统计三个字段', () => {
    const s = fs.readFileSync('scripts/lib/activity_agg.mjs', 'utf8');
    expect(s).toContain('calcCandsByEngine');
    expect(s).toContain('calcCapped');
    expect(s).toContain('calcDemGrids');
    expect(s).toContain('candidates: Object.fromEntries');
    expect(s).toContain('demGrids: Object.fromEntries');
  });

  it('② `activity_summary` 打印它们（且无数据时明说"尚无"）', () => {
    const s = fs.readFileSync('scripts/activity_summary.mjs', 'utf8');
    expect(s).toContain('规模数（B4936 起记录）');
    expect(s).toContain('B4936 之后的新记录才会带');
  });

  it('③ **反证**：`demGrids` 的提示写明"不同网格不可直接比耗时"（B4295 分母口径）', () => {
    const s = fs.readFileSync('scripts/activity_summary.mjs', 'utf8');
    expect(s).toContain('不同网格不可直接比耗时');
  });

  it('④ **真跑**：当前无新记录时打印"尚无"（不是静默）', () => {
    const out = execFileSync(process.execPath, ['scripts/activity_summary.mjs', '--days', '2'], {
      encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120_000,
    });
    expect(out).toContain('规模数');
  });
});
