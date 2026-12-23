/**
 * B3713 — **经纬度要校验范围**（现在 `latitude:999, longitude:999` 也能算出一份阴宅报告）
 *
 * 由来（B3711/B3712 同批扫描第四轮）：
 * ```
 * POST /api/fengshui/yin {latitude:999, longitude:999}                     → 200（857–986ms，真算了一遍）
 * POST /api/analyze/qizheng {longitude:999, latitude:-999}                 → 200
 * POST /api/analyze {longitude:'x', latitude:null}                         → 200（静默用默认 120/30）
 * ```
 * 999° 经度不可能存在，但引擎照样返回完整报告——用户看到的是一份"基于不可能坐标的阴宅/七政分析"。
 * 与前两批同一类：**能算出报告的错误，比报错更危险**。
 *
 * 口径说明：
 *  - **缺省不算错**：`longitude/latitude` 未提供时沿用既有默认值（120/30），这是既有契约（很多调用方只传生辰）；
 *  - **提供了就必须合法**：数字或可转数字的字符串且落在范围内；否则 400 并说明哪个字段。
 *  - `0` 是合法值（赤道 / 本初子午线），不得用假值判断。
 */

export interface CoordValidation {
  ok: boolean;
  longitude?: number;
  latitude?: number;
  reason?: string;
}

/** 可转数字（数字 或 数字字符串）；其余一律 undefined */
function coerceNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

const isAbsent = (v: unknown) => v === undefined || v === null || v === '';

export function validateCoordinates(input: { longitude?: unknown; latitude?: unknown }): CoordValidation {
  const rawLng = input?.longitude;
  const rawLat = input?.latitude;
  const lngAbsent = isAbsent(rawLng);
  const latAbsent = isAbsent(rawLat);
  if (lngAbsent && latAbsent) return { ok: true };  // 都不传 = 用默认值

  const lng = lngAbsent ? undefined : coerceNumber(rawLng);
  const lat = latAbsent ? undefined : coerceNumber(rawLat);
  if (!lngAbsent && lng === undefined) return { ok: false, reason: `longitude 需为数字（收到 ${String(rawLng).slice(0, 20)}）` };
  if (!latAbsent && lat === undefined) return { ok: false, reason: `latitude 需为数字（收到 ${String(rawLat).slice(0, 20)}）` };
  if (lng !== undefined && (lng < -180 || lng > 180)) return { ok: false, reason: `longitude 超出 −180–180：${lng}` };
  if (lat !== undefined && (lat < -90 || lat > 90)) return { ok: false, reason: `latitude 超出 −90–90：${lat}` };
  return { ok: true, ...(lng !== undefined ? { longitude: lng } : {}), ...(lat !== undefined ? { latitude: lat } : {}) };
}

/** 给用户看的 400 文案 */
export function coordinateProblem(input: { longitude?: unknown; latitude?: unknown }): {
  error: string; kind: 'bad_request'; retryable: false; detail?: string;
} {
  const v = validateCoordinates(input);
  return {
    error: '经纬度不合法，请检查后重试（经度 −180–180，纬度 −90–90）',
    kind: 'bad_request',
    retryable: false,
    ...(v.reason ? { detail: v.reason } : {}),
  };
}

/**
 * B4042b — **由「中心 + 半径」构造分析 bbox**（半宽 = 半径，经度按 cos(lat) 修正）。
 *
 * 为什么需要独立的纯函数：B4041/B4042 实测发现 `/api/fengshui/yin` 的 `radiusKm` **不参与** DEM bbox，
 * 于是「用户设 2km」与「实际只看 1km」长期不一致，且圆约束（2km）覆盖范围（1km）形同虚设。
 * 纯函数便于单测（极区/near-antimeridian/非法值都要有确定行为）。
 *
 * 口径：
 * - 纬度：`1° ≈ 111.32km`；经度：`1° ≈ 111.32km × cos(lat)`；
 * - `|lat| > 85°` 时 cos 极小 ⇒ 返回 `null`（不构造，避免退化 bbox 把上游打爆）；
 * - 半径 ≤ 0 或非有限 ⇒ `null`；
 * - 跨 ±180° 经线**不做环绕**（阴宅分析范围不会跨经线；跨线时返回未环绕的 bbox，由调用方判断）。
 */
export function bboxFromRadius(
  lat: number,
  lng: number,
  radiusKm: number,
): [number, number, number, number] | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radiusKm)) return null;
  if (radiusKm <= 0 || Math.abs(lat) > 85 || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const cosLat = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * cosLat);
  return [lng - dLng, lat - dLat, lng + dLng, lat + dLat];
}
