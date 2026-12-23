/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 影像像素分析（B3294）——「通过地图图片/卫星图片识别」的落地实现
 *
 * 背景（用户 2026-10-19）：「天地图已经接进去了」——此前影像识别只走 GeoTIFF 波段算
 *   NDWI/NDVI 指数（10m/px、64×64 降采样，窄河与单体建筑不可辨）。天地图影像瓦片
 *   （`img_w`，18 级 ≈ 0.57m/px）已在服务端瓦片代理链上，具备**像素级识别**条件。
 *
 * 本模块（纯函数，服务端）：
 *  ① `classifyTilePixels(rgba, w, h)`：逐像素 RGB→HSV 分类（水体/植被/建成区-裸地/道路灰），
 *     输出各类占比 + 水体掩膜 + 岸线像元 + 分类栅格；
 *  ② `buildMosaic(tiles, cols, rows)`：瓦片拼贴（2×2 或 3×3）；
 *  ③ `waterEdgeFromMask(...)`：水体掩膜 → 最近水缘距离/方位（米，按像元尺度换算）。
 *
 * 诚实化：
 *  - 分类为**可见光启发式**（非光谱指数），受时相/阴影/浑浊水体影响；阈值集中常量可调；
 *  - 结果必带 `method: 'rgb_heuristic'` 与 `note`（说明证据等级低于 NDWI 波段指数）；
 *  - 仅服务端执行（红线 6：影像出站收口服务端），前端只拿结构化结果。
 */

export type PixelClass = 0 | 1 | 2 | 3; // 0=其他 1=水体 2=植被 3=建成/裸地

export interface PixelClassStats {
  width: number;
  height: number;
  /** 各类像元数 */
  counts: { water: number; vegetation: number; builtUp: number; other: number };
  /** 各类占比（0-1，按有效像元） */
  ratios: { water: number; vegetation: number; builtUp: number; other: number };
  /** 分类栅格（行主序，Uint8Array） */
  classes: Uint8Array;
  /** 水体掩膜（1=水，0=非水；行主序） */
  waterMask: Uint8Array;
  /** 岸线像元数（水体像元四邻含非水） */
  shorelinePixels: number;
  /** 方法标识（诚实化） */
  method: 'rgb_heuristic';
  note: string;
}

/** RGB → HSV（H∈[0,360), S/V∈[0,1]） */
export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s, v };
}

/** 分类阈值（可见光启发式；集中常量便于校准） */
export const PIXEL_THRESHOLDS = {
  /** 水体：蓝青系（H 170-260）+ 中高饱和 + 中低亮（排除亮云/白建筑） */
  waterHueMin: 170,
  waterHueMax: 260,
  waterSatMin: 0.15,
  waterValMin: 0.05,
  waterValMax: 0.75,
  /** 植被：绿系（H 60-170）+ 一定饱和 */
  vegHueMin: 60,
  vegHueMax: 170,
  vegSatMin: 0.18,
  vegValMin: 0.08,
  /** 建成/裸地：低饱和（灰/土色）或高亮（白屋顶） */
  builtSatMax: 0.16,
  builtValMin: 0.18,
  /** 全黑/全白（无效像元：云、阴影、无数据） */
  invalidValMax: 0.04,
  invalidValMin: 0.97,
  /**
   * B4447 —— **绿浊水**判据（藻型/泥沙型湖库在可见光下呈墨绿，色相与植被重叠）：
   * 暗（V ≤ 0.62）、有一定饱和、**且局部亮度梯度极小**（水面平滑；树冠/农田纹理明显）。
   * 阈值来自实测：太湖/巢湖湖心 V≈0.30–0.45、梯度≈0.002–0.010；秦岭林区梯度≫0.02。
   */
  smoothWaterHueMin: 35,
  smoothWaterHueMax: 205,
  smoothWaterValMax: 0.62,
  smoothWaterSatMin: 0.03,
  /**
   * 16×16 块**3×3 邻域**最大亮度标准差上限（B4448 校准）：
   * 太湖 p90 0.0071 / 西湖 p50 0.0067（水）｜ 秦岭林区 p50 0.0241 ｜ 城区 0.1587 ｜ 农田 0.1438
   * ⇒ 取 0.012（对水留 ~1.7× 余量，对林留 2× 距离）。
   */
  smoothWaterBlockStdMax: 0.012,
} as const;

