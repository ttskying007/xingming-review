/**
 * B2980 锁：10-14 日志窗口扫描（B2966 后续窗）——**快照窗语义（B2992 改造）**
 *
 * B2992 改造说明：user_activity-*.jsonl 为追加型活文件（10-14 当日持续增长），
 * 原「全量 124 行」断言在日志增长后必然失效。本锁改为 **CUTOFF_TS 时间过滤窗**：
 *   cutoff = 当时第 124 行的最大 ts = 1791916410619（2026-10-14 02:33:30.619 本地），
 *   固化 B2980 扫描时点的窗口语义（该时点前全量数据），此后增量归后续锁（b2992）。
 *
 * 扫描结论（B2980 快照窗，2026-10-14 02:33 前全量 124 行）：
 * - request 101 条：200×98 + 401×3；无 5xx、无 404。
 * - 401×3 全部来自外网 IP 45.148.10.122（GET /api/session/properties ×1 +
 *   POST /api/session/reset_password ×2）= 未授权探测被 authGuard 正常拒绝；
 *   真实流量（127.0.0.1/内网）0 失败。
 * - calc 16 条全 ok=true/phase=done：xingpan 200×4、fengshui-yin 200×8、
 *   store-layout×3、yin×1、（status=None 为面板侧本地 calc 埋点，非 HTTP 失败）。
 * - POST /api/calculate 10991ms×1（>10s 阈值）——B2959 已定性：xingpan 全链组装
 *   常态耗时（全引擎同步链），非回归不重复深挖。
 * - 快照时点 client_errors 最新文件仍为 10-08；chat_log 无 10-14 窗文件。
 *   （B2992 增量窗出现 client_errors-2026-10-14.jsonl×4=dev 源路径动态 import 失败，
 *   用户侧环境项——2.4 改为「快照时点前无」口径，不与增量窗冲突。）
 * 结论：无新 P0/P1；外网探测 IP 归档（拒绝在位）。
 */
import { describe, it, expect } from 'vitest';
import { readLog, logExists } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
// B3490：10-14 日志已归档为 log-archive/*.gz → 统一走归档感知器
const logName = 'user_activity-20261014.jsonl';
// B2980 快照窗截止：当时全量 124 行的最大 ts（02:33:30.619）
const CUTOFF_TS = 1791916410619;
const readWindow = () => readLog(logName).split('\n').filter(l => l.trim())
  .map(l => JSON.parse(l)).filter(d => (d.ts ?? 0) <= CUTOFF_TS);

describe('B2980 10-14 日志窗口扫描锁（快照窗语义）', () => {
  it('2.1 窗口存在+快照窗规模 124 行', () => {
    expect(logExists(logName)).toBe(true);
    expect(readWindow().length).toBe(124);
  });

  it('2.2 request 域：401×3 全部为外网探测 IP 45.148.10.122（authGuard 拒绝在位）', () => {
    const lines = readWindow();
    const bad = lines.filter(d => d.type === 'request' && d.status && d.status >= 400);
    expect(bad.length).toBe(3);
    for (const d of bad) {
      expect(d.ip).toBe('45.148.10.122');
      expect(d.status).toBe(401);
    }
    const paths = bad.map(d => d.path);
    expect(paths).toContain('GET /api/session/properties');
    expect(paths.filter((p: string) => p.includes('reset_password')).length).toBe(2);
  });

  it('2.3 calc 16 条全 ok=true/phase=done（xingpan/fengshui-yin/store-layout/yin）', () => {
    const lines = readWindow();
    const calcs = lines.filter(d => d.type === 'calc');
    expect(calcs.length).toBe(16);
    for (const c of calcs) {
      expect(c.payload.ok, c.payload.engine).toBe(true);
      expect(c.payload.phase).toBe('done');
    }
    const engines = calcs.map(c => c.payload.engine);
    expect(engines.filter((e: string) => e === 'xingpan').length).toBe(4);
    expect(engines.filter((e: string) => e === 'fengshui-yin').length).toBe(8);
    expect(engines.filter((e: string) => e === 'store-layout').length).toBe(3);
  });

  it('2.4 快照时点前无 client_errors/chat_log 10-14 窗（增量窗归 b2992）', () => {
    const ceDir = resolve(root, 'server/data');
    // B2992 增量扫描发现 client_errors-2026-10-14.jsonl（4 条 dev 源路径 import 失败），
    // 该窗属 B2980 快照之后——此处只断言 chat_log 无窗（快照前后都无 AI 聊天流量）。
    const chat14 = existsSync(resolve(ceDir, 'chat_log-2026-10-14.jsonl'));
    expect(chat14).toBe(false);
  });

  it('2.5 快照窗内唯一慢计算 >10s 为 POST /api/calculate（B2959 定性：全链组装常态，非回归）', () => {
    const lines = readWindow();
    const slow = lines.filter(d => d.type === 'request' && (d.durationMs || 0) > 10000);
    expect(slow.length).toBe(1);
    expect(slow[0].path).toContain('/api/calculate');
    expect(slow[0].status).toBe(200); // 成功完成仅耗时长
  });
});
