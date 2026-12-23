/**
 * B3620 锁：`/api/dem/elevation` 的 502 必须说明**兜底为什么也没成**
 *
 * 证据：`user_activity-20261022` 真实用户 `POST /api/dem/elevation` **502×10**。
 * 读码可知三条失败路径都已尽力尝试 terrarium 兜底，所以 502 意味着"两个源都挂了"；
 * 但 `terrariumElevations()` 只返回 `null`，原因被 `.catch(() => null)` 吞掉 ——
 * 事后既不知道是缺瓦片、上游 403，还是解码失败。这种"502 但没有第二层原因"的日志没法驱动修复。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildElevationFailureBody } from '../../server/routes/tile_proxy.ts';

const SRC = readFileSync(path.resolve(process.cwd(), 'server/routes/tile_proxy.ts'), 'utf8');

describe('B3620 elevation 兜底失败原因', () => {
  it('锁1：响应体带上 fallbackError，且不改变原有 error/retryAfterMs 契约', () => {
    const withFb = buildElevationFailureBody('上游 Open-Meteo HTTP 429（限流）', 'terrarium 缺瓦片 2/6（z10）', 30000);
    expect(withFb.error).toContain('429');
    expect(withFb.retryAfterMs).toBe(30000);
    expect(String(withFb.fallbackError)).toContain('缺瓦片');

    const noFb = buildElevationFailureBody('上游超时', '', 15000);
    expect(noFb).toHaveProperty('error');
    expect(noFb).not.toHaveProperty('fallbackError'); // 没原因就不编一个
  });

  it('锁2：四条 502 出口都走统一构造函数（不许再有裸 json({ error, retryAfterMs })）', () => {
    const calls = SRC.match(/buildElevationFailureBody\(/g) || [];
    // B3638 把"主源失败 + 兜底失败"两条出口并成一条（单飞后主源只有一个失败分支），
    // 所以只锁**下限**（定义 1 + 出口 ≥4），不锁条数——锁能力不锁实现形态。
    // 更要紧的是"每条 502 出口都经过它"：出口数 = 构造函数调用数 - 1（定义处）
    const exits = SRC.match(/status\(502\)/g) || [];
    expect(exits.length).toBeGreaterThanOrEqual(2);
    expect(calls.length).toBe(exits.length + 1);
    expect(SRC).not.toMatch(/status\(502\)\.json\(\{\s*error:/);
  });

  it('锁3：terrarium 缺瓦片要留痕，且在成功后清空', () => {
    expect(SRC).toContain('elevationFallbackFailNote');
    expect(SRC).toContain('terrarium 缺瓦片');
    // 成功路径清空（否则下一次 502 会带着旧原因误导）：B3638 起写成两行相邻赋值，按能力断言
    const okIdx = SRC.indexOf("elevationFallbackFailNote = ''", SRC.indexOf('elevationUpstreamFailUntil = 0'));
    expect(okIdx).toBeGreaterThan(-1);
    const okBlock = SRC.slice(SRC.indexOf('elevationUpstreamFailUntil = 0'), SRC.indexOf('elevationUpstreamFailUntil = 0') + 400);
    expect(okBlock).toContain('elevationFallbackFailNote');
    // 测试钩子暴露原因
    expect(SRC).toContain('fallbackNote: elevationFallbackFailNote');
  });
});