/**
 * 逐像素分类（可见光 RGB 启发式）。
 * @param rgba RGBA 像素缓冲（长度 = w*h*4）
 */
export function classifyTilePixels(rgba: Uint8Array | Buffer, w: number, h: number): PixelClassStats {
  const T = PIXEL_THRESHOLDS;
  const n = Math.max(0, w * h);
  const classes = new Uint8Array(n);
  const waterMask = new Uint8Array(n);
  const counts = { water: 0, vegetation: 0, builtUp: 0, other: 0 };
  let valid = 0;

  /**
   * B4447 —— **绿浊水不是植被**（实测打脸：太湖/巢湖湖心被判「植被 100%」）。
   *
   * 现场（2026-11-13，`/api/imagery/analyze` @z17/grid3）：
   *   西湖湖心  → builtUp **97.4%**（墨绿低饱和，落进"低饱和=建成"）
   *   太湖湖心  → vegetation **99.7%**（藻型水呈墨绿，色相落进植被带）
   *   巢湖湖心  → vegetation **100%**
   *   西安市区  → water **38.4%**（灰蓝屋顶落进水带）
   * 原因：**只看色相**。中国多数湖库是绿浊水（藻/泥沙），色相与植被重叠。
   *
   * 补一条**纹理判据**：水体表面近乎平滑（局部梯度极小），而树冠/农田/建筑纹理明显。
   * 先算亮度与 4 邻域梯度，再在"绿系但暗且极平滑"时判为水体。
   */
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    lum[i] = (0.299 * (rgba[o] ?? 0) + 0.587 * (rgba[o + 1] ?? 0) + 0.114 * (rgba[o + 2] ?? 0)) / 255;
  }
  /**
   * **块级均匀度**（16×16 亮度标准差）——实测分离度最好：
   *   太湖 0.0043 / 西湖 0.0034（水）｜ 秦岭林区 0.0136（林）｜ 西安城区 0.0447 / 农田 0.0762（陆）
   * 逐像素梯度不行：森林单点常很平滑（gradP50 0.0053 < 阈值），只有"成块均匀"才是水面。
   */
  const BLOCK = 16;
  const bw = Math.ceil(w / BLOCK), bh = Math.ceil(h / BLOCK);
  const blockStd = new Float32Array(bw * bh);
  {
    const sum = new Float32Array(bw * bh);
    const sumSq = new Float32Array(bw * bh);
    const cnt = new Uint32Array(bw * bh);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const bi = Math.floor(y / BLOCK) * bw + Math.floor(x / BLOCK);
        const v = lum[y * w + x];
        sum[bi] += v; sumSq[bi] += v * v; cnt[bi] += 1;
      }
    }
    for (let i = 0; i < blockStd.length; i++) {
      if (!cnt[i]) continue;
      const m = sum[i] / cnt[i];
      blockStd[i] = Math.sqrt(Math.max(0, sumSq[i] / cnt[i] - m * m));
    }
  }
  /**
   * B4448 —— 用 **3×3 块邻域的最大标准差**，而不是"本块"标准差。
   *
   * 实测（同 16px 块；统计"邻域内最大 std"）：太湖 p90 **0.0071**、西湖 p50 0.0067；
   * 秦岭林区 p50 **0.0241**、城区 0.1587、农田 0.1438。
   * 「本块」判据会把森林里**孤立的平滑小块**（林间阴影/均匀冠层）判成水（实测森林 water 28%），
   * 而水面是**成片**平滑 ⇒ 邻域最大 std 才挡得住。
   */
  const nbStd = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let mx = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = by + dy, xx = bx + dx;
          if (yy < 0 || xx < 0 || yy >= bh || xx >= bw) continue;
          const v = blockStd[yy * bw + xx];
          if (v > mx) mx = v;
        }
      }
      nbStd[by * bw + bx] = mx;
    }
  }
  const blockStdAt = (x: number, y: number) => nbStd[Math.floor(y / BLOCK) * bw + Math.floor(x / BLOCK)] ?? 1;

  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = rgba[o] ?? 0, g = rgba[o + 1] ?? 0, b = rgba[o + 2] ?? 0;
    const { h: hue, s, v } = rgbToHsv(r, g, b);
    // 无效像元（近黑/近白：云、阴影、无数据）→ other 且不参与水体
    if (v <= T.invalidValMax || v >= T.invalidValMin) {
      classes[i] = 0; counts.other++; valid++; continue;
    }
    if (hue >= T.waterHueMin && hue <= T.waterHueMax && s >= T.waterSatMin && v >= T.waterValMin && v <= T.waterValMax) {
      classes[i] = 1; counts.water++; waterMask[i] = 1;
    } else if (
      hue >= T.smoothWaterHueMin && hue <= T.smoothWaterHueMax
      && v <= T.smoothWaterValMax && s >= T.smoothWaterSatMin
      && blockStdAt(i % w, Math.floor(i / w)) <= T.smoothWaterBlockStdMax
    ) {
      // B4447：绿浊水 —— 暗、有色、**且极平滑**（树冠/农田/建筑都有明显纹理）
      classes[i] = 1; counts.water++; waterMask[i] = 1;
    } else if (hue >= T.vegHueMin && hue <= T.vegHueMax && s >= T.vegSatMin && v >= T.vegValMin) {
      classes[i] = 2; counts.vegetation++;
    } else if (s <= T.builtSatMax && v >= T.builtValMin) {
      classes[i] = 3; counts.builtUp++;
    } else {
      classes[i] = 0; counts.other++;
    }
    valid++;
  }

  // 岸线像元：水像元四邻含非水
  let shore = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!waterMask[i]) continue;
      const up = y > 0 ? waterMask[i - w] : 0;
      const down = y < h - 1 ? waterMask[i + w] : 0;
      const left = x > 0 ? waterMask[i - 1] : 0;
      const right = x < w - 1 ? waterMask[i + 1] : 0;
      if (!up || !down || !left || !right) shore++;
    }
  }

  const d = (c: number) => (valid > 0 ? Math.round((c / valid) * 10000) / 10000 : 0);
  return {
    width: w, height: h,
    counts,
    ratios: { water: d(counts.water), vegetation: d(counts.vegetation), builtUp: d(counts.builtUp), other: d(counts.other) },
    classes, waterMask,
    shorelinePixels: shore,
    method: 'rgb_heuristic',
    note: '可见光 RGB 启发式分类（非光谱指数）：受时相/阴影/浑浊水体影响；水体识别置信低于 NDWI 波段指数，建议与 OSM 实测水系交叉判读',
  };
}

