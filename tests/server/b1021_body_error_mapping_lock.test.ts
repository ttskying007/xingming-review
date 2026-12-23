/**
 * B1021 永久测试：body-parser 错误映射（服务端日志驱动迭代）
 *
 * 由来：`prod_server_err.log` 出现 `PayloadTooLargeError: request entity too large`
 * **完整堆栈**（Express 默认错误处理 = 500 + 栈刷屏），且 **畸形 JSON**
 * （`entity.parse.failed` / 下游 `SyntaxError`）此前**无映射**，同样落到默认处理。
 * 二者都是**请求侧**问题，应如实返回 413 / 400 并只记一行结构化日志。
 *
 * 本测试覆盖纯映射函数 `server/body_error.ts` 的三类分支与**顺序敏感**语义，
 * 并锁定 `server.ts` 已改用该函数（不重复内联判定）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  mapBodyError, isPayloadTooLarge, isJsonParseError, isClientDisconnect,
} from '../../server/body_error.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1021 body-parser 错误映射', () => {
  it('413：entity.too.large 或任意 status=413 → 413 + 可读文案', () => {
    for (const err of [
      { type: 'entity.too.large', message: 'request entity too large' },
      { status: 413 },
    ]) {
      const m = mapBodyError(err);
      expect(m.status).toBe(413);
      expect(m.error).toContain('过大');
      expect(isPayloadTooLarge(err)).toBe(true);
    }
  });

  it('400：畸形 JSON（entity.parse.failed / SyntaxError + status 400）→ 400 + 一行日志', () => {
    const cases = [
      { type: 'entity.parse.failed', message: 'Unexpected token } in JSON' },
      { status: 400, message: 'Unexpected end of JSON input' },
      { status: 400, message: 'Unexpected token a in JSON at position 3' },
    ];
    for (const err of cases) {
      const m = mapBodyError(err);
      expect(m.status, JSON.stringify(err)).toBe(400);
      expect(m.error).toContain('JSON');
      expect(m.logLine).toContain('[body]');
      expect(m.logLine).not.toContain('\n'); // 单行，不刷栈
      expect(isJsonParseError(err)).toBe(true);
    }
  });

  it('静默：客户端断开（aborted / timeout / ECONNRESET）→ silent，不写响应体', () => {
    for (const err of [
      { type: 'request.aborted' },
      { type: 'request timeout' },
      { message: 'socket hang up ECONNRESET' },
    ]) {
      const m = mapBodyError(err);
      expect(m.silent, JSON.stringify(err)).toBe(true);
      expect(m.status).toBeUndefined();
      expect(m.error).toBeUndefined();
      expect(isClientDisconnect(err)).toBe(true);
    }
  });

  it('顺序敏感：413 优先于 JSON 判定；非本类错误交回 Express（空映射）', () => {
    // 同时具备 413 与 parse 特征 → 以 413 为准
    expect(mapBodyError({ type: 'entity.too.large', status: 400, message: 'JSON parse' }).status).toBe(413);
    // 无关错误 → 空映射（调用方 next(err)）
    expect(mapBodyError({ status: 500, message: 'boom' })).toEqual({});
    expect(mapBodyError(null)).toEqual({});
    expect(mapBodyError(undefined)).toEqual({});
    // 同类判定互斥性
    expect(isJsonParseError({ type: 'entity.too.large' })).toBe(false);
    expect(isPayloadTooLarge({ type: 'entity.parse.failed' })).toBe(false);
  });

  it('接线锁：server.ts 注册 body_error 的工厂且不再内联判定分支', () => {
    const s = read('server.ts');
    // B3596：响应逻辑从 server.ts 内联代码抽成 `createBodyErrorHandler()` 工厂
    // （可单测 / 可用真 app 集成测；server.ts 只负责注册与把留痕接到 appendServerError）
    expect(s).toContain('import { createBodyErrorHandler } from "./server/body_error.ts";');
    expect(s).toContain('app.use(createBodyErrorHandler({ appendError: (line) => appendServerError(line) }));');
    expect(s).not.toContain('const mapped = mapBodyError(err);');
    const impl = read('server/body_error.ts');
    expect(impl).toContain('const mapped = mapBodyError(err);');
    // 注：/api/history 有**路由级** 413 处理（80MB 上限，注册在前，合法且更具体）⇒ 此处只锁全局处理器
    expect(impl.split('mapBodyError(err)').length - 1).toBe(1);   // 唯一判定点
    expect(impl).not.toContain('err?.type === "request.aborted"'); // 旧的全局断开判定已移除
    expect(s).toContain('limit: "80mb"') || expect(s).toContain('/api/history');
    // 三类状态码均可达（分支在实现里）
    expect(impl).toContain('mapped.status === 413');
    expect(impl).toContain('mapped.status === 400');
    expect(impl).toContain('mapped.silent');
  });
});
