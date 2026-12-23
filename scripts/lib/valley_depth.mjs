/**
 * B4407 —— **横断面谷深**（"水/线是否真的走在谷底"的判据）。
 *
 * 为什么不用"高程分位"：分位回答"这条线在整个图里高不高"，而 hilly 地形里一条**正确**的溪流
 * 也可能落在 0.5 分位（B4164 已证）；真正该问的是"**它在自己横断面上是不是局部最低**"。
 *
 * 定义：沿走向取法向，左右各取 ±50m / ±100m 四点，取**两侧均值的较小者**减中线高程：
 *   `depth = min(mean(left), mean(right)) − center`
 *   · `depth > 0` ⇒ 两侧都比中线高 ⇒ 线在谷底（水/沟的应有形态）
 *   · `depth ≈ 0` ⇒ 落在坡面上（"顺着坡画了一条线"）
 *   · `depth < 0` ⇒ 中线比两侧都高 ⇒ 走在脊/坎上（对水系是明确异常）
 *
 * **本函数必须先自证有鉴别力**（合成 V 形谷 +7.5m / 坡面 −7.5m，见 `tests/engine/b4407_*`），
 * 否则"实测 -0.4"这种数字没有任何意义（B4346：没有对照的命中率不是证据）。
 *
 * @param path        [[lat,lng], …]
 * @param sampleElev  (lat, lng) => number|null（DEM 双线性采样；超出范围返回 null）
 * @param halfM       半宽（米），默认 100
 */
export function crossSectionDepth(path, sampleElev, halfM = 100) {
  const depths = [];
  if (!Array.isArray(path) || path.length < 2) return depths;
  const lat0 = path[0][0];
  const cosLat = Math.cos((lat0 * Math.PI) / 180) || 1;
  for (let i = 0; i < path.length; i += 1) {
    const [lat, lng] = path[i];
    const [qLat, qLng] = path[Math.min(path.length - 1, i + 1)];
    const dN = (qLat - lat) * 110540;
    const dE = (qLng - lng) * 111320 * cosLat;
    const len = Math.hypot(dN, dE);
    if (!(len > 1)) continue;                       // 走向不可辨
    const nLat = -dE / len;
    const nLng = dN / len;
    const center = sampleElev(lat, lng);
    if (center === null || center === undefined || !Number.isFinite(center)) continue;
    const side = (sign) => {
      let sum = 0;
      let n = 0;
      for (const k of [0.5, 1]) {
        const d = halfM * k * sign;
        const v = sampleElev(lat + (nLat * d) / 110540, lng + (nLng * d) / (111320 * cosLat));
        if (v !== null && v !== undefined && Number.isFinite(v)) { sum += v; n += 1; }
      }
      return n > 0 ? sum / n : null;
    };
    const l = side(-1);
    const r = side(1);
    if (l === null || r === null) continue;
    depths.push(Math.min(l, r) - center);
  }
  return depths;
}

/** 中位数（空数组 ⇒ null；不吞 0） */
export function medianOrNull(arr) {
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[s.length >> 1];
}
