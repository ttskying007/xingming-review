/**
 * B3772 — **高德/腾讯瓦片是 GCJ-02，我们的几何是 WGS84**（国内系统性偏移 ~500m）。
 *
 * 由来（2026-10-27 排查"龙脉等要素与卫星图贴合差"的残余成分）：
 * 卫星上游链在国内是「高德 → 天地图 → Esri」（`tile_proxy.buildUrlsWithPref`），
 * 而实测高德最快（0.49s vs Esri 1.98s）→ **3D 贴图与 2D 底图实际上主要由高德提供服务**；
 * 高德用的是 **GCJ-02（火星坐标）**，而我们的 DEM（Copernicus）/ OSM / 龙脉几何全是 **WGS84**。
 *
 * 量级（标准 GCJ-02 算法，本机实测）：
 * ```
 * 秦始皇陵 WGS(109.268560,34.386815) → GCJ(109.273627,34.385449)  dE=+465m dN=-152m  |d|=490m
 * 天安门   WGS(116.391275, 39.907260) → GCJ(116.397516, 39.908661) dE=+533m dN=+156m  |d|=555m
 * ```
 * z17 单块瓦片边长约 **252m** ⇒ 偏移接近 **2 块瓦片**——这不是"小数点误差"，是整层铺错。
 *
 * 处置：**请求高德/腾讯瓦片时，把瓦片索引换算到 GCJ-02 网格**（用该 WGS84 瓦片中心点的 GCJ-02 坐标
 * 反算 x/y）。这样返回的影像才真正覆盖"我们要的那块地"。瓦片内部的 GCJ 弯曲在 250m 尺度上只有米级，
 * 先解决整体偏移这一层（诚实边界：**不是**逐像素纠偏，只是索引换算）。
 *
 * 边界：中国境外 GCJ-02 不存在（`isOutOfChina` → 原样返回），天地图/Esri/OSM 均为 WGS84，不换算。
 */

const PI = Math.PI;
const A = 6378245.0;                 // 克拉索夫斯基椭球长半轴
const EE = 0.00669342162296594323;   // 偏心率平方

/** GCJ-02 只在中国大陆及周边特定范围内生效（常用近似边界：经纬度矩形） */
export function isOutOfChina(lng: number, lat: number): boolean {
  return !(lng > 73.66 && lng < 135.05 && lat > 3.86 && lat < 53.55);
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(y * PI) + 40.0 * Math.sin(y / 3.0 * PI)) * 2.0 / 3.0;
  ret += (160.0 * Math.sin(y / 12.0 * PI) + 320 * Math.sin(y * PI / 30.0)) * 2.0 / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(x * PI) + 40.0 * Math.sin(x / 3.0 * PI)) * 2.0 / 3.0;
  ret += (150.0 * Math.sin(x / 12.0 * PI) + 300.0 * Math.sin(x / 30.0 * PI)) * 2.0 / 3.0;
  return ret;
}

/** WGS84 → GCJ-02（中国境外原样返回） */
export function wgs84ToGcj02(lng: number, lat: number): { lng: number; lat: number } {
  if (isOutOfChina(lng, lat)) return { lng, lat };
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = lat / 180.0 * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / ((A * (1 - EE)) / (magic * sqrtMagic) * PI);
  dLng = (dLng * 180.0) / (A / sqrtMagic * Math.cos(radLat) * PI);
  return { lng: lng + dLng, lat: lat + dLat };
}

/** GCJ-02 → WGS84（迭代逼近；境外原样返回） */
export function gcj02ToWgs84(lng: number, lat: number): { lng: number; lat: number } {
  if (isOutOfChina(lng, lat)) return { lng, lat };
  let wLng = lng;
  let wLat = lat;
  for (let i = 0; i < 4; i++) {
    const g = wgs84ToGcj02(wLng, wLat);
    wLng -= g.lng - lng;
    wLat -= g.lat - lat;
  }
  return { lng: wLng, lat: wLat };
}

/** WGS84 经纬度 → 某 zoom 的瓦片索引（XYZ 方案，与 OSM/高德一致） */
export function lngLatToTile(lng: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const x = Math.floor((lng + 180) / 360 * n);
  const clippedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = clippedLat * PI / 180;
  const y = Math.floor((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / PI) / 2 * n);
  return { x, y };
}

/** 取某 zoom 瓦片中心的经纬度（WGS84） */
export function tileCenterLngLat(x: number, y: number, z: number): { lng: number; lat: number } {
  const n = 2 ** z;
  const lng = (x + 0.5) / n * 360 - 180;
  const latRad = Math.atan(Math.sinh(PI * (1 - 2 * (y + 0.5) / n)));
  return { lng, lat: latRad * 180 / PI };
}

/**
 * 把「我们要的 WGS84 瓦片」换算成「GCJ-02 网格里对应的瓦片索引」。
 * 做法：取 WGS84 瓦片中心 → 转 GCJ-02 → 反算索引。境外原样返回。
 */
export function gcjTileIndexForWgs84(z: number, x: number, y: number): { x: number; y: number; shifted: boolean } {
  const c = tileCenterLngLat(x, y, z);
  if (isOutOfChina(c.lng, c.lat)) return { x, y, shifted: false };
  const g = wgs84ToGcj02(c.lng, c.lat);
  const t = lngLatToTile(g.lng, g.lat, z);
  const max = 2 ** z;
  if (!Number.isInteger(t.x) || !Number.isInteger(t.y) || t.x < 0 || t.y < 0 || t.x >= max || t.y >= max) {
    return { x, y, shifted: false };
  }
  return { x: t.x, y: t.y, shifted: t.x !== x || t.y !== y };
}

/** 供诊断/测试：WGS84 点在该处的 GCJ-02 偏移（米） */
export function gcjOffsetMeters(lng: number, lat: number): { dEast: number; dNorth: number; total: number } {
  const g = wgs84ToGcj02(lng, lat);
  const dEast = (g.lng - lng) * 111320 * Math.cos(lat * PI / 180);
  const dNorth = (g.lat - lat) * 111320;
  return { dEast, dNorth, total: Math.hypot(dEast, dNorth) };
}
