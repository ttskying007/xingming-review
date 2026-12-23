/**
 * B4472 —— **缓存数据要自曝年龄**（B4463 的 OSM 预取缓存最多 24h）。
 *
 * 由来：B4463 让浏览器把水系/道路/桥塔预取结果缓存 24h（同地块重复分析省 8–24s）。
 * 但缓存里的 OSM 数据可能是**昨天**的：新增道路会改变「路冲/反弓」判据的结论，
 * 而界面上原本没有任何地方告诉用户"这份地图要素是缓存里的"。
 * 与 B4086（降级要说清后果）/B4197（缺数据三态）/B4444（可信度自曝）同一条线：
 * **数据来源与新鲜度必须可见**，否则用户会把 24h 前的路网当成"现在的地图"。
 *
 * 本模块只负责"把信息变成一句人话"，是否显示由面板决定。
 */

export interface OsmPrefetchInfo {
  /** 'idb' = 命中本机缓存；'network' = 本次出网获取 */
  source: 'idb' | 'network';
  /** 命中缓存时距写入的毫秒数（network 时缺省） */
  ageMs?: number;
}

/** 人类可读的年龄：<1 分钟 / N 分钟 / N 小时（保留一位小数） */
export function describeAge(ageMs: number): string {
  if (!Number.isFinite(ageMs) || ageMs < 0) return '';
  const min = ageMs / 60000;
  if (min < 1) return '不到 1 分钟';
  if (min < 60) return `${Math.round(min)} 分钟`;
  return `${(min / 60).toFixed(1)} 小时`;
}

/**
 * 返回要显示的一句话；`network`（本次实时取数）返回 null —— **实时数据不需要提示**（常显提示等于没有信息量，B4212）。
 */
export function describeOsmPrefetchNote(info?: OsmPrefetchInfo | null): string | null {
  if (!info || info.source !== 'idb') return null;
  const age = typeof info.ageMs === 'number' ? describeAge(info.ageMs) : '';
  return `水系/道路/桥塔来自本机缓存${age ? `（约 ${age}前获取）` : ''}：最多 24 小时，路网变化可能影响路冲/反弓判据；可在「设置 → 清除缓存」后重算`;
}
