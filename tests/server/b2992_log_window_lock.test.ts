/**
 * B2992 锁：10-14 日志窗口增量扫描（B2980 124 行窗后续，910 行全量窗）
 *
 * 扫描结论（增量窗 124→910 行）：
 * - request 772 条：200×717 + 304×11 + 401×36 + 404×2 + 502×6；无 5xx（除 dem 上游 502）。
 * - 401×36：45.148.10.122×3（B2980 已归档）+ 45.138.12.65×33（新外网扫描 IP，
 *   探测 /api/v1/version、/api/rds/execute、/api/db/query 等通用漏洞面）——authGuard 全部
 *   401 拒绝在位，真实流量（127.0.0.1/内网）0 失败。
 * - 404×3 = /api/content/ui_texts（本地+外网 163.192.123.193 等）——B1615 已定性：
 *   未配置键 404 + 5min 缓存头为设计行为，消费端 useUiTexts 内置回退。
 * - 502×6 = /api/dem/copernicus（Copernicus 上游不稳，B2980 口径外部服务项）。
 * - 慢请求 >10s 共 16 条：calculate×8（10991-45717ms，B2959 定性 xingpan 全链常态；
 *   45717ms 为本窗最大，无 5xx 伴随，诚实登记观察项）+ dem×6 + history×2。
 * - calc 34 条全 ok/status=200（status=None 为面板侧本地埋点非 HTTP 失败——B2980 口径）。
 * - client_errors 10-14×4：生产域 xm365.top 下动态 import dev 源路径失败（.ts?t= Vite
 *   dev 特征，00:54-01:05 窗，couple 模块）——用户侧环境问题（dev index 被缓存/反代），
 *   非面板 JS 错误，一次性无重试失败。
 * - chat_log 无 10-14 窗文件（无 AI 聊天流量）。
 * 结论：无新 P0/P1；新探测 IP 45.138.12.65 归档（拒绝在位）；45s calculate 登记观察项。
 */
import { describe, it, expect } from 'vitest';
import { readLog, logExists } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
// B3490：10-14 日志已归档 → 归档感知
const logName = 'user_activity-20261014.jsonl';

describe('B2992 10-14 日志增量窗扫描锁（快照截止 CUTOFF）', () => {
  // 活文件快照口径：扫描时点（14:20 本地）后追加的行不属本窗，避免探针自身流量污染
  const CUTOFF_TS = 1791958800000; // 2026-10-14T14:20:00 本地（快照时点，max 实测 ts=1791958657492=14:17:37）
  const readWindow = () => readLog(logName).split('\n').filter(l => l.trim())
    .map(l => JSON.parse(l)).filter(d => (d.ts ?? 0) <= CUTOFF_TS);

  it('3.1 窗口增量：B2980 的 124 行 → 快照口径 ≥900 行（活文件只增不减）', () => {
    expect(logExists(logName)).toBe(true);
    expect(readWindow().length).toBeGreaterThanOrEqual(900);
  });

  it('3.2 request 域：401 ≥36 全部为外网探测 IP（authGuard 拒绝在位）', () => {
    const lines = readWindow();
    const bad = lines.filter(d => d.type === 'request' && d.status === 401);
    expect(bad.length).toBeGreaterThanOrEqual(36);
    const ips = new Set(bad.map(d => d.ip));
    expect(ips.has('45.148.10.122')).toBe(true); // B2980 已归档
    expect(ips.has('45.138.12.65')).toBe(true);  // 本窗新归档
    for (const d of bad) expect(d.ip.startsWith('45.')).toBe(true); // 全部外网，无真实流量失败
  });

  it('3.3 404 = ui_texts 未配置键设计行为（B1615，≥2）', () => {
    const lines = readWindow();
    const f404 = lines.filter(d => d.type === 'request' && d.status === 404);
    expect(f404.length).toBeGreaterThanOrEqual(2);
    for (const d of f404) expect(d.path).toContain('/api/content/ui_texts');
  });

  it('3.4 502 ≥6 全部为 dem 上游（Copernicus 外部服务）', () => {
    const lines = readWindow();
    const f502 = lines.filter(d => d.type === 'request' && d.status === 502);
    expect(f502.length).toBeGreaterThanOrEqual(6);
    for (const d of f502) expect(d.path).toContain('/api/dem/copernicus');
  });

  it('3.5 calc 域无失败（≥34 条，status=None=本地埋点口径）', () => {
    const lines = readWindow();
    const calc = lines.filter(d => d.type === 'calc');
    expect(calc.length).toBeGreaterThanOrEqual(34);
    const bad = calc.filter(d => d.ok === false);
    expect(bad.length).toBe(0);
  });

  it('3.6 client_errors 10-14：4 条动态 import 失败=dev 源路径特征（用户侧环境项）', () => {
    expect(logExists('client_errors-2026-10-14.jsonl')).toBe(true);
    const lines = readLog('client_errors-2026-10-14.jsonl').split('\n').filter(l => l.trim());
    expect(lines.length).toBe(4);
    for (const l of lines) {
      const d = JSON.parse(l);
      expect(d.message).toContain('Failed to fetch dynamically imported module');
      expect(d.message).toContain('/src/engine/'); // dev 源路径特征
    }
  });
});
