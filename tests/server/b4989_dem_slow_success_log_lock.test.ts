import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4989 —— **慢成功（>10s 但 200）必须能在事后拆开**
 *
 * 现场：`log_window_summary 20261123` 最慢一条 = **`40,953ms 200 GET /api/dem/copernicus`**；
 * 而 B4949/B4950 已经记过一次同日同类"约 41 秒的 200"，当时结论是「无法复现」。
 *
 * 代码上，`readTimeoutFor()` 已按剩余预算封顶、`bounded()` 也包住了开 COG/取图
 * ⇒ **光读代码推不出那 16 秒花在哪**（可能是慢出站、概览兜底、或事件循环被挤压 —— B4304）。
 *
 * 处置：慢成功时打一行带分段的 warn（不改响应、不改预算），下次出现可直接读数。
 * 判据：① 阀值存在 ② 该行含**能定位问题**的字段 ③ 计时起点在 handler 第一行 ④ 不阻断响应。
 */

const SRC = 'server/routes/dem_proxy.ts';

describe('B4989 DEM 慢成功可拆解', () => {
  const s = fs.readFileSync(SRC, 'utf8');

  it('① 计时起点在 handler 开头（不是"响应前才记"）', () => {
    const i = s.indexOf("demRouter.get('/api/dem/copernicus'");
    expect(i).toBeGreaterThan(0);
    const head = s.slice(i, i + 400);
    expect(head).toContain('const __t0Handler = Date.now()');
  });

  it('② 阀值可配（默认 10s）+ 只在慢时打（快请求不打，不刷屏）', () => {
    expect(s).toContain('process.env.DEM_SLOW_SUCCESS_MS ?? 10_000');
    expect(s).toContain('if (__elapsed >= __slowSuccessMs)');
    expect(s).toContain('[dem_proxy] 慢成功（超过阀值）');
  });

  it('③ 该行必须含能定位的字段（否则等于"又记了个总秒数"）', () => {
    const i = s.indexOf('[dem_proxy] 慢成功（超过阀值）');
    const block = s.slice(i, i + 800);
    for (const k of ['tilesOk=', 'failed=', 'timedOut=', 'budgetMs=', 'deadlineLeft=', 'overviewFallback=', 'degraded=']) {
      expect(block.includes(k), `慢成功日志缺 ${k}`).toBe(true);
    }
  });

  it('④ 反证：这段不得改写响应或抛错（只是观测）', () => {
    const i = s.indexOf('const __elapsed = Date.now() - __t0Handler');
    const block = s.slice(i, i + 900);
    expect(block).not.toContain('throw');
    expect(block).not.toContain('res.status');
    expect(block).not.toContain('overviewFallback = true');
  });
});
