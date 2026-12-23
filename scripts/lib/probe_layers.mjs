/**
 * B4682 —— 遍历 leaflet 地图元素的**去重**助手。
 *
 * 为什么必须有：`L.Marker` / `L.Circle` / `L.Polyline` 挂在 **on-map LayerGroup** 上时，
 * 会同时注册进 `map._layers`（Leaflet 把 child 也交给 map）⇒ 递归 `eachLayer` 会把同一对象数两遍。
 * 本仓已因此误判 **三次**：B4654（标记 460 实为 228×2）、B4660（"标签不存在"）、B4681（"圆圈两份"）。
 *
 * 用法（探针里）：
 *   const { collectUniqueLayers, countByKind } = await import('./lib/probe_layers.mjs');
 *   const items = collectUniqueLayers(map);        // 每个对象只出现一次
 *   const n = countByKind(items, 'circle');        // 按 leaflet 类型计数
 */

/** 收集 map 下所有叶子对象（marker/circle/polyline/…），**按对象身份去重** */
export function collectUniqueLayers(map, { maxDepth = 8 } = {}) {
  const seen = new Set();
  const out = [];
  const push = (l) => {
    if (seen.has(l)) return;
    seen.add(l);
    out.push(l);
  };
  const walk = (container, depth) => {
    if (!container?.eachLayer || depth > maxDepth) return;
    container.eachLayer((l) => {
      if (!l) return;
      // 组：继续下钻；叶子：收下
      const isGroup = typeof l.eachLayer === 'function' && !l._icon && !l._latlngs;
      if (isGroup) { walk(l, depth + 1); return; }
      push(l);
    });
  };
  walk(map, 0);
  return out;
}

/** 按 leaflet 类型粗分（circle / marker / polyline / polygon / other） */
export function kindOf(layer) {
  if (!layer) return 'unknown';
  if (typeof layer.getRadius === 'function') return 'circle';
  if (layer._icon) return 'marker';
  if (Array.isArray(layer._latlngs)) return 'polyline';
  return 'other';
}

/** 类型直方图 */
export function countByKind(items) {
  const out = {};
  for (const l of items ?? []) {
    const k = kindOf(l);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/**
 * 判断"同一位置 + 同一内容"的真重复（排除双计）。
 * keyFn 返回内容指纹（例如 innerHTML / popup 文本），位置按 5 位小数对齐。
 */
export function findRealDuplicates(items, keyFn) {
  const groups = new Map();
  for (const l of items ?? []) {
    const ll = l?.getLatLng?.() ?? l?.getLatLngs?.()?.[0];
    const pos = ll && typeof ll.lat === 'number' ? `${ll.lat.toFixed(5)},${ll.lng.toFixed(5)}` : 'nopos';
    const key = `${pos}|${keyFn ? keyFn(l) : ''}`;
    (groups.get(key) ?? groups.set(key, []).get(key)).push(l);
  }
  const dups = [];
  for (const [key, list] of groups) {
    if (list.length > 1) dups.push({ key, count: list.length, layers: list });
  }
  return dups;
}
