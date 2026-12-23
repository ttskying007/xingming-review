/**
 * B4354 —— 三个让 4xx 结论失真的判据缺陷（都在 `log_window_summary.mjs`）
 *
 * ① **通配 catch-all 被当成"路由证据"**：`server.ts` 末尾 `app.all('/api/*', …)`（404 处理器）
 *    被编译成 `^/api/[^/]*$` ⇒ **任何**单段 `/api/xxx` 都算"本应用路由"，
 *    且 `methodMismatch` 永不算"方法不匹配"（它允许 ALL）⇒ `GET /api/calculate`（只注册了 POST）
 *    被当成合法路由 ⇒ 外部探测被列进「本应用路由 4xx（看是否未登录）」。
 * ② **`methodMismatch` 用带 query 的 path 匹配**（路由正则无 query）⇒ 带 `?` 的探测全部漏判。
 * ③ **"401 有多少条" ≠ "有没有事故"**：11-11 的 `401 POST /api/fengshui/yin`×2 之后
 *    **同 IP 立刻 login 200 + 重试 200**（令牌换发），把它和"一直 401"混在一起会误导排查方向。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const SRC = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');

const runJsonDay = (day: string) => {
  const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', day, day, '--json'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(out).days?.[0] ?? {};
};

describe('B4354 4xx 判据三修', () => {
  it('① 通配 catch-all 不算路由：/api/calculate 的 GET 判为"方法不匹配"（进扫描器，不进本应用路由）', () => {
    // 源码判据：literal 含 `*` 直接跳过
    // B4355：catch-all 跳过逻辑迁到 `scripts/lib/app_routes.mjs`（实现唯一真源）
    const LIB = fs.readFileSync('scripts/lib/app_routes.mjs', 'utf8');
    expect(LIB).toContain("if (lit.includes('*')) { skipped += 1; continue; }");
    const d = runJsonDay('20261112');
    const noise = (d.appRoute4xxNoise ?? []).map(([k]: [string, number]) => k);
    const top = (d.appRoute4xxTop ?? []).map(([k]: [string, number]) => k);
    // GET /api/calculate 只允许 POST ⇒ 必须不在任何"本应用路由"桶里
    for (const k of [...top, ...noise]) expect(k).not.toContain('/api/calculate');
  });

  it('② methodMismatch 剥 query（源码判据 + 行为：12 号 /api/input-draft 的 GET 是合法路由，保留但归"探针"桶）', () => {
    expect(SRC).toContain("const path = (raw.split(' ').pop() ?? '').split('?')[0];");
    const d = runJsonDay('20261112');
    // input-draft 确实有 GET ⇒ 不会被判方法不匹配（说明剥 query 不是"一刀切排除"）
    const noise = (d.appRoute4xxNoise ?? []).map(([k]: [string, number]) => k);
    expect(noise.some((k: string) => k.includes('/api/input-draft'))).toBe(true);
  });

  it('③ 401 后 60s 内同 IP 有 2xx ⇒ 归"已恢复"，不进 actionable 桶', () => {
    const d = runJsonDay('20261111');
    const top = (d.appRoute4xxTop ?? []).map(([k]: [string, number]) => k);
    const rec = (d.appRoute4xxRecovered ?? []).map(([k]: [string, number]) => k);
    expect(rec.some((k: string) => k.includes('/api/fengshui/yin'))).toBe(true);
    expect(rec.some((k: string) => k.includes('随后 60s'))).toBe(true);
    // 已恢复的**不许**同时出现在 actionable 桶
    for (const k of rec) expect(top).not.toContain(k);
  });

  it('④ 来源分桶：actionable 桶只统计真实用户（源码判据）', () => {
    expect(SRC).toMatch(/const appRoute4xxTop = onlyMine\(collect4xx\(real\)\);/);
    expect(SRC).toMatch(/const appRoute4xxNoise = onlyMine\(collect4xx\(\[\.\.\.scanner, \.\.\.probe\]\)\);/);
  });
});
