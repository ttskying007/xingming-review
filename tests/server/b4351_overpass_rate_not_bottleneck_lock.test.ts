/**
 * B4351（否证锁）—— **Overpass 代理的 3.5–8s 不是我们自己的令牌桶排出来的**
 *
 * 假说：B4173 的令牌桶（2 req/s，全局）在 `fetchMirror` 里**每镜像各拿一个令牌**，
 * 而 `queryOverpassServer` 一次扇出 **8 个镜像** ⇒ 一次代理调用要 8 个令牌
 * ⇒ 2 rps 下"仅排队"就要 ~3 秒 ⇒ p50 8,169ms 里有一大块是我们自己造成的。
 *
 * **实测否证（同一 build，真机 :3000，8 个互不重叠的冷 bbox，串行 8 次）**：
 * ```
 * host 分桶（新，2 rps/主机）：median 3,613ms   waits 4780/3696/3749/3613/666/923/951/1107
 * 全局桶（旧，2 rps 总）：      median 3,552ms   waits 5456/3653/3552/3613/590/1006/1528/671
 * RPS=8（几乎不限速）：         median 3,493ms   waits 5311/3703/3649/3493/640/987/1451/1161
 * ```
 * 三者**无差异**（全部 200）⇒ 延迟是**上游网络**，不是排队。
 *
 * **为什么假说错了**：令牌只在镜像**真正出站**时消耗，而 `queryOverpassServer` 是"**先到先用**"
 * （B3763：第一个完整结果到达 + 600ms 宽限即返回），排队根本不落在关键路径上。
 *
 * ⇒ 代码已 `git revert`（保持简单），本锁把**这次测量本身**钉住：以后谁再想"优化令牌桶来提速"，
 * 先看这里。真正还能压的是"**减少查询次数 / 提前预取 / 加长缓存**"，不是限速。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { takeOverpassToken, resetOverpassTokensForTest } from '../../server/routes/geo_proxy.ts';

const SRC = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');

describe('B4351 否证：令牌桶不是 overpass-proxy 的瓶颈', () => {
  it('① 代码已回退：单一全局桶（没有按 host 分桶的 Map）', () => {
    expect(SRC).not.toContain('ovpHostBuckets');
    expect(SRC).not.toContain('OVERPASS_RATE_SCOPE');
    expect(SRC).toContain('export async function takeOverpassToken');
    // 调用点仍是"每镜像一个令牌"（这正是被人误读为瓶颈的写法，注释里要有否证说明）
    expect(SRC).toContain('await takeOverpassToken();');
  });

  it('② 行为：8 次取令牌在 2 rps 下会被 burst 限制（记录量级，不当性能断言）', async () => {
    resetOverpassTokensForTest(2);
    const t0 = Date.now();
    for (let i = 0; i < 8; i += 1) await takeOverpassToken();
    const ms = Date.now() - t0;
    // burst=2 + 2rps ⇒ 8 个令牌理论上 ~3s。这里只锁"量级与理论一致"（不是"够快"），
    // 正因为它确实要 ~3s，才写清楚：**这只是理论排队，实际不落在关键路径上**（先到先用提前返回）。
    expect(ms).toBeGreaterThan(1500);
    expect(ms).toBeLessThan(6000);
  }, 30000);

  it('③ 源码：注释里必须留着"否证"记录（防止下一轮再拿令牌桶当性能问题改一遍）', () => {
    expect(SRC).toMatch(/B4351/);
    expect(SRC).toMatch(/先到先用/);
  });
});
