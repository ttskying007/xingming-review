// B1878 锁：日志驱动迭代批（20260928-30 三日 user_activity 扫描）
// 发现：①dev server 进程陈旧致 B1852/B1866 服务端修复未生效
// （重启自愈，运维项）；②B1586 413 日志误标——verify 钩子把
// 一切 parser err（SyntaxError/空 body）都标成「413 entity too
// large」，污染日志语义（本批修复：按 err.type 区分标注）。
// ③残留探针进程清理（运维项）。④诚实登记不修：502 copernicus
// （出站代理未配，历批已登记）、401 攻击扫描（authGuard 已拦）。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('B1878 日志批', () => {
  it('1.1 413 与 JSON 解析失败按 err.type 区分（B3502 迁移到 body_error 纯函数）', () => {
    // B3498：verify 钩子把 encoding 当 error，每请求误报 → 已删；
    // 语义区分能力本身保留在 body_error.ts（isPayloadTooLarge/isJsonParseError + 各自 logLine），
    // 上下文（method/url/content-length）由 server.ts 错误中间件补。
    const be = readFileSync(join(process.cwd(), 'server/body_error.ts'), 'utf-8');
    expect(be).toContain('entity.too.large');
    expect(be).toContain('413 entity too large');
    expect(be).toContain('请求体 JSON 解析失败');
    // B3596：上下文（method/url/content-length）随响应逻辑一起搬进 body_error.ts 的工厂，
    // server.ts 只负责注册并接 appendServerError → 能力断言改查实现文件 + 接线
    expect(be).toContain('content-length=${len}');
    expect(be).toContain('appendError(line)');
    const s = readFileSync(join(process.cwd(), 'server.ts'), 'utf-8');
    expect(s).toContain('appendError: (line) => appendServerError(line)');
  });

  it('1.2 tile_proxy GET /api/dem/elevation 405 语义化（B1852 修复在场）', () => {
    const s = readFileSync(join(process.cwd(), 'server/routes/tile_proxy.ts'), 'utf-8');
    expect(s).toMatch(/Method Not Allowed[\s\S]*\/api\/dem\/elevation 仅支持 POST/);
  });

  it('1.3 announcement-quad 合并端点在 content.ts（B1866 修复在场）', () => {
    const s = readFileSync(join(process.cwd(), 'server/routes/content.ts'), 'utf-8');
    expect(s).toContain('/api/content/announcement-quad');
  });

  it('1.4 telemetry 上报 keepalive + beacon 兜底（前端降级链完整）', () => {
    const s = readFileSync(join(process.cwd(), 'src/services/telemetry.ts'), 'utf-8');
    expect(s).toContain('sendBeacon');
    expect(s).toContain('keepalive');
  });
});
