export interface CityPreset {
  name: string;
  province: string;
  center: [number, number]; // [lat, lng]
  bbox: [number, number, number, number]; // 市级范围 [minLng, minLat, maxLng, maxLat]
  zoom: number;
}

export const CITY_PRESETS: CityPreset[] = [
  // 默认
  { name: '西安', province: '陕西', center: [34.26, 108.94], bbox: [107.5, 33.5, 110.0, 35.0], zoom: 9 },
  // 省会城市
  { name: '北京', province: '北京', center: [39.90, 116.40], bbox: [115.5, 39.4, 117.5, 40.5], zoom: 9 },
  { name: '上海', province: '上海', center: [31.23, 121.47], bbox: [120.8, 30.7, 122.0, 31.8], zoom: 9 },
  { name: '广州', province: '广东', center: [23.13, 113.26], bbox: [112.5, 22.5, 114.5, 23.8], zoom: 9 },
  { name: '成都', province: '四川', center: [30.57, 104.07], bbox: [103.0, 29.8, 105.0, 31.3], zoom: 9 },
  { name: '武汉', province: '湖北', center: [30.59, 114.30], bbox: [113.5, 29.8, 115.0, 31.3], zoom: 9 },
  { name: '南京', province: '江苏', center: [32.06, 118.79], bbox: [118.0, 31.5, 119.5, 32.5], zoom: 9 },
  { name: '杭州', province: '浙江', center: [30.27, 120.15], bbox: [119.0, 29.8, 121.0, 30.8], zoom: 9 },
  { name: '重庆', province: '重庆', center: [29.56, 106.55], bbox: [105.5, 28.5, 107.5, 30.5], zoom: 9 },
  { name: '长沙', province: '湖南', center: [28.23, 112.94], bbox: [112.0, 27.5, 114.0, 29.0], zoom: 9 },
  { name: '郑州', province: '河南', center: [34.75, 113.65], bbox: [112.5, 34.0, 114.5, 35.5], zoom: 9 },
  { name: '昆明', province: '云南', center: [25.04, 102.71], bbox: [102.0, 24.5, 103.5, 25.5], zoom: 9 },
  { name: '洛阳', province: '河南', center: [34.62, 112.45], bbox: [111.5, 33.8, 113.0, 35.0], zoom: 9 },
  { name: '开封', province: '河南', center: [34.80, 114.31], bbox: [113.5, 34.2, 115.0, 35.2], zoom: 9 },
  { name: '曲阜', province: '山东', center: [35.60, 116.99], bbox: [116.5, 35.2, 117.5, 36.0], zoom: 9 },
  { name: '阆中', province: '四川', center: [31.55, 106.00], bbox: [105.5, 31.0, 106.5, 32.0], zoom: 9 },
  // 风水名城
  { name: '赣州', province: '江西', center: [25.83, 114.93], bbox: [114.0, 25.2, 116.0, 26.5], zoom: 9 },
  { name: '兴国', province: '江西', center: [26.34, 115.35], bbox: [114.8, 25.8, 116.0, 26.8], zoom: 9 },
  { name: '徽州', province: '安徽', center: [29.71, 118.34], bbox: [117.5, 29.2, 119.0, 30.2], zoom: 9 },
];

/**
 * B3650 — 坐标 → 最近城市（**本地方案，零网络零 key**）
 *
 * 由来：`/api/geo/reverse` 依赖高德 key，而本仓库 `public/geo_keys.json` 缺失 → 地名恒为空，
 * 用户在阴宅面板选点后看不到"这是哪儿"。反向地理编码是锦上添花，但"距最近城市多远"
 * 用本地城市点就能算，不会失败。只用于展示量级，不参与任何命理计算。
 * 展示名去掉预设里的括号注解（如「北京 (大都极星对照点)」→「北京」）。
 */
export interface NearestCityResult {
  name: string;
  /** 大圆距离（km，1 位小数） */
  km: number;
  lng: number;
  lat: number;
}

export function nearestCity(lng: number, lat: number): NearestCityResult | null {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  let best: NearestCityResult | null = null;
  for (const c of CITY_PRESETS) {
    const [cLat, cLng] = c.center; // CityPreset.center = [lat, lng]
    const dLat = rad(cLat - lat);
    const dLng = rad(cLng - lng);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(cLat)) * Math.sin(dLng / 2) ** 2;
    const km = 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
    if (!best || km < best.km) {
      best = { name: c.name.replace(/[（(].*$/, '').trim(), km: Math.round(km * 10) / 10, lng: cLng, lat: cLat };
    }
  }
  return best;
}
