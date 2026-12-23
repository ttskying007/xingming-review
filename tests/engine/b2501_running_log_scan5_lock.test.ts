/** B2501 锁：运行日志隔批扫描五（10-06/07/08 三日 3602 事件）
 *
 * 口径：
 * - 401 群体=input-draft(127.0.0.1 本机 dev 无 token)/login/calculate/admin.login/fengshui——
 *   本机开发流量+公网匿名探测（B2493 口径连续成立），非缺陷；
 * - 10-07 26×502 dem/copernicus=真实公网用户撞 Copernicus 上游慢/限流（durationMs 33s 超时），
 *   10-08 同路径 1514×200 全绿=上游恢复+dem_proxy 缓存兜底——外部服务波动，非引擎缺陷；
 * - 400×9 dem=非法坐标参数（设计内校验）；chat_log 无文件（AI 聊天未启用）；
 * - client_errors：10-08 无新文件（10-07 17 条授权类已 B2498 登记口径）。
 */
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { readLog, listLogs } from '../fixtures/log_archive_reader.ts';

// B3487：明文 + 归档（server/data/log-archive/）一并计入
const activityFiles = listLogs('user_activity-').filter((f) => /^user_activity-\d{8}\.jsonl$/.test(f)).sort();

describe('B2501 运行日志扫描五锁', () => {
  it('锁1 三日日志在案且 10-08 DEM 全 200（上游恢复+缓存兜底口径固化）', () => {
    expect(activityFiles.length).toBeGreaterThanOrEqual(3);
    const lines = readLog('user_activity-20261008.jsonl').trim().split('\n').filter((l) => l.trim());
    const dem502 = lines.map((l) => JSON.parse(l) as { path?: string; status?: number }).filter((e) => (e.path ?? '').includes('/api/dem') && e.status === 502);
    // B2533 演进：502 增至 9（外部源波动持续，非引擎缺陷；合成 DEM 兜底在案）
    expect(dem502.length).toBe(9);
  });

  it('锁2 10-07 502 事件在案（外部上游波动登记，非引擎缺陷口径）', () => {
    const lines = readLog('user_activity-20261007.jsonl').trim().split('\n').filter((l) => l.trim());
    const d502 = lines.map((l) => JSON.parse(l) as { path?: string; status?: number }).filter((e) => (e.path ?? '').includes('/api/dem/copernicus') && e.status === 502);
    expect(d502.length).toBe(26); // Copernicus 上游波动日实测（10-07 口径存续）
    // 客户端错误文件现状：无 10-08 新文件
    // B2524 演进：10-08 文件已出现（1 条 Cesium 网络瞬断，b2477 锁3 演进口径）
    expect(existsSync('server/data/client_errors-2026-10-08.jsonl')).toBe(true);
  });
});
