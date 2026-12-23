
/**
 * B2902 测试锁：licenseStore.init() 启动探测 fetch 硬超时（前端卡死 P0 修复）
 *
 * 用户实机：页面卡「正在校验登录状态…」30 秒后渲染进程僵死。
 * 根因：init() 内两个 fetch（GET /api/auth/status、POST /api/auth/session）无超时——
 * 弱网/代理黑洞/半开 TCP 时 fetch 永久 pending，initializing 恒 true，
 * AuthGate 永挂加载态（30s 兜底仅主线程存活时触发；悬挂请求拖死主线程时兜底同样失效）。
 *
 * 修复：initFetch() 包装 fetch 注入 AbortSignal.timeout(8000)（8s 与服务端 LLM 单次超时同量级，
 * 本机实测 <50ms、弱网 3G RTT×重试充裕）；非支持环境 try/catch 静默回退（优雅降级）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = () => readFileSync(join(root, 'src/stores/licenseStore.ts'), 'utf-8').split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));

describe('B2902 启动探测 fetch 硬超时锁', () => {
  it('initFetch 包装存在并注入 AbortSignal.timeout(8000)', () => {
    const c = src();
    expect(c).toContain('const INIT_FETCH_TIMEOUT_MS = 8000;');
    expect(c).toContain("signal: AbortSignal.timeout(INIT_FETCH_TIMEOUT_MS)");
    expect(c).toContain('function initFetch(input: string, init?: RequestInit): Promise<Response>');
  });

  it('非支持环境 try/catch 静默回退（老内核优雅降级）', () => {
    const c = src();
    expect(c).toMatch(/try \{[\s\S]*?return fetch\(input, \{ \.\.\.init, signal: AbortSignal\.timeout\(INIT_FETCH_TIMEOUT_MS\) \}\);[\s\S]*?\} catch \{[\s\S]*?return fetch\(input, init\);/);
  });

  it('init() 两条探测 fetch 均走 initFetch（status + session）；redeem/register 等用户主动操作不受限', () => {
    const c = src();
    expect(c).toContain("await initFetch('/api/auth/status')");
    expect(c).toContain("await initFetch('/api/auth/session'");
    // init 链路的启动探测 fetch 已全部收口到 initFetch（redeem/register 等用户主动行为不属于启动探测链）
    expect(c).not.toContain("await fetch('/api/auth/status')");
    expect(c).not.toContain("await fetch('/api/auth/session'");
  });

  it('超时注释落盘（根因与量级依据可追溯）', () => {
    const c = src();
    expect(c).toContain('B2902：启动探测 fetch 硬超时');
    expect(c).toContain('弱网/代理黑洞/半开 TCP');
  });
});
