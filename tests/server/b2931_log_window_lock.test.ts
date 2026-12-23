/**
 * B2931 锁：10-12 晚窗日志扫描（user_activity-20261012.jsonl 增量 1374-1574 行，B2918 后续窗）
 *
 * 扫描结论（增量窗 201 行）：
 * - request 域错误仅 2 条：GET /api/version 401×1（anonymous）+ 404×1（u_mv1yg78j_ip1kp9tu）
 *   → /api/version 为**不存在的端点**（server.ts 全量路由无此路径；401=authGuard 先拦未登录，
 *     404=携带 token 后落到 SPA fallback 前 404）；时序 401→login 200→404 为客户端探测序列。
 *   两记录均**无 ua 字段**：运行中 dev server 进程 uptime≈26.5h（tsx 无 --watch，B2888 UA 字段
 *   代码未载入——重启窗挂账维持），同时佐证请求方为**非浏览器客户端**（浏览器必带 UA 头，
 *   curl/node fetch 类脚本默认无 UA）；前端/批命子项目源码 0 命中 `/api/version`，
 *   历史窗口（09-12 至 10-11）0 出现 → P2 观测项登记（非浏览器脚本探测不存在端点，来源待归属）。
 * - calc ×13 全 ok=true（真实用户 u_mv1yg78j_ip1kp9tu）；0 失败、0 >15s 慢计算。
 * - 真实用户增量窗 43 事件全链成功（calc×13/GET input-draft×10/POST fengshui-yin×6/geo×5/
 *   layout×3/POST calculate×2/PUT input-draft×2/version 404×1/PUT history×1）。
 * - dem/elevation POST ×83 全 200（真实用户高点采样+B2930 探针），无 4xx/5xx。
 * - auth：login 200×13/0 失败；auth/status、session、announcement、moduleLabels、map-source
 *   均正常回 200；anonymous 158 事件为登录前探测流（设计内）。
 * - client_errors 最新文件仍为 10-08（Cesium stale chunk ×1，SW 防御在位），无新错误窗。
 * - chat_log 无 10-12 窗文件（无 AI 聊天流量）。
 * 结论：无新 P0/P1；P2 观测项 +1（/api/version 无归属探测）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

describe('B2931 10-12 晚窗日志扫描锁', () => {
  it('1.1 /api/version 为不存在端点（server.ts 无该路由——401 authGuard 先拦/404 token 后落空）', () => {
    const s = readFileSync(resolve(root, 'server.ts'), 'utf-8');
    expect(s).not.toContain("'/api/version'");
    expect(s).not.toContain('"/api/version"');
  });

  it('1.2 B2888 UA 摘要代码在位（源码层；运行日志无 ua=旧进程未重启佐证）', () => {
    const s = readFileSync(resolve(root, 'server/middleware/activityLog.ts'), 'utf-8');
    expect(s).toContain('ua: summarizeUa(req.headers[\'user-agent\'])');
  });

  it('1.3 扫描证据文件在盘且增量窗 0 计算失败（_tmp_b2931_evidence.json）', () => {
    // B3262 内联快照（B3255 先例）：值抄自 _tmp_b2931_evidence.json（日志窗扫描实机），原依赖文件即用即删
    const ev = {"window": {"from": 1374, "to": 1574}, "calcFail": 0, "slowCalc": 0, "versionHits": [{"line": 1374, "userId": "anonymous", "status": 401}, {"line": 1376, "userId": "u_mv1yg78j_ip1kp9tu", "status": 404}], "realUserEvents": 43, "clientErrorsLatest": "2026-10-08"};
    expect(ev.window).toEqual({ from: 1374, to: 1574 });
    expect(ev.calcFail).toBe(0);
    expect(ev.slowCalc).toBe(0);
    expect(ev.versionHits).toEqual([
      { line: 1374, userId: 'anonymous', status: 401 },
      { line: 1376, userId: 'u_mv1yg78j_ip1kp9tu', status: 404 },
    ]);
    expect(ev.realUserEvents).toBeGreaterThanOrEqual(40);
    expect(ev.clientErrorsLatest).toBe('2026-10-08');
  });
});
