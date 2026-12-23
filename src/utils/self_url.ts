/**
 * 服务端自调用 URL（B3755）
 *
 * **背景（两次栽在同一处）：**
 * `fetch('/api/geo/overpass-proxy')` 这类**相对路径**在浏览器里天然是同源，但在 **Node 里直接抛
 * `Failed to parse URL`** —— 且调用点普遍包着 `catch { return null }`，于是表现为"毫秒级失败 / 静默无数据"，
 * 极难与"上游不可用"区分。已确诊两处：
 *  - `dem_client.postOverpassAttempt`（B3750）：真实水系/道路因此**从未进来**；
 *  - `yin/satellite_index.fetchBand`（B3755）：NDWI/NDVI 栅格**恒 null**（1ms 返回），
 *    "卫星水体交叉校验"一直空转；`audit/fallback_log.flushFallbacks` 同理（兜底审计只收到浏览器侧记录）。
 *
 * **规则**：`src/engine/**` 里凡是"服务端也会跑"的代码，打自己的 HTTP API 一律用 `selfUrl()`。
 * 纯浏览器组件（components/hooks/services）保持相对路径（同源，零配置）。
 */

/** 本机回环基址（仅 Node 侧有意义；容器/多实例部署用 `XMSY_SELF_BASE` 覆盖） */
export function selfBase(): string {
  if (typeof window !== 'undefined') return '';
  const base = process.env.XMSY_SELF_BASE || `http://127.0.0.1:${process.env.PORT || 3000}`;
  return base.replace(/\/+$/, '');
}

/**
 * 浏览器 → 原样返回相对路径；Node → 拼成绝对回环 URL。
 * @param path 必须是以 `/` 开头的站内路径
 */
export function selfUrl(path: string): string {
  const base = selfBase();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