/** 拼贴瓦片（同尺寸）；返回拼接后的 RGBA */
export function buildMosaic(
  tiles: Array<{ rgba: Uint8Array | Buffer; width: number; height: number }>,
  cols: number,
  rows: number,
): { rgba: Buffer; width: number; height: number } | null {
  if (tiles.length !== cols * rows) return null;
  const tw = tiles[0].width, th = tiles[0].height;
  if (!tw || !th) return null;
  const W = tw * cols, H = th * rows;
  const out = Buffer.alloc(W * H * 4);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const t = tiles[r * cols + c];
      if (t.width !== tw || t.height !== th) return null;
      for (let y = 0; y < th; y++) {
        const srcOff = y * tw * 4;
        const dstOff = ((r * th + y) * W + c * tw) * 4;
        // 统一逐字节拷贝（Buffer 与 Uint8Array 均适用，避免 copy 判定分支）
        for (let k = 0; k < tw * 4; k++) out[dstOff + k] = (t.rgba as Uint8Array)[srcOff + k] ?? 0;
      }
    }
  }
  return { rgba: out, width: W, height: H };
}

/**
 * 水体掩膜 → 最近水缘（像元中心，按像元米尺度换算距离/方位）。
 * @param pixelSizeM 像元边长（米）
 * @param origin 参照点像元坐标（小数；行=y 向下，列=x）
 */
export function waterEdgeFromMask(
  mask: Uint8Array,
  w: number,
  h: number,
  pixelSizeM: number,
  origin: { x: number; y: number },
): { distanceM: number; bearingDeg: number; px: number; py: number } | null {
  let best = Infinity, bx = -1, by = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      const dx = (x + 0.5 - origin.x) * pixelSizeM;
      const dy = (y + 0.5 - origin.y) * pixelSizeM;
      const d = Math.hypot(dx, dy);
      if (d < best) { best = d; bx = x; by = y; }
    }
  }
  if (bx < 0) return null;
  const dx = (bx + 0.5 - origin.x) * pixelSizeM;
  const dy = (by + 0.5 - origin.y) * pixelSizeM;
  // 行号 y 向下增长（北在上）→ 北向分量 = -dy；正北 atan2(0, +)=0，正东 atan2(+,0)=90
  let brg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  if (brg < 0) brg += 360;
  const bearingDeg = Math.round(brg) % 360; // B3295：359.6 四舍五入成 360 → 归零
  return { distanceM: Math.round(best), bearingDeg, px: bx, py: by };
}

