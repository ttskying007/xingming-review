/**
 * B3630 — 卫星贴图与地形的**配准**（用户反馈："龙脉和卫星图贴合差"）
 *
 * 现状（修复前 `YinTerrain3DEngine.buildSatelliteTexture`）：
 *   · 地形 mesh 的 UV 是**线性经纬度**（`geoToScene`：x∝经度、z∝纬度），龙脉/穴位都经同一函数落位，水平方向一致；
 *   · 但卫星瓦片是 **Web Mercator**，取源矩形时 `sy` 却按"瓦片行 = 纬度线性"算 —— 每个瓦片内部纵向被
 *     摊平/拉伸，跨大 bbox 时误差被放大；把整块 Mercator 瓦片一次性 `drawImage` 到经纬度线性画布上，
 *     同样是"整块拉伸"，瓦片内不存在的非线性被硬塞进去。
 *   → 本模块把"每个瓦片"按纵向切成 K 条，**逐条按 Mercator→纬度**换算目标位置，
 *     使贴图与 mesh/龙脉使用同一套经纬度线性坐标系，配准误差降到亚像素。
 *
 * 纯函数、无 DOM，便于单测（不变量见 tests/engine/b3630_satellite_layout_lock.test.ts）。
 */

export const TILE_PX = 256;

