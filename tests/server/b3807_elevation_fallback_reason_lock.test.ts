/**
 * B3807 — 兜底成功也要说清"为什么走兜底"
 *
 * 实测（2026-10-27）：`/api/health.elevationSource` 明确写着
 * `上游 Open-Meteo HTTP 429（当日额度耗尽）`，但 `/api/dem/elevation` 的 200 响应只有
 * `{ elevation, source: 'terrarium', cache: 'fallback' }` —— 用户看到"数据来了"，
 * 看不到"主源今天额度用完了"。**降级可以是正常态，但必须可解释**（B3620 是 502 分支，这里是 200 分支）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');

describe('B3807 高程兜底原因', () => {
  it('锁1：两处 terrarium 兜底 200 响应都带 degraded + degradedReason + resumeInSec', () => {
    const occurrences = SRC.split("cache: 'fallback'").length - 1;
    expect(occurrences).toBeGreaterThanOrEqual(2);
    // 每处 fallback 之后的 200 响应都必须紧跟 degraded 说明
    const tail = SRC.split("cache: 'fallback'").slice(1).join('');
    expect((tail.match(/degraded: true/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect((tail.match(/degradedReason: elevationUpstreamFailNote/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(tail).toContain('resumeInSec: Math.max(0, Math.round((elevationUpstreamFailUntil - Date.now()) / 1000)),');
  });

  it('锁2：原因取的是「上次失败的真实原因」而不是一句泛泛的"降级"', () => {
    expect(SRC).toContain('degradedReason: elevationUpstreamFailNote ||');
    // 该 note 的来源是"主源失败的原始说明"（写在 429/额度尽 分支里），
    // 并且 429 会触发更长的冷却（B3668/B3669 的语义）——两件事一起锁，避免有人把它换成一句空话
    expect(SRC).toContain('elevationUpstreamFailNote = note;');
    expect(SRC).toContain("elevationUpstreamFailUntil = Date.now() + (note.includes('429') ? ELEVATION_429_COOLDOWN_MS : 30_000);");
  });
});
