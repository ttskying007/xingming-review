/**
 * 全局出站代理配置（B3752）
 *
 * **为什么需要这个模块：** 出站代理只应该负责"上外网"。用 undici 的裸 `ProxyAgent` 时，
 * 连 `http://127.0.0.1:3000/...`（服务端自调用自己的 HTTP API）也会被送进代理：
 * 实测本机 `HTTPS_PROXY=http://127.0.0.1:7897`（Clash）→ 服务端引擎拉 OSM 时报
 * `TypeError: fetch failed`（毫秒级）→ 水体/道路/桥塔全部 null。
 * 于是改用 `EnvHttpProxyAgent` + 显式 `noProxy`（回环永远直连）。
 *
 * 本模块只做**纯计算**（不 import undici、不读全局状态），便于测试锁住"回环一定要在
 * noProxy 里"这条规则；真正的 dispatcher 装配仍在 `server.ts`。
 */

/** 永远不允许走代理的主机（Node 侧自调用自己时用的就是这些） */
export const LOOPBACK_NO_PROXY = 'localhost,127.0.0.1,::1';

export interface OutboundProxyConfig {
  /** 上游代理地址（已 trim） */
  proxyUrl: string;
  /** 传给 EnvHttpProxyAgent 的 noProxy 串（继承 env + 强制回环） */
  noProxy: string;
}

/**
 * 解析出站代理配置。
 * @param env 进程环境（测试可注入）
 * @returns 无代理时返回 null（= 直连，不装 dispatcher）
 */
export function resolveOutboundProxyConfig(
  env: Record<string, string | undefined> = process.env,
): OutboundProxyConfig | null {
  if (env.OUTBOUND_PROXY_DISABLED) return null;
  const proxyUrl = (env.OUTBOUND_PROXY_URL || env.HTTPS_PROXY || env.http_proxy || '').trim();
  if (!proxyUrl) return null;

  const inherited = (env.NO_PROXY || env.no_proxy || '').trim();
  const parts = inherited
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const host of LOOPBACK_NO_PROXY.split(',')) {
    if (!parts.includes(host)) parts.push(host);
  }
  return { proxyUrl, noProxy: parts.join(',') };
}
