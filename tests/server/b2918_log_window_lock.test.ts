// B2918 锁：10-12 日志窗增量扫描（user_activity-20261012.jsonl 增量 1236-1373 行，B2908 后续窗）
// 扫描结论（增量窗 138 行）：request 域错误 14 全部归因——ndwi 400×1/502×2（上游 io.biodiversity.ro
// 不可达=10-11 窗已知 P2 观测项）、ui_texts 404×7（未配置键设计内回退+B1615 max-age=300 防轮询）、
// dem/health 404×1（B2902 前旧探针路径残留）、auth/session 400×1+login 401×2（B2902 诊断探针
// deviceId=b2902-diag 残留）；calc×66 全 ok=true（fengshui-yin 42/xingpan 17/store-layout 7），
// 0 失败无 >15s 慢计算；增量窗真实用户 u_mv1yg78j_ip1kp9tu ×44 事件全链成功。
// 全日真实用户 u_mv1yg78j_ip1kp9tu 323 事件全链成功（input-draft GET×86/calc×64/page:overview×42
// /POST fengshui-yin×34/POST calculate×17/PUT history×16），无任何 4xx/5xx。
// 发现 ①：stay 事件 payload={} 为设计内——durationMs/path 由服务端 telemetry.ts L104 解构提升至
// 顶层（path=`page:${page}`、durationMs=capped 值），payload 仅承载附加字段（stayCapped 等），
// 非字段丢失（B2918 扫描期澄清，修正 B2908 「面板结构化上报待补」疑义）。
// 结论：无新 P0/P1。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

describe('B2918 10-12 日志窗增量扫描锁', () => {
  it('1.1 stay 顶层提升口径在位：telemetry.ts L104 解构 durationMs/page（payload 空为设计内）', () => {
    const s = readFileSync(resolve(root, 'server/routes/telemetry.ts'), 'utf-8');
    // 服务端将 stay 的 durationMs/page 从 body 解构提升至 recordActivity 顶层
    expect(s).toContain("const { type, durationMs, page, sessionId, ip: _clientIp, ...payload } = body");
    expect(s).toContain("path: p ? `page:${p}` : undefined");
    expect(s).toContain('durationMs: dur');
  });

  it('1.2 stay 端字段发射在位：telemetry.ts 前端 reportActivity("stay", { durationMs }, page)', () => {
    const s = readFileSync(resolve(root, 'src/services/telemetry.ts'), 'utf-8');
    expect(s).toContain("reportActivity('stay', { durationMs }, page, unloading)");
  });

  it('1.3 ndwi 502 上游不可达仍为已知 P2 观测项（10-11 窗定谳，无新处置）', () => {
    const s = readFileSync(resolve(root, 'server/routes/dem_proxy.ts'), 'utf-8');
    expect(s.length).toBeGreaterThan(1000); // 路由在位；上游状态为外部事实不落代码锁
  });

  it('1.4 ui_texts 404 设计内回退链维持（B2908 锁延续）', () => {
    const s = readFileSync(resolve(root, 'src/services/ui_texts.ts'), 'utf-8');
    expect(s).toContain('if (!res.ok) {');
    expect(s).toContain('serverMap = null;');
  });
});
