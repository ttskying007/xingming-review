/**
 * B3752 — 全局出站代理把**回环地址**也代理掉 → 服务端自调用（OSM 代理）恒 `fetch failed`
 *
 * 实测：`HTTPS_PROXY=http://127.0.0.1:7897`（Clash）时 `new ProxyAgent(...)` 会把
 * `http://127.0.0.1:3000/api/geo/overpass-proxy` 也送进 Clash → `TypeError: fetch failed`，
 * 毫秒级失败 → OSM 水体/道路/桥塔全部 null。
 * （B3750 修的是"相对 URL"，这里是**第二个独立断点**：URL 对了，但连接被代理拦掉。）
 *
 * 说明：这里锁的是**配置决策**（`resolveOutboundProxyConfig` 纯函数）+ 装配点，
 * 真实 dispatcher 行为在部署后由接口实测验证（见台账 B3752 的实机数字）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { resolveOutboundProxyConfig, LOOPBACK_NO_PROXY } from '../../server/outbound_proxy';

const ROOT = process.cwd();

describe('B3752 回环必须绕开出站代理', () => {
  it('锁1：回环永远进 noProxy（即使 env 没配 NO_PROXY）', () => {
    const c = resolveOutboundProxyConfig({ HTTPS_PROXY: 'http://127.0.0.1:7897' });
    expect(c).not.toBeNull();
    for (const host of LOOPBACK_NO_PROXY.split(',')) {
      expect(c!.noProxy.split(',')).toContain(host);
    }
  });

  it('锁2：继承用户 NO_PROXY 且不重复', () => {
    const c = resolveOutboundProxyConfig({ http_proxy: 'http://p:1', NO_PROXY: 'example.com, 127.0.0.1' });
    const parts = c!.noProxy.split(',');
    expect(parts).toContain('example.com');
    expect(parts.filter((p) => p === '127.0.0.1').length).toBe(1);
    expect(parts).toContain('localhost');
  });

  it('锁3：无代理 / 显式禁用 → null（不装 dispatcher，保持直连）', () => {
    expect(resolveOutboundProxyConfig({})).toBeNull();
    expect(resolveOutboundProxyConfig({ HTTPS_PROXY: 'http://p:1', OUTBOUND_PROXY_DISABLED: '1' })).toBeNull();
    expect(resolveOutboundProxyConfig({ OUTBOUND_PROXY_URL: 'http://p:2' })!.proxyUrl).toBe('http://p:2');
  });

  it('锁4：server.ts 装配点必须用 EnvHttpProxyAgent（不许退回裸 ProxyAgent）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
    expect(s).toContain('resolveOutboundProxyConfig');
    expect(s).toContain('EnvHttpProxyAgent');
    expect(s).not.toMatch(/setGlobalDispatcher\(new ProxyAgent\(/);
  });
});
