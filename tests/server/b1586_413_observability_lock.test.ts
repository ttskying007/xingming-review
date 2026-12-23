/**
 * B1586 永久锁：413 PayloadTooLargeError 可观测性 + 运行日志批扫登记（长期职责）
 *
 * 缺口来源（B1586 运行日志批扫，AGENTS.md 13.1 第 7 条）：
 *  - prod_server_err.log 发现 PayloadTooLargeError: request entity too large
 *    （express.json 10mb 全局上限触发）——错误栈仅含 body-parser/express 帧，
 *    **无请求路径与 content-length**，无法定位是哪个端点超限，诊断不友好。
 *  - 修复：全局 express.json 挂 verify 钩子，超限时记录
 *    `[body-parser] 413 entity too large: <METHOD> <URL> content-length=<N>`。
 *    不放宽 10mb 上限（安全边界保持，/api/history 已单独 80mb）。
 * 日志画像登记（诚实化）：
 *  - tile-proxy 上游失败（terarium 404）：B1407 治理范围已知项，无新增类型；
 *  - chat_log-*.jsonl 不存在：AI 聊天五出口入队机制在（server.ts logChat），
 *    无文件=部署以来无使用记录，非代码缺失；
 *  - user_activity 止于 20260925：B1358/B1560 已扫，10 月无新行为日志。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SERVER = readFileSync(resolve(__dirname, '../../server.ts'), 'utf-8');
const BODY_ERR_SRC = readFileSync(resolve(__dirname, '../../server/body_error.ts'), 'utf-8');
const ERRLOG = readFileSync(resolve(__dirname, '../../server/data/prod_server_err.log'), 'utf-8');

describe('B1586 413 可观测性锚', () => {
  it('锁1 413 上下文留痕改由错误中间件承担（B3498 修 verify 误用后）', () => {
    // B3498 定谳：`express.json({verify})` 第 4 参是 encoding 不是 error，
    // 原 `if (err)` 恒真 → 每个请求都打 parser-error（假日志）。钩子已删，
    // 413 的 method/url/content-length 改由全局错误中间件记录并落 server_errors。
    expect(SERVER).not.toMatch(/verify:\s*\([^)]*_buf,\s*err\s*\)/);
    // B3596：留痕构造移入 body_error.ts 的工厂；server.ts 负责把 appendError 接到 appendServerError
    expect(SERVER).toContain('appendError: (line) => appendServerError(line)');
    expect(BODY_ERR_SRC).toContain('content-length=${len}');
    expect(BODY_ERR_SRC).toContain('appendError(line)');
    // 语义标签仍在（B3502 放回 body_error 的 logLine，供日志区分 413 与 JSON 解析失败）
    const BODY_ERR = BODY_ERR_SRC;
    expect(BODY_ERR).toContain('413 entity too large');
    // 上限不放宽：全局 10mb 保持（安全边界）；/api/history 单独 80mb 保持
    expect(SERVER).toContain('limit: "10mb"');
    expect(SERVER).toContain('limit: "80mb"');
  });

  it('锁2 err.log 证据锚：PayloadTooLargeError 无路径上下文（修复前画像）在场', () => {
    expect(ERRLOG).toContain('PayloadTooLargeError: request entity too large');
    // 修复前栈帧不含任何 /api 路径（证明确实无上下文）
    const stackLines = ERRLOG.split('\n').filter((l) => l.includes('at '));
    expect(stackLines.length).toBeGreaterThan(0);
    expect(stackLines.some((l) => l.includes('/api/'))).toBe(false);
  });
});
