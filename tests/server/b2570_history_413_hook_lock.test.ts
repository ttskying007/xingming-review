/**
 * B2570 锁：/api/history 80mb parser 413 日志钩子（B1878/B1910 同构收尾）
 *
 * 背景：prod_server_err.log 一条无上下文 PayloadTooLargeError（堆栈无路由）——
 * 全局 10mb（B1878 verify 钩子）与 /api/admin/payment 12mb（B1910）均有日志，
 * 唯 /api/history 80mb parser 超限时无路径上下文。本锁保证三 parser 钩子齐全。
 *
 * 锁：①history parser 带 verify 钩子+limit 80mb；②三 parser 并存（10/12/80mb）；
 * ③B2570 注释锚。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2570 history 413 钩子锁（B3502 迁移后口径）', () => {
  it('history 路由仍放宽到 80mb（上限语义不变）', () => {
    const src = read('server.ts');
    expect(src).toContain('app.use("/api/history", express.json({ limit: "80mb" }))');
  });

  it('三 parser 并存（10mb 全局/12mb admin payment/80mb history），且均已去掉误用的 verify 钩子', () => {
    const src = read('server.ts');
    expect(src).toContain('limit: "10mb"');
    expect(src).toContain('limit: "12mb"');
    expect(src).toContain('limit: "80mb"');
    // B3498：`verify` 第 4 参是 encoding 不是 error，旧钩子每请求都打日志 → 必须不存在
    expect(src).not.toMatch(/verify:\s*\([^)]*_buf,\s*err\s*\)/);
    // 注：`[body-parser:history]` 字样仍会出现在解释性注释里 —— 只断言**代码**不再有钩子（上面的正则）
  });

  it('413 上下文改由全局错误中间件留痕（method/url/content-length + 落盘）', () => {
    const src = read('server.ts');
    // B3596：留痕行在 body_error.ts 的工厂里，server.ts 只接 appendError
    expect(src).toContain('appendError: (line) => appendServerError(line)');
    expect(read('server/body_error.ts')).toContain('content-length=${len}');
    expect(src).toContain('appendServerError(line)');
    // 413 与 JSON 解析失败的**语义区分**仍在（迁到 body_error.ts 的 logLine）
    const bodyErr = read('server/body_error.ts');
    expect(bodyErr).toContain('413 entity too large');
    expect(bodyErr).toContain('请求体 JSON 解析失败');
  });
});
