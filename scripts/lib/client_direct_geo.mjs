/**
 * B5113 —— 红线 6 的**机器判据**：默认构建不得让浏览器直连地理上游
 *
 * AGENTS §十一 第 6 条：「服务端为地理出站唯一通道：客户端零直连地图瓦片/DEM/POI
 * （geo_keys.json 中的高德 key 不出现在浏览器网络栈）」。
 *
 * 源码里有两个**构建期逃生门**：
 *   - `VITE_GEO_DIRECT_FALLBACK=true` ⇒ 浏览器直连 `restapi.amap.com`，并去读 `/geo_keys.json` 取 key
 *     （见 `src/engine/fengshui/domestic_poi.ts`）；
 *   - `VITE_TILE_PROXY_ENABLED=false`  ⇒ 浏览器直连 `overpass-api.de`
 *     （见 `src/engine/fengshui/dem_client.ts`）。
 *
 * 它们本来是为「代理坏了就地降级」准备的，但 `.env` 里手滑一下，**发出去的构建就是违规的**；
 * 而既有锁只验证「未设该变量时运行期零请求」——**没人管“构建时变量是不是被设了”**。
 *
 * 本模块只做纯判断（便于单测）；阻断/告警由 `scripts/build_all.mjs` 执行。
 */

/** 违反红线 6 的构建开关（返回人读说明；空数组 = 合规） */
export function clientDirectGeoViolations(env = {}) {
  // 大小写不敏感：`TRUE` / `False` 这种写法**不能悄悄放过**（否则闸门对“手滑”无效）
  const norm = (v) => String(v ?? '').trim().toLowerCase();
  const directFallback = norm(env.VITE_GEO_DIRECT_FALLBACK) === 'true';
  const tileProxyOff = norm(env.VITE_TILE_PROXY_ENABLED) === 'false';
  const out = [];
  if (directFallback) {
    out.push('VITE_GEO_DIRECT_FALLBACK=true（浏览器将直连 restapi.amap.com 并读取 /geo_keys.json 取 key）');
  }
  if (tileProxyOff) {
    out.push('VITE_TILE_PROXY_ENABLED=false（浏览器将直连 overpass-api.de）');
  }
  return out;
}

/** 是否显式放行（`ALLOW_CLIENT_DIRECT_GEO=1`） */
export function clientDirectGeoAllowed(env = {}) {
  return String(env.ALLOW_CLIENT_DIRECT_GEO ?? '').trim() === '1';
}
