import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4890 —— **单跳超时 ≤ 总预算**（实测 15s 单跳，25s 预算是冗余但正确的兜底）
 *
 * 动机：B4889 的 7 天日志显示 `POST /api/geo/overpass-proxy p50=25026ms`，
 * 看起来"用户在等 25 秒"。**实测（2026-11-22 本机真请求）**：
 * ```
 * #1  15,074ms  502 kind=channel
 * #2       7ms  502 channelCooling=true retryAfterMs=59986
 * #3       5ms  502 channelCooling=true retryAfterMs=59981
 * ```
 * ⇒ **单跳 15s 先到**，25s 总预算**没有触发**；随后 60s 通道冷却命中（毫秒级）。
 * **日志里的 25s 是旧构建**（B4386 之前 / 未部署 `OVERPASS_REQUEST_BUDGET_MS` 的版本）。
 *
 * 本批**不改代码**（当前行为正确：单跳 < 总预算），只加锁防"把两者写反"：
 * - `OVERPASS_PROXY_TIMEOUT_MS`（单跳）**必须 ≤** `OVERPASS_REQUEST_BUDGET_MS`（总预算）；
 * - 总预算**必须存在**（多镜像并行时兜底）。
 */

describe('B4890 Overpass 超时顺序', () => {
  it('① 单跳 ≤ 总预算（写反会让"预算"形同虚设）', () => {
    const src = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
    const single = Number((src.match(/OVERPASS_PROXY_TIMEOUT_MS\s*\?\?\s*([\d_]+)/) ?? [])[1]?.replace(/_/g, '') ?? NaN);
    const budget = Number((src.match(/OVERPASS_REQUEST_BUDGET_MS\s*\?\?\s*([\d_]+)/) ?? [])[1]?.replace(/_/g, '') ?? NaN);
    expect(Number.isFinite(single), '拿不到单跳默认值').toBe(true);
    expect(Number.isFinite(budget), '拿不到总预算默认值').toBe(true);
    expect(single).toBeLessThanOrEqual(budget);
    // 实测锚点：单跳 15s（B4325 的 A/B 结论）、总预算 25s（B4386）
    expect(single).toBe(15_000);
    expect(budget).toBe(25_000);
  });

  it('② 总预算必须存在（多镜像并行时兜底，不许删）', () => {
    const src = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
    expect(src).toContain('OVERPASS_REQUEST_BUDGET_MS');
    expect(src).toMatch(/raceOverpassBudget|budgetHit/);
  });

  it('③ 通道冷却存在（实测第二次 7ms 命中）', () => {
    const src = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
    expect(src).toMatch(/markOverpassChannelDown|channelCooling/);
    expect(src).toMatch(/OVERPASS_CHANNEL_COOLDOWN_MS/);
  });

  it('④ **反证**：把单跳写成 30s（> 25s 预算）⇒ ① 必红', () => {
    const src = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
    const patched = src.replace(/OVERPASS_PROXY_TIMEOUT_MS\s*\?\?\s*15_000/, 'OVERPASS_PROXY_TIMEOUT_MS ?? 30_000');
    expect(patched).not.toBe(src);
    const single = Number((patched.match(/OVERPASS_PROXY_TIMEOUT_MS\s*\?\?\s*([\d_]+)/) ?? [])[1]?.replace(/_/g, ''));
    expect(single).toBeGreaterThan(25_000);
  });

  it('⑤ 文档写明两个值的关系（.env.example）', () => {
    const env = fs.readFileSync('.env.example', 'utf8');
    expect(env).toContain('OVERPASS_PROXY_TIMEOUT_MS');
    expect(env).toContain('OVERPASS_REQUEST_BUDGET_MS');
    expect(env).toMatch(/必须\s*≥\s*`?OVERPASS_PROXY_TIMEOUT_MS/);
  });
});
