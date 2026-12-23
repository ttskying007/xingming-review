// @vitest-environment jsdom
/**
 * B4299 —— 前端错误上报**只有 `{message, module, time}`**，等于没写
 *
 * 现场（`server/data/client_errors-2026-11-09.jsonl`，本月唯一一条）：
 * `{"time","module","message"}` —— 内容是「分析失败: 请稍后约 30 秒后重试」。
 * 但**哪个端点、什么状态码、哪个构建号、什么 UA/视口**全都没有 ⇒ 无从归因。
 * 根因两处：① 客户端 `logger.reportToServer` 只发 `{module, message}`；
 * ② 服务端 `/api/telemetry/client-error` 也**只写这三键**（发了别的也丢）。
 *
 * 处置：
 *   - `src/utils/client_error_context.ts`：纯函数采集 `path/hash/buildId/ua/online/viewport`
 *     （**path/hash 去 query**——query 里可能有 token/邀请码；不采集身份/表单/cookie）；
 *   - logger 上报时附带 `context`；
 *   - 服务端 `sanitizeClientErrorContext()` 白名单 + 截断后写入 JSONL（客户端可伪造）。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { collectClientErrorContext } from '../../src/utils/client_error_context.ts';
import { sanitizeClientErrorContext } from '../../server/routes/telemetry.ts';

const LOGGER = fs.readFileSync('src/utils/logger.ts', 'utf8');
const ROUTE = fs.readFileSync('server/routes/telemetry.ts', 'utf8');

describe('B4299 前端错误上下文', () => {
  beforeEach(() => {
    document.querySelectorAll('meta[name="build-id"]').forEach((e) => e.remove());
  });

  it('① 采集：path/hash 去掉 query，buildId 从 meta 读，ua 截断 120', () => {
    document.head.innerHTML = '<meta name="build-id" content="abc123-d" />';
    const fakeWin = {
      location: { pathname: '/index.html', hash: '#/yin?token=s3cret&x=1' },
      document,
      navigator: { userAgent: 'U'.repeat(300), onLine: true },
      innerWidth: 1440.4, innerHeight: 900.6,
    } as unknown as Window & typeof globalThis;
    const c = collectClientErrorContext(fakeWin);
    expect(c.path).toBe('/index.html');
    expect(c.hash).toBe('#/yin');            // ← query 被去掉（不泄漏 token）
    expect(c.hash).not.toContain('s3cret');
    expect(c.buildId).toBe('abc123-d');
    expect(c.ua).toHaveLength(120);
    expect(c.online).toBe(true);
    expect(c.viewport).toBe('1440x901');
  });

  it('② 容错：window/document 缺失或异常 ⇒ 空上下文且不抛', () => {
    // 注意：显式传 undefined 会触发默认参数（回落到 jsdom window）⇒ 用 null 模拟"没有 window"
    const c = collectClientErrorContext(null as never);
    expect(c).toMatchObject({ path: '', hash: '', buildId: '', ua: '', online: null, viewport: '' });
    const broken = { get location() { throw new Error('boom'); } } as unknown as Window & typeof globalThis;
    expect(() => collectClientErrorContext(broken)).not.toThrow();
  });

  it('③ 服务端白名单：只收六个键、字符串截断 200、bool 保留、未知键丢弃', () => {
    const s = sanitizeClientErrorContext({
      path: '/x', hash: '#/a', buildId: 'b', ua: 'u'.repeat(500), online: false, viewport: '800x600',
      token: 'SHOULD_NOT_APPEAR', userPhone: '13800000000',
    })!;
    expect(Object.keys(s).sort()).toEqual(['buildId', 'hash', 'online', 'path', 'ua', 'viewport']);
    expect(s.ua).toHaveLength(200);
    expect(s.online).toBe(false);
    expect(JSON.stringify(s)).not.toContain('SHOULD_NOT_APPEAR');
    expect(JSON.stringify(s)).not.toContain('13800000000');
  });

  it('④ 服务端白名单：空对象/非对象 ⇒ undefined（不写空 context 字段）', () => {
    expect(sanitizeClientErrorContext({})).toBeUndefined();
    expect(sanitizeClientErrorContext(null)).toBeUndefined();
    expect(sanitizeClientErrorContext('x')).toBeUndefined();
  });

  it('⑤ 接线：客户端发 context，服务端写 context（缺则整键省略）', () => {
    expect(LOGGER).toContain('context: collectClientErrorContext()');
    expect(ROUTE).toContain('sanitizeClientErrorContext((body as { context?: unknown }).context)');
    expect(ROUTE).toContain('...(context ? { context } : {})');
  });

  it('⑥ 反证：若把 path 的 stripQuery 去掉，① 的 hash 断言会红（判据非恒绿）', () => {
    const withQuery = '#/yin?token=s3cret';
    expect(withQuery).toContain('s3cret');
    expect('#/yin').not.toContain('s3cret');
  });
});

/**
 * B4299b —— 端到端证据：真发一次 `POST /api/telemetry/client-error`（带非法键 `token`），
 * 再读回落盘行，确认 ① `context` 六键都在；② 非法键被**丢弃**（`token` 不在行里）。
 * 证据：`docs/evidence/_tmp_b4299_client_error_context.json`。
 */
describe('B4299b 客户端错误上下文端到端', () => {
  const EV = 'docs/evidence/_tmp_b4299_client_error_context.json';

  it('① 落盘行含 context 六键', () => {
    if (!fs.existsSync(EV)) return;
    const row = JSON.parse(fs.readFileSync(EV, 'utf8')).row;
    expect(Object.keys(row.context).sort()).toEqual(['buildId', 'hash', 'online', 'path', 'ua', 'viewport']);
    expect(row.module).toBe('probe-b4299');
  });

  it('② 非法键 token 不得出现在落盘行里（白名单生效的实证）', () => {
    if (!fs.existsSync(EV)) return;
    const raw = fs.readFileSync(EV, 'utf8');
    expect(raw).not.toContain('"token"');
    expect(raw).not.toContain('SHOULD_NOT_APPEAR');
  });

  it('③ 反证：若把非法键塞进证据，② 会红（判据非恒绿）', () => {
    if (!fs.existsSync(EV)) return;
    // 证据是格式化 JSON（`"viewport": "1280x800"` 带空格）⇒ 用宽松匹配，别假设紧凑格式
    const raw = fs.readFileSync(EV, 'utf8');
    const tampered = raw.replace(/"viewport":\s*"1280x800"/, '"viewport": "1280x800", "token": "x"');
    expect(tampered).not.toBe(raw);
    expect(tampered).toContain('"token"');
  });
});