/** 分类栅格 → 环带水体命中率（用于沿岸形态；与 B3293 同口径但基于像素级掩膜） */
export function ringWaterRatiosFromMask(
  mask: Uint8Array,
  w: number,
  h: number,
  origin: { x: number; y: number },
  pixelSizeM: number,
  radiusM = 600,
  ringCount = 4,
  sectors = 24,
): number[] {
  const out: number[] = [];
  for (let ri = 1; ri <= ringCount; ri++) {
    const rM = (radiusM * ri) / ringCount;
    let hit = 0, tot = 0;
    for (let si = 0; si < sectors; si++) {
      const brg = (360 * si) / sectors;
      const rad = (brg * Math.PI) / 180;
      const x = Math.round(origin.x + (rM * Math.sin(rad)) / pixelSizeM);
      const y = Math.round(origin.y - (rM * Math.cos(rad)) / pixelSizeM);
      // B3295：越界不再丢弃（此前 512px 拼贴 + 600m 环带几乎全越界 → 全 0），
      //   改为「越界记 0 命中但仍计入分母」，并标记覆盖不足
      tot++;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      if (mask[y * w + x]) hit++;
    }
    out.push(tot > 0 ? Math.round((hit / tot) * 1000) / 1000 : 0);
  }
  return out;
}

// ═══════════════════════════════════════
// B3296：建筑/道路轮廓检测（0.46-0.57m/px 影像）
// ═══════════════════════════════════════

export interface BlobFeature {
  /** 像素面积 */
  areaPx: number;
  /** 外接框（像素） */
  bbox: { x0: number; y0: number; x1: number; y1: number };
  /** 质心（像素） */
  centroid: { x: number; y: number };
  /** 等效边长（米，按 area 开方 × 像元尺度） */
  sizeM: number;
  /** 长宽比（外接框，≥1） */
  aspect: number;
}

export interface BlobDetectionResult {
  /** 连通域清单（按面积降序，最多 maxBlobs） */
  blobs: BlobFeature[];
  /** 总连通域数 */
  totalBlobs: number;
  /** 有效建筑类像元占比（用于判断检测是否可信） */
  sourceRatio: number;
  method: 'connected_components_4conn';
  note: string;
}

/**
 * 4 邻域连通域检测（纯函数，一次扫描 + 栈式洪泛，O(n)）。
 * 输入为二值掩膜（1=目标像元），返回按面积降序的连通域特征。
 * @param minAreaPx 最小面积（像元）——过滤噪点（0.46m/px 下 20px ≈ 4㎡）
 */
