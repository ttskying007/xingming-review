import { describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * B3498 — 服务端错误留痕 + 修掉「每个请求都打 parser-error」的假日志
 *
 * 取证需求：10-22 的 `user_activity-20261022.jsonl` 有 2 条 `POST /api/fengshui/yin` **500**，
 * 但只有状态码、没有原因（activityLog 不记异常文本，prod_server*.log 停在 8-22）→ 查不动。
 * 处置：把 console.error 一并落 `server/data/server_errors-YYYY-MM-DD.jsonl`（含 message+stack 摘要）。
 *
 * 实跑验证（dist，ERROR_LOG_FILE 指向临时文件）：
 *   正常请求（login / auth/status / moduleLabels）→ 错误日志 **0 行**；
 *   真实 500（合婚传非法时间）→ **1 行**，含 `Error: Invalid time value` + worker 栈；
 *   413（11MB body）→ **1 行**，含 `POST /api/calculate content-length=11534346`。
 */
describe('B3498 服务端错误留痕', () => {
  it('锁1：appendServerError 写 JSONL（含 ts/text），且写盘失败不抛错', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3498-'));
    const file = join(dir, 'err.jsonl');
    process.env.ERROR_LOG_FILE = file;
    const mod = await import('../../server/error_log.ts');
    mod.appendServerError('boom-1');
    mod.appendServerError('boom-2', new Error('inner'));
    const lines = readFileSync(file, 'utf8').trim().split('\n');
    expect(lines).toHaveLength(2);
    const first = JSON.parse(lines[0]);
    expect(typeof first.ts).toBe('number');
    expect(first.text).toBe('boom-1');
    expect(JSON.parse(lines[1]).extra).toContain('inner');
    // 不可写路径不得抛错
    process.env.ERROR_LOG_FILE = join(dir, 'no-such-dir', '\u0000bad', 'x.jsonl');
    expect(() => mod.appendServerError('x')).not.toThrow();
    delete process.env.ERROR_LOG_FILE;
  });

  it('锁2：ERROR_LOG=0 时完全关闭（不建文件）', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'b3498-off-'));
    const file = join(dir, 'off.jsonl');
    process.env.ERROR_LOG = '0';
    process.env.ERROR_LOG_FILE = file;
    const mod = await import('../../server/error_log.ts');
    mod.appendServerError('should-not-write');
    expect(existsSync(file)).toBe(false);
    delete process.env.ERROR_LOG;
    delete process.env.ERROR_LOG_FILE;
  });

  it('锁3：server.ts 启动即挂捕获，且 413/400 分支带端点上下文落盘', () => {
    const src = readFileSync('server.ts', 'utf8');
    expect(src).toContain('installConsoleErrorCapture();');
    expect(src).toContain('appendServerError(line)');
    // B3596：响应 + 留痕逻辑抽到 body_error.ts 的工厂，server.ts 只注册并接 appendServerError；
    // 因此"中间件要拿到 req（能记 method/url）"这条能力断言改到实现文件里查。
    expect(src).toContain('createBodyErrorHandler({ appendError: (line) => appendServerError(line) })');
    const impl = readFileSync('server/body_error.ts', 'utf8');
    expect(impl).toContain('req: { method?: string; url?: string; headers?: Record<string, unknown> }');
    expect(impl).toContain('content-length=${len}');
    expect(impl).toContain('appendError(line)');
  });

  it('锁4：body-parser verify 钩子的错误实现不得回归（第 4 参是 encoding 不是 err）', () => {
    const src = readFileSync('server.ts', 'utf8');
    // 反证：不得再出现 `verify: (req, _res, _buf, err)` 这种把 encoding 当 error 的写法
    expect(src).not.toMatch(/verify:\s*\([^)]*_buf,\s*err\s*\)/);
    expect(src).toContain("app.use(express.json({ limit: \"10mb\" }));");
  });
});