/** 纬度 → 瓦片纵向坐标（Web Mercator，单位=瓦片数） */
export function latToTileY(lat: number, zoom: number): number {
  const n = Math.pow(2, zoom);
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const r = (clamped * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
}

/** 瓦片纵向坐标 → 纬度（`latToTileY` 的逆） */
export function tileYToLat(y: number, zoom: number): number {
  const n = Math.pow(2, zoom);
  return (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
}

/** 经度 → 瓦片横向坐标 */
export function lngToTileX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * Math.pow(2, zoom);
}

export interface SatStrip {
  /** 源矩形（瓦片像素坐标） */
  sy: number;
  sh: number;
  /** 目标矩形（画布像素坐标，Y 轴纬度线性） */
  dy: number;
  dh: number;
}

export interface SatTilePlan {
  tx: number;
  ty: number;
  /** 目标矩形横向（经度线性，瓦片横向与画布横向都是线性的，故不需要切条） */
  dx: number;
  dw: number;
  /** 纵向切条（Mercator → 纬度线性） */
  strips: SatStrip[];
}

export interface SatPlan {
  zoom: number;
  canvasW: number;
  canvasH: number;
  /** 画布覆盖范围（已按瓦片边界扩展到整瓦片） */
  bbox: [number, number, number, number];
  tiles: SatTilePlan[];
  /**
   * B3741：配准偏移换算到画布像素（x 向右、y 向下）。
   *
   * 贴图**画布覆盖的是瓦片对齐后的 bbox**（`plan.bbox`），不是 DEM 的 `bbox`。
   * 引擎必须用这两个 bbox 把 UV 收进"画布里的 DEM 子矩形"，
   * 否则整幅影像会被拉伸到 DEM 范围上（实测 1.2km 案例：横向 **4.89×**、纵向 **4.04×**，
   * 偏移达 **±1.7km**）——这就是用户说的"龙脉和卫星图贴合效果差"。
   */
  offsetPx: { x: number; y: number };
}

export interface SatPlanOptions {
  /** 目标画布像素（会按瓦片数放大取整） */
  targetPx?: number;
  /** 每块瓦片纵向切几条（跨度大时多切；≤1 表示不切） */
  stripsPerTile?: number;
  /** zoom 默认按 bbox 跨度自适应（与原实现一致） */
  zoom?: number;
  /** 瓦片数上限（超过自动降 zoom），默认 64 */
  maxTiles?: number;
  /**
   * 影像配准偏移（米）：东 +x、北 +y。
   * 用来修正**影像源本身**的 datum/正射残差（国内卫星源常见几十米系统偏移，这是数学无法消除的）。
   */
  offsetMeters?: { dx: number; dy: number } | null;
}

/** 原实现的 zoom 自适应规则（保持不变，避免"顺手改了清晰度"） */
export function zoomForSpan(span: number): number {
  return span > 0.5 ? 11 : span > 0.1 ? 12 : span > 0.02 ? 13 : span > 0.005 ? 14 : span > 0.002 ? 15 : span > 0.0008 ? 16 : 17;
}

/** 切条数：跨度越大、Mercator 非线性越明显，需要越多切条（≤1 时退化为一整块） */
export function stripsForSpan(span: number): number {
  if (span > 0.5) return 16;
  if (span > 0.1) return 12;
  if (span > 0.02) return 8;
  if (span > 0.005) return 4;
  return 1;
}

/**
 * 生成贴图计划：每个瓦片的目标横向矩形 + 纵向切条。
 * 目标画布 Y 轴 = 纬度线性（与 mesh UV / geoToScene / 龙脉一致）。
 */
export function buildSatellitePlan(bbox: [number, number, number, number], opts: SatPlanOptions = {}): SatPlan {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const dLat = maxLat - minLat;
  const dLng = maxLng - minLng;
  if (!(dLat > 0) || !(dLng > 0)) {
    return { zoom: opts.zoom ?? 15, canvasW: 1, canvasH: 1, bbox, tiles: [], offsetPx: { x: 0, y: 0 } };
  }
  const span = Math.max(dLat, dLng);
  const maxTiles = opts.maxTiles ?? 64;
  /**
   * B4341 —— **取"允许的最细 zoom"**，而不是粗表。
   *
   * 现场：20km 视野走 `zoomForSpan` 得 z12（12 块，画布 1026 ⇒ **19.6 m/px**），卫星底图明显糊；
   * 而 `maxTiles=64` 其实允许 z13（36 块）。实测强制 z13 也没变清楚 —— 因为**画布仍被压到 1026**，
   * 瓦片是被**降采样**绘制的（"更细的 zoom"被画布上限吃掉）。
   *
   * 修正两处一起改：
   *  ① zoom：从"细"往"粗"降，直到瓦片数 ≤ `maxTiles`（把守卫当选择器，而不是只当断路器）；
   *  ② 画布：`targetPx` 至少覆盖"瓦片原生像素"（cols×256），并封顶 2048（纹理内存 16MB 可接受）。
   * ⇒ 20km：z13 / 36 块 / 画布 1536 / **约 13 m/px**（原 19.6）；40km 同理从 60.8 降到约 30。
   */
  // B4341b：**只对大跨度升级**——2km 级视野原本 z14 已 2.0 m/px，升到 z16 要 6× 瓦片只换来 25% 提升，不划算。
  // 大跨度（>0.01°，≈1.1km）才是"糊"的主诉：那里升一档 = 画布不降采样，收益 1.3–2×。
  // 阈值是度：0.1 度 ≈ 11km。≤11km 用原表（2km 视野 z14 已 2.0 m/px），>11km 才升档（那里才糊）。
  /**
   * B5640 —— **近景清晰度**（用户 P2："近景地形模糊"）。
   *
   * 现场：贴图是**一次性**画布（按 DEM bbox 出图），3D 相机推近只是放大同一张图 ⇒ 必然糊。
   * 真正的 LOD 换图属于架构改动；本轮先做**低成本的一档升级**：
   * 跨度 ≤0.05°（≈5.5km，正是"穴场/近景"常用尺度）时 zoom 再 +1（瓦片数仍受 maxTiles 守卫），
   * 20km/40km 大视野不受影响（那里真正缺的是画布像素，不是瓦片层级）。
   */
  const nearField = span <= 0.05;
  const baseAutoZoom = span <= 0.1 ? zoomForSpan(span) : Math.min(17, zoomForSpan(span) + 2);
  const autoZoom = nearField ? Math.min(18, baseAutoZoom + 1) : baseAutoZoom;
  let zoom = opts.zoom ?? autoZoom;
  /**
   * B4371 —— **守卫要按"真实瓦片区间"计数**，不能按 `ceil(span/360·2^z)+1` 估算。
   *
   * 现场：span 0.6°、`maxTiles=64` 时估算 `tilesAt² = 8² = 64`（看起来满足），
   * 而实际取整后的区间是 **80 块**（x/y 各多出半块边界）—— 守卫承诺的"≤64"并不成立。
   */
  const tilesRealAt = (z: number) => {
    const x0 = Math.floor(lngToTileX(minLng, z));
    const x1 = Math.floor(lngToTileX(maxLng, z));
    const y0 = Math.floor(latToTileY(maxLat, z));
    const y1 = Math.floor(latToTileY(minLat, z));
    return (x1 - x0 + 1) * (y1 - y0 + 1);
  };
  // 瓦片数守卫**优先于** zoom 下限（B3633 明确）：引擎实际 span ≤0.5°，此时 z11 只有 16 块，
  // 下限 11 与守卫不冲突；只有 20° 这种病态跨度才会降到 11 以下——真按 11 强行覆盖会要 13k+ 块
  // （旧实现就是这样，只是引擎永远走不到）。宁可粗一点，也不许把代理打爆。
  while (zoom > 0 && tilesRealAt(zoom) > maxTiles) zoom -= 1;   // B4371：真实区间计数

  const xMin = Math.floor(lngToTileX(minLng, zoom));
  const xMax = Math.floor(lngToTileX(maxLng, zoom));
  const yMin = Math.floor(latToTileY(maxLat, zoom)); // 北 → 小 y
  const yMax = Math.floor(latToTileY(minLat, zoom)); // 南 → 大 y

  const cols = xMax - xMin + 1;
  const rows = yMax - yMin + 1;
  // B5640：近景允许画布到 3072（只在"瓦片原生像素本来就有那么多"时生效，做过采样没有意义）
  const canvasCap = nearField ? 3072 : 2048;
  const targetPx = opts.targetPx ?? (span < 0.005 ? canvasCap : Math.min(canvasCap, Math.max(1024, cols * 256)));
  const pxScale = Math.max(1, Math.ceil(targetPx / Math.max(1, cols)), Math.ceil(targetPx / Math.max(1, rows)));
  const canvasW = cols * pxScale;
  const canvasH = rows * pxScale;

  // 画布覆盖的经纬度范围（扩展到整瓦片）
  const bMinLng = (xMin / Math.pow(2, zoom)) * 360 - 180;
  const bMaxLng = ((xMax + 1) / Math.pow(2, zoom)) * 360 - 180;
  const bMaxLat = tileYToLat(yMin, zoom);
  const bMinLat = tileYToLat(yMax + 1, zoom);
  const fullDLng = bMaxLng - bMinLng;
  const fullDLat = bMaxLat - bMinLat;

  /** 纬度 → 画布 y（纬度线性，与 mesh UV 一致） */
  const latToCanvasY = (lat: number) => ((bMaxLat - lat) / fullDLat) * canvasH;

  // 配准偏移：米 → 度（等距圆柱近似，与 geoToScene 同口径）→ 画布像素
  const metersPerDegLat = 111320;
  const medianLat = (bMinLat + bMaxLat) / 2;
  const offM = opts.offsetMeters ?? null;
  const offPxX = offM ? (offM.dx / (metersPerDegLat * Math.cos((medianLat * Math.PI) / 180)) / fullDLng) * canvasW : 0;
  const offPxY = offM ? (offM.dy / metersPerDegLat / fullDLat) * canvasH : 0;

  const stripsPerTile = opts.stripsPerTile ?? stripsForSpan(span);
  const tiles: SatTilePlan[] = [];
  for (let tx = xMin; tx <= xMax; tx += 1) {
    const tLngL = (tx / Math.pow(2, zoom)) * 360 - 180;
    const dx = ((tLngL - bMinLng) / fullDLng) * canvasW + offPxX;
    const dw = (360 / Math.pow(2, zoom) / fullDLng) * canvasW;
    for (let ty = yMin; ty <= yMax; ty += 1) {
      const k = Math.max(1, Math.round(stripsPerTile));
      const strips: SatStrip[] = [];
      for (let s = 0; s < k; s += 1) {
        const r0 = s / k;
        const r1 = (s + 1) / k;
        // 源：瓦片行（像素）
        const sy = r0 * TILE_PX;
        const sh = (r1 - r0) * TILE_PX;
        // 目标：把该行的 Mercator 位置换算成纬度，再按纬度线性落到画布
        const lat0 = tileYToLat(ty + r0, zoom);
        const lat1 = tileYToLat(ty + r1, zoom);
        const dy0 = latToCanvasY(lat0) - offPxY;
        const dy1 = latToCanvasY(lat1) - offPxY;
        strips.push({ sy, sh, dy: dy0, dh: dy1 - dy0 });
      }
      tiles.push({ tx, ty, dx, dw, strips });
    }
  }

  return {
    zoom, canvasW, canvasH, bbox: [bMinLng, bMinLat, bMaxLng, bMaxLat], tiles,
    offsetPx: { x: offPxX, y: offPxY },
  };
}

/**
 * B3741 — **UV 子矩形**：把"画布覆盖瓦片对齐 bbox"换算成"DEM bbox 在画布里的矩形"。
 *
 * 背景（用户反馈"龙脉和卫星图贴合效果差"）：
 * 地形网格是 `PlaneGeometry` 铺在 **DEM bbox** 上，默认 UV 是 0..1 ——
 * 而贴图画布覆盖的是 **瓦片对齐后的更大 bbox**。于是整幅影像被硬拉进 DEM 范围：
 * 实测 1.2km 案例横向拉伸 **4.89×**、纵向 **4.04×**、偏移 **±1.7km**，
 * 龙脉/水系（都按 geoToScene 落在 DEM bbox 内）自然与影像对不上。
 *
 * 输出口径与画布一致：
 * - `u`：经度线性，0 = 画布最西；
 * - `v`：纬度线性，0 = 最南（three.js 纹理默认 flipY，画布顶行 = v=1）。
 * - 配准偏移（米）已体现在 `plan.offsetPx`：内容被画到 `base + offset`，
 *   所以采样点也要 `+ offset/canvasPx` 才对齐。
 */
export function computeSatelliteUvRect(
  demBbox: [number, number, number, number],
  plan: Pick<SatPlan, 'bbox' | 'canvasW' | 'canvasH' | 'offsetPx'>,
): { u0: number; v0: number; u1: number; v1: number } {
  const [minLng, minLat, maxLng, maxLat] = demBbox;
  const [pMinLng, pMinLat, pMaxLng, pMaxLat] = plan.bbox;
  const dLng = pMaxLng - pMinLng;
  const dLat = pMaxLat - pMinLat;
  const ox = plan.canvasW > 0 ? plan.offsetPx.x / plan.canvasW : 0;
  // 画布 y 向下增大，而 v 向上增大 → 像素偏移在 v 上的符号为「+」（内容上移 = v 变大）
  const oy = plan.canvasH > 0 ? plan.offsetPx.y / plan.canvasH : 0;
  const u0 = dLng > 0 ? (minLng - pMinLng) / dLng + ox : 0;
  const u1 = dLng > 0 ? (maxLng - pMinLng) / dLng + ox : 1;
  const v0 = dLat > 0 ? (minLat - pMinLat) / dLat + oy : 0;
  const v1 = dLat > 0 ? (maxLat - pMinLat) / dLat + oy : 1;
  return { u0, v0, u1, v1 };
}

/**
 * B3640 — 贴图计划签名：**同一计划不重复合成**。
 * 引擎侧实测（阴宅实机 perf 打点）一次分析→3D 会合成 3 次贴图（12 块 10.5s / 36 块 5.6s / 同计划 12.4s），
 * 后两次计划完全相同 → 纯重复劳动，且与主线程抢资源。签名把"要不要重做"变成可判定问题：
 * bbox（6 位小数）+ zoom + 画布尺寸 + 配准偏移，任一变化才重做（偏移微调本就需要重贴）。
 */
export function satellitePlanSignature(input: {
  zoom: number;
  canvasW: number;
  canvasH: number;
  bbox: [number, number, number, number];
  offsetMeters?: { dx: number; dy: number } | null;
}): string {
  const off = input.offsetMeters ?? null;
  return [
    input.zoom,
    `${input.canvasW}x${input.canvasH}`,
    input.bbox.map((v) => v.toFixed(6)).join(','),
    off ? `${off.dx},${off.dy}` : '0,0',
  ].join('|');
}