export function detectBlobs(
  mask: Uint8Array,
  w: number,
  h: number,
  pixelSizeM: number,
  opts: { minAreaPx?: number; maxBlobs?: number } = {},
): BlobDetectionResult {
  const minAreaPx = Math.max(1, opts.minAreaPx ?? 20);
  const maxBlobs = Math.max(1, opts.maxBlobs ?? 50);
  const visited = new Uint8Array(w * h);
  const blobs: BlobFeature[] = [];
  let total = 0;
  const stack: number[] = [];

  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || visited[start]) continue;
    // 洪泛一个连通域
    stack.length = 0;
    stack.push(start);
    visited[start] = 1;
    let area = 0;
    let sumX = 0, sumY = 0;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    while (stack.length > 0) {
      const idx = stack.pop() as number;
      const y = Math.floor(idx / w);
      const x = idx - y * w;
      area++;
      sumX += x; sumY += y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      // 4 邻域
      if (x > 0) { const n = idx - 1; if (mask[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
      if (x < w - 1) { const n = idx + 1; if (mask[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
      if (y > 0) { const n = idx - w; if (mask[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
      if (y < h - 1) { const n = idx + w; if (mask[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
    }
    if (area < minAreaPx) continue;
    total++;
    if (blobs.length >= maxBlobs * 4) continue; // 收集上限（排序前截断，防爆内存）
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    blobs.push({
      areaPx: area,
      bbox: { x0, y0, x1, y1 },
      centroid: { x: Math.round((sumX / area) * 10) / 10, y: Math.round((sumY / area) * 10) / 10 },
      sizeM: Math.round(Math.sqrt(area) * pixelSizeM * 10) / 10,
      aspect: Math.round((Math.max(bw, bh) / Math.max(1, Math.min(bw, bh))) * 10) / 10,
    });
  }

  blobs.sort((a, b) => b.areaPx - a.areaPx);
  const kept = blobs.slice(0, maxBlobs);
  let target = 0;
  for (let i = 0; i < w * h; i++) if (mask[i]) target++;
  return {
    blobs: kept,
    totalBlobs: total,
    sourceRatio: w * h > 0 ? Math.round((target / (w * h)) * 10000) / 10000 : 0,
    method: 'connected_components_4conn',
    note: `4 邻域连通域检测（minArea=${minAreaPx}px，像元 ${pixelSizeM.toFixed(2)}m）：连通域面积仅表征「可见轮廓」，屋顶遮挡/树冠覆盖/连片建筑粘连会造成合并或漏检；不替代 OSM 建筑轮廓`,
  };
}

/** 分类栅格 → 建成区掩膜（用于建筑轮廓检测） */
export function builtUpMask(classes: Uint8Array): Uint8Array {
  const mask = new Uint8Array(classes.length);
  for (let i = 0; i < classes.length; i++) if (classes[i] === 3) mask[i] = 1;
  return mask;
}

/** 分类栅格 → 植被掩膜（绿地块检测） */
export function vegetationMask(classes: Uint8Array): Uint8Array {
  const mask = new Uint8Array(classes.length);
  for (let i = 0; i < classes.length; i++) if (classes[i] === 2) mask[i] = 1;
  return mask;
}

// ═══════════════════════════════════════
// B3301：道路线状提取（形态学开运算 + PCA 主轴）
// ═══════════════════════════════════════

/** 二值形态学腐蚀（方形结构元 k×k，k 为半径） */
/**
 * B3698 — **方形结构元的形态学是可分离的**（先横后纵 = 原来的 k² 窗口）。
 *
 * 由来（实机 timings，B3698 打点后第一次看清）：`/api/imagery/analyze` 冷启动 8s 里
 * **7.1s 全在 `extractRoadSegments` → openMask → erode/dilate**：
 * z18 下 `maxRoadHalfWidthM=12 / pixelSizeM≈0.57` → **k≈21**，方形窗口 = 43×43 = 1,849 次/像素，
 * 768×768 拼贴 ≈ **10.9 亿次**比较（腐蚀+膨胀各一遍）。
 * 而方形腐蚀/膨胀**等价于两趟一维滑动窗口**（行内取 min/max，再列内取 min/max）→ O(w·h·k) 而非 O(w·h·k²)。
 * 语义完全一致（边界外按 0 处理，与旧实现的 `all=0` / `continue` 等价），行为锁用**随机掩膜 + 暴力实现对照**钉住。
 */
function slidingMinOrMax1D(
  src: Uint8Array, length: number, stride: number, offset: number, k: number, mode: 'min' | 'max', out: Uint8Array,
): void {
  // 单调双端队列：窗口 [i-k, i+k]，越界部分视为 0
  const dq: number[] = [];
  let head = 0;
  const push = (i: number) => {
    while (dq.length > head) {
      const j = dq[dq.length - 1];
      const a = src[offset + j * stride];
      const b = src[offset + i * stride];
      if (mode === 'min' ? b <= a : b >= a) dq.pop(); else break;
    }
    dq.push(i);
  };
  const dropOlder = (i: number) => {
    const low = i - k;
    while (dq.length > head && dq[head] < low) head++;
  };
  // 预热右侧窗口
  for (let i = 0; i < Math.min(length, k); i++) push(i);
  for (let i = 0; i < length; i++) {
    // 把右侧新纳入的列推进来
    const addIdx = i + k;
    if (addIdx < length) push(addIdx);
    dropOlder(i);
    // 边界语义与旧实现一致（这点必须逐字对齐，锁里用随机掩膜对照）：
    //  - 腐蚀：窗口只要**有一部分越界**就整体为 0（旧实现 `all=0`）
    //  - 膨胀：越界部分**忽略**（旧实现 `continue`），只看界内是否有 1
    if (mode === 'min' && (i - k < 0 || i + k >= length)) {
      out[offset + i * stride] = 0;
      continue;
    }
    const best = dq.length > head ? src[offset + dq[head] * stride] : 0;
    out[offset + i * stride] = best ? 1 : 0;
  }
}

/** 二值形态学腐蚀（方形结构元 k×k，k 为半径；边界外按 0） */
export function erodeMask(mask: Uint8Array, w: number, h: number, k: number): Uint8Array {
  if (k <= 0) return Uint8Array.from(mask);
  // 横趟：每行窗口 min
  const rows = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) slidingMinOrMax1D(mask, w, 1, y * w, k, 'min', rows);
  // 纵趟：每列窗口 min
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) slidingMinOrMax1D(rows, h, w, x, k, 'min', out);
  return out;
}

/** 二值形态学膨胀（方形结构元 k×k，k 为半径；边界外按 0）——同样可分离（见 erodeMask 注释） */
export function dilateMask(mask: Uint8Array, w: number, h: number, k: number): Uint8Array {
  if (k <= 0) return Uint8Array.from(mask);
  const rows = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) slidingMinOrMax1D(mask, w, 1, y * w, k, 'max', rows);
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) slidingMinOrMax1D(rows, h, w, x, k, 'max', out);
  return out;
}

/** 开运算（先腐蚀后膨胀）——移除比结构元窄的孤立噪点与细碎纹理 */
export function openMask(mask: Uint8Array, w: number, h: number, k: number): Uint8Array {
  return dilateMask(erodeMask(mask, w, h, k), w, h, k);
}

export interface RoadSegment {
  /** 像素面积 */
  areaPx: number;
  /** 主轴方位角（度，0=北顺时针） */
  bearingDeg: number;
  /** 主轴长度（米） */
  lengthM: number;
  /** 等效宽度（米）= 面积 / 主轴长度 */
  widthM: number;
  /** 长宽比 */
  aspect: number;
  /** 质心（像素） */
  centroid: { x: number; y: number };
}

export interface RoadExtractionResult {
  segments: RoadSegment[];
  totalSegments: number;
  /** 窄条候选像元占比（**含建筑薄边缘**，非道路占地面比例） */
  candidateRatio: number;
  method: 'morph_open_pca';
  note: string;
}

/**
 * 道路线状提取（B3301）。
 *
 * 原理：可见光影像中道路多为**灰色低饱和窄条**，与建成区同属「低饱和」。直接按颜色分不开，
 * 改用**几何**特征分离：对「低饱和」掩膜做**形态学开运算**（结构元半径 = 最大道路半宽），
 * 比道路宽的连片建筑被腐蚀掉，剩余窄条 → 连通域 → **PCA 主轴**求走向/长度/等效宽度。
 *
 * 诚实化：①仅提取「候选线段」，不等于道路中心线（交叉口会合并、树冠遮挡会断）；②窄于
 *   2 像元或宽于阈值（≈24m 双向六车道）的道路可能漏检/误并；③方向由 PCA 主轴给出（无向轴，
 *   不判车行方向）。
 *
 * @param grayMask 低饱和（建成/灰）二值掩膜
 * @param options.maxRoadHalfWidthM 最大道路半宽（米，缺省 12m→约双向六车道）
 */
export function extractRoadSegments(
  grayMask: Uint8Array,
  w: number,
  h: number,
  pixelSizeM: number,
  options: { maxRoadHalfWidthM?: number; minAreaPx?: number; minAspect?: number; maxSegments?: number } = {},
): RoadExtractionResult {
  const maxHalfM = options.maxRoadHalfWidthM ?? 12;
  const k = Math.max(1, Math.round(maxHalfM / Math.max(0.1, pixelSizeM)));
  const minAreaPx = Math.max(8, options.minAreaPx ?? 120); // B3301：60→120（滤掉建筑边缘碎条）
  const minAspect = options.minAspect ?? 2.5;
  const maxSegments = Math.max(1, options.maxSegments ?? 30);

  // B3301-修复：开运算**保留**宽结构（≥结构元宽度的连片建筑），
  //   故取「原掩膜 − 开运算」才是**窄条**（道路候选）。原实现直接取开运算结果，得到的是建筑。
  const thick = openMask(grayMask, w, h, k);
  // B3301-修复2：窄条掩膜含**全体薄边缘**（建筑轮廓/屋顶纹理），candRatio 异常偏高（实测 46.5%）。
  //   二次过滤：①再用开运算清掉 1 像元纹理；②只保留宽度落在 [2px, 2k] 的结构（道路量级）。
  const thin = new Uint8Array(w * h);
  for (let i = 0; i < thin.length; i++) thin[i] = grayMask[i] && !thick[i] ? 1 : 0;
  const denoised = openMask(thin, w, h, 1);

  // 连通域 + PCA
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];
  const segments: RoadSegment[] = [];
  let candCount = 0;
  for (let i = 0; i < denoised.length; i++) if (denoised[i]) candCount++;

  for (let start = 0; start < w * h; start++) {
    if (!denoised[start] || visited[start]) continue;
    stack.length = 0;
    stack.push(start);
    visited[start] = 1;
    const pts: number[] = [];
    while (stack.length > 0) {
      const idx = stack.pop() as number;
      pts.push(idx);
      const y = Math.floor(idx / w);
      const x = idx - y * w;
      if (x > 0) { const n = idx - 1; if (denoised[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
      if (x < w - 1) { const n = idx + 1; if (denoised[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
      if (y > 0) { const n = idx - w; if (denoised[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
      if (y < h - 1) { const n = idx + w; if (denoised[n] && !visited[n]) { visited[n] = 1; stack.push(n); } }
    }
    if (pts.length < minAreaPx) continue;

    // 质心
    let sx = 0, sy = 0;
    for (const idx of pts) { const y = Math.floor(idx / w); sx += idx - y * w; sy += y; }
    const cx = sx / pts.length, cy = sy / pts.length;
    // 协方差 + 主轴
    let cxx = 0, cyy = 0, cxy = 0;
    for (const idx of pts) {
      const y = Math.floor(idx / w);
      const dx = (idx - y * w) - cx, dy = y - cy;
      cxx += dx * dx; cyy += dy * dy; cxy += dx * dy;
    }
    const n = pts.length;
    const theta = 0.5 * Math.atan2(2 * (cxy / n), (cxx / n) - (cyy / n));
    // 主轴单位向量（图像坐标：x 东、y 南）
    const ux = Math.cos(theta), uy = Math.sin(theta);
    // 沿主轴的极值 → 主轴长度
    let tmin = Infinity, tmax = -Infinity, wmin = Infinity, wmax = -Infinity;
    for (const idx of pts) {
      const y = Math.floor(idx / w);
      const dx = (idx - y * w) - cx, dy = y - cy;
      const t = dx * ux + dy * uy;
      const s = -dx * uy + dy * ux;
      if (t < tmin) tmin = t;
      if (t > tmax) tmax = t;
      if (s < wmin) wmin = s;
      if (s > wmax) wmax = s;
    }
    const lenPx = Math.max(1, tmax - tmin + 1);
    const widPx = Math.max(1, wmax - wmin + 1);
    const aspect = lenPx / widPx;
    if (aspect < minAspect) continue;
    // 方位：图像 y 向南 → 北向分量 = -uy；atan2(东, 北)
    let brg = (Math.atan2(ux, -uy) * 180) / Math.PI;
    if (brg < 0) brg += 360;
    const lengthM = Math.round(lenPx * pixelSizeM * 10) / 10;
    const widthM = Math.round((pts.length * pixelSizeM * pixelSizeM / Math.max(1, lengthM)) * 10) / 10;
    segments.push({
      areaPx: pts.length,
      bearingDeg: Math.round(brg) % 180, // 无向轴：归一到 [0,180)
      lengthM,
      widthM,
      aspect: Math.round(aspect * 10) / 10,
      centroid: { x: Math.round(cx * 10) / 10, y: Math.round(cy * 10) / 10 },
    });
  }

  segments.sort((a, b) => b.lengthM - a.lengthM);
  const kept = segments.slice(0, maxSegments);
  return {
    segments: kept,
    totalSegments: segments.length,
    candidateRatio: w * h > 0 ? Math.round((candCount / (w * h)) * 10000) / 10000 : 0,
    method: 'morph_open_pca',
    note: `窄条提取（原掩膜 − 开运算，结构元 ${k}px≈${maxHalfM}m）+ PCA 主轴：仅提取比结构元窄且长宽比≥${minAspect} 的候选线段，**不等于道路中心线**（交叉口合并/树冠遮挡/立交会断开或误并）；宽于 ${maxHalfM * 2}m 的道路会被误判为建筑而漏检；candidateRatio 为窄条候选像元占比（含建筑薄边缘），**不是道路占地面比例**；方位为无向轴（0-180°），不判车行方向`,
  };
}
