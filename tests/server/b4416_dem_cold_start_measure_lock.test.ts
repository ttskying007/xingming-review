/**
 * B4416 —— **否证**"把单次 COG 读限时从 20s 收到 8s"（会拿粗层冒充数据）
 *
 * 冷启动现状（本机到 S3 约 100–190 KB/s，COG 块读 2.2–2.4MB）：
 * ```
 * readRasters 超时(20s) → overview 读取超时(20s) → 502 @42.3s   （临时实例，预算 60s）
 * 生产 25s 预算：run1 502 @25.0s；run2 200 @20.6s（吃到 run1 写下的 range 缓存）
 * ```
 *
 * 试过"单次 8s"：冷启动确实从 `502@25.0s` 变成 `200@17.8s`，但响应是
 * **`cache:'stale', degraded:true, resolution:215`** —— 拿到的是 **overview 粗层（215m）**，
 * 比客户端下一条兜底源（terrarium，几十米级）**更差**，会让寻龙/水系精度**下降**。
 * ⇒ **回退**（本仓红线：不以牺牲精度换"看起来更快"）。若将来要提速，正确方向是
 * "粗层结果不作为成功、直接让客户端走 terrarium"，而不是把粗层当 30m 数据发出去。
 *
 * 本锁把两条都钉住：
 *  ① 单次读限时**必须仍是 20s**（不许悄悄改小）；
 *  ② 冷启动/部分覆盖的**如实标注**仍在（`coverage` / `degraded` / `cache:'stale'` 的代码路径不被删）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/routes/dem_proxy.ts', 'utf8');

describe('B4416 DEM 冷启动（否证 8s 方案）', () => {
  it('① 单次读限时仍是 20s（改小会让 overview 粗层冒充数据）', () => {
    expect(SRC).toContain('const READ_TIMEOUT_MS = 20_000;');
    expect(SRC).not.toContain('DEM_READ_TIMEOUT_MS ?? 8_000');
  });

  it('② 如实标注路径仍在：overview 降级 / stale 服务 / 覆盖率', () => {
    expect(SRC).toContain("cache: 'stale'");
    expect(SRC).toContain('degraded: true');
    expect(SRC).toContain('overview 读取超时');
    expect(SRC).toContain('requestDeadline');
  });
});
