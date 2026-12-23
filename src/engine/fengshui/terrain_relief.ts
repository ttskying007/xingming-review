/**
 * 地势高低检测（DEM 相对高程分析）
 *
 * 用户反馈：门店外煞评估只有建筑识别，"高低、洼"从未被识别。
 * 原理：以店铺为中心拉取小范围 DEM 网格，比较中心高程与周边环带均值——
 * - 中心显著低于四周 → 低洼地煞（气聚不散）
 * - 中心显著高于四周 → 孤高独阳（报告提示，不计罚：后高为靠山未必凶）
 * - 其余 → 地势平坦（正向发现）
 *
 * 数据源复用 dem_client（Copernicus GLO-30 / 缓存管道），失败返回 null 不阻断评估。
 */
import { fetchTerrainData } from './dem_client.ts';

export interface TerrainReliefResult {
  /** 中心高程（米） */
  centerElev: number;
  /** 周边环带均值高程（米） */
  ringMean: number;
  /** 中心 − 环带（负=低洼，正=高起） */
  diff: number;
  /** 判定：low=低洼 high=孤高 flat=平坦 unknown=数据不可用 */
  kind: 'low' | 'high' | 'flat' | 'unknown';
  /** 一句话结论（供检测明细展示） */
  finding: string;
  /** B3284：本次拉取的 DEM 网格（供道路高程语义交叉校验复用，避免重复出站；
   *  仅内存传递，不序列化、不入缓存/日志） */
  grid?: import('./yin/terrain.ts').DEMGrid;
}

/** 半径（米）→ bbox [minLng, minLat, maxLng, maxLng] 近似（纬度 110.54km/°，经度按纬度缩放） */
function radiusToBbox(lat: number, lng: number, radiusM: number): [number, number, number, number] {
  const dLat = radiusM / 110540;
  const dLng = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  return [lng - dLng, lat - dLat, lng + dLng, lat + dLat];
}

const LOW_THRESHOLD_M = 4;   // 中心低于环带均值 ≥4m → 低洼
const HIGH_THRESHOLD_M = 6;  // 中心高于环带均值 ≥6m → 孤高

/** 拉取店铺周边 DEM 并判定相对地势；任何异常返回 null（调用方降级跳过） */
export async function analyzeTerrainRelief(lat: number, lng: number, radiusM = 400): Promise<TerrainReliefResult | null> {
  try {
    const grid = await fetchTerrainData(radiusToBbox(lat, lng, radiusM), {
      resolution: Math.max(30, Math.round(radiusM / 10)),
      source: 'auto',
    });
    const { width, height, data } = grid;
    if (!width || !height || data.length < width * height) return null;

    // 中心 3×3 vs 外环带（边缘内收 1 格后的最外两圈）
    const cx = Math.floor(width / 2);
    const cy = Math.floor(height / 2);
    const at = (x: number, y: number) => data[y * width + x];

    let centerSum = 0;
    let centerN = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const v = at(cx + dx, cy + dy);
        if (Number.isFinite(v)) { centerSum += v; centerN += 1; }
      }
    }
    if (centerN === 0) return null;
    const centerElev = centerSum / centerN;

    let ringSum = 0;
    let ringN = 0;
    const margin = 2;
    for (let y = margin; y < height - margin; y++) {
      for (let x = margin; x < width - margin; x++) {
        const onRing = x < margin + 2 || x >= width - margin - 2 || y < margin + 2 || y >= height - margin - 2;
        if (!onRing) continue;
        const v = at(x, y);
        if (Number.isFinite(v)) { ringSum += v; ringN += 1; }
      }
    }
    if (ringN < 8) return null;
    const ringMean = ringSum / ringN;
    const diff = Math.round((centerElev - ringMean) * 10) / 10;

    if (diff <= -LOW_THRESHOLD_M) {
      return {
        centerElev, ringMean, diff, kind: 'low', grid,
        finding: `宅基地势低于周边约${Math.abs(diff)}m（中心${centerElev.toFixed(0)}m vs 周边${ringMean.toFixed(0)}m），犯低洼地煞`,
      };
    }
    if (diff >= HIGH_THRESHOLD_M) {
      return {
        centerElev, ringMean, diff, kind: 'high', grid,
        finding: `宅基地势高于周边约${diff}m（中心${centerElev.toFixed(0)}m vs 周边${ringMean.toFixed(0)}m），孤高独阳，宜绿化缓冲`,
      };
    }
    return {
      centerElev, ringMean, diff, kind: 'flat', grid,
      finding: `地势平坦（与周边高差 ${diff >= 0 ? '+' : ''}${diff}m）`,
    };
  } catch {
    return null; // DEM 不可用：静默降级，不阻断外煞评估主链
  }
}
