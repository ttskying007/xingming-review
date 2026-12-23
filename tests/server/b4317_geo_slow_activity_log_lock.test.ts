/**
 * B4317 —— **`/api/geo/*` 的慢调用原本完全不进活动日志**
 *
 * 现场：UI 侧"预取 20s"（`client.prefetchParts`），服务端同参数并发实测只要 **4.8s**（单次代理 4.9s），
 * 差额该由谁解释？查 `user_activity` 发现 **`/api/geo/*` 一条都没有** ——
 * `NOISE_PATHS = ['/api/tiles','/api/telemetry','/api/geo']` 把整段排除了。
 * 于是**最影响用户等待的出站调用**（Overpass 代理 / 地名 / 逆地理）恰恰是最不可观测的。
 *
 * 处置：仍不记全量（防洪峰），但 `durationMs >= GEO_SLOW_LOG_MS`（默认 2000ms）的**必记**，
 * 并带 `slowPath: 'geo'`，便于 `log_window_summary` 单列统计。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/middleware/activityLog.ts', 'utf8');

describe('B4317 慢 geo 调用必须进活动日志', () => {
  it('① 源码：噪音过滤对 /api/geo 开了"慢调用例外"', () => {
    expect(SRC).toContain("GEO_SLOW_LOG_MS");
    expect(SRC).toContain("req.path.startsWith('/api/geo')");
    expect(SRC).toContain('const isSlowGeo =');
    expect(SRC).toContain('if (isNoise && !isSlowGeo) return;');
  });

  it('② 源码：慢 geo 行带 slowPath 标记（其它请求不带，行形状不变）', () => {
    expect(SRC).toContain("...(isSlowGeo ? { slowPath: 'geo' } : {})");
  });

  it('③ 反证：噪音清单仍然生效（tiles/telemetry 不会被这条例外放进来）', () => {
    // 例外只对 /api/geo 生效；其它噪音端点的判据没有放宽
    expect(SRC).toContain("NOISE_PATHS = ['/api/tiles', '/api/telemetry', '/api/geo']");
    const idx = SRC.indexOf('const isSlowGeo =');
    const line = SRC.slice(idx, idx + 200);
    expect(line).toContain("startsWith('/api/geo')");
    expect(line).not.toContain("'/api/tiles'");
  });

  it('④ 阈值可覆盖且默认 2000（不能默认记全量 —— 那是日志洪峰的来源）', () => {
    expect(SRC).toContain("process.env.GEO_SLOW_LOG_MS || 2000");
  });
});
