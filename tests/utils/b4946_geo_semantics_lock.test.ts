import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4946 —— `geo`/`map` **不含 `ms` 是语义**（位置上报，不是耗时事件）
 *
 * 现场：11-23 的 **49 条 `geo`** 记录 payload 全是 `{site, lat, lng, radius}`，**没有 `ms`**。
 * 这**不是漏打点** —— `geo` 是"用户点了哪块地"，耗时在 `calc`（`fengshui-yin` p50）或服务端 `yin_perf`。
 *
 * 处置（**只补语义说明，不加字段**）：
 * - `activity_agg.mjs`：在 `map/geo` 分支写清"这是位置上报"；
 * - `activity_summary.mjs`：有 `geo/map` 记录时打印一行说明（否则下一个人会当成漏打点）。
 */

describe('B4946 geo 的语义说明', () => {
  it('① `activity_agg` 里写清"geo/map 是位置上报，不是耗时事件"', () => {
    const s = fs.readFileSync('scripts/lib/activity_agg.mjs', 'utf8');
    expect(s).toContain('B4946');
    expect(s).toContain('位置上报');
    expect(s).toContain('不是"耗时事件"');
  });

  it('② `activity_summary` 打印一行说明（有 geo/map 记录时）', () => {
    const s = fs.readFileSync('scripts/activity_summary.mjs', 'utf8');
    expect(s).toContain('geo/map ${geoN} 条 = **位置上报**');
  });

  it('③ **真跑**：输出里确实有那行（当前窗口有 geo 记录）', () => {
    const out = execFileSync(process.execPath, ['scripts/activity_summary.mjs', '--days', '2'], {
      encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120_000,
    });
    if (!/按类型：.*geo \d+/.test(out)) return;   // 窗口内没有 geo 就 skip
    expect(out).toContain('位置上报');
  });

  it('④ **反证**：`geo` 分支**没有**被改成"统计 ms"（那是语义膨胀）', () => {
    const s = fs.readFileSync('scripts/lib/activity_agg.mjs', 'utf8');
    // `map/geo` 分支里不许出现 `p.ms`
    const i = s.indexOf("t === 'map' || t === 'geo'");
    const block = s.slice(i, i + 1200);
    expect(block).not.toContain('p.ms');
  });
});
