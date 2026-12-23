/**
 * 像素级布局分析：推断户型图的实际房间区域（与 AI 输出对比用）
 * 原理：白底平面图中，房间通常以不同颜色填充（或墙线围合）。
 *   1) 量化颜色直方图 → 主要颜色聚类
 *   2) 非白/非墙色像素 → 连通域 → bbox（候选房间区域）
 *   3) 输出区域数与 AI 房间数对比
 */
import { readFileSync } from 'fs';
import { decode } from 'jpeg-js';

function loadJpeg(path: string) {
  return decode(readFileSync(path), { useTArray: true }); // RGBA 输出
}

interface Region { minX: number; minY: number; maxX: number; maxY: number; area: number; color: string; }

function analyze(path: string) {
  const img = loadJpeg(path);
  const { width: w, height: h, data } = img; // RGBA
  const total = w * h;

  // 1. 颜色直方图（量化到 32 级/通道）
  const hist = new Map<number, number>();
  for (let i = 0; i < total; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const q = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    hist.set(q, (hist.get(q) || 0) + 1);
  }
  const topColors = [...hist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
    .map(([q, n]) => ({
      color: `#${((q >> 10) << 3).toString(16).padStart(2, '0')}${(((q >> 5) & 31) << 3).toString(16).padStart(2, '0')}${((q & 31) << 3).toString(16).padStart(2, '0')}`,
      ratio: n / total,
    }));
  console.log(`=== ${path} (${w}x${h}) ===`);
  console.log('主要颜色:', topColors.map(c => `${c.color} ${(c.ratio * 100).toFixed(1)}%`).join(' '));

  // 2. 判断背景色（占比最大且接近白/灰/黑）
  const bgQ = [...hist.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const bgR = (bgQ >> 10) << 3, bgG = ((bgQ >> 5) & 31) << 3, bgB = (bgQ & 31) << 3;
  const bgIsWhite = bgR > 200 && bgG > 200 && bgB > 200;
  const bgIsBlack = bgR < 60 && bgG < 60 && bgB < 60;
  console.log(`背景色: #${bgR.toString(16).padStart(2, '0')}${bgG.toString(16).padStart(2, '0')}${bgB.toString(16).padStart(2, '0')} (${bgIsWhite ? '白底' : bgIsBlack ? '黑底' : '灰/彩底'})`);

  // 3. 非背景连通域（房间填充色块）
  //    采样步长 2（大图加速）
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      // 与背景接近 → 背景
      const d = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
      if (d < 40) continue;
      // 灰色（墙线）→ 不作为房间
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx - mn < 25) continue;
      // 饱和色块 → 房间
      mask[y * w + x] = 1;
    }
  }
  // 连通域（4 邻域 BFS，降采样加速：步长 2）
  const regions: Region[] = [];
  const step = 2;
  const sw = Math.ceil(w / step), sh = Math.ceil(h / step);
  const labels = new Int32Array(sw * sh).fill(-1);
  const queue = new Int32Array(sw * sh);
  let nextLabel = 0;
  for (let sy = 0; sy < sh; sy++) {
    for (let sx = 0; sx < sw; sx++) {
      const px = sx * step, py = sy * step;
      if (!mask[py * w + px] || labels[sy * sw + sx] >= 0) continue;
      let qh = 0, qt = 0;
      queue[qt++] = sy * sw + sx;
      labels[sy * sw + sx] = nextLabel;
      let area = 0, minX = w, minY = h, maxX = -1, maxY = -1;
      let sr = 0, sg = 0, sb = 0;
      while (qh < qt) {
        const p = queue[qh++];
        const cy = (p / sw) | 0, cx = p % sw;
        const ox = cx * step, oy = cy * step;
        area++;
        if (ox < minX) minX = ox;
        if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy;
        if (oy > maxY) maxY = oy;
        const i = (oy * w + ox) * 4;
        sr += data[i]; sg += data[i + 1]; sb += data[i + 2];
        if (cx > 0 && mask[oy * w + ox - step] && labels[p - 1] < 0) { labels[p - 1] = nextLabel; queue[qt++] = p - 1; }
        if (cx < sw - 1 && mask[oy * w + ox + step] && labels[p + 1] < 0) { labels[p + 1] = nextLabel; queue[qt++] = p + 1; }
        if (cy > 0 && mask[(oy - step) * w + ox] && labels[p - sw] < 0) { labels[p - sw] = nextLabel; queue[qt++] = p - sw; }
        if (cy < sh - 1 && mask[(oy + step) * w + ox] && labels[p + sw] < 0) { labels[p + sw] = nextLabel; queue[qt++] = p + sw; }
      }
      const realArea = area * step * step;
      if (realArea >= total * 0.005) { // ≥ 图 0.5%
        const cr = Math.round(sr / area), cg = Math.round(sg / area), cb = Math.round(sb / area);
        regions.push({
          minX, minY, maxX, maxY, area: realArea,
          color: `#${cr.toString(16).padStart(2, '0')}${cg.toString(16).padStart(2, '0')}${cb.toString(16).padStart(2, '0')}`,
        });
      }
      nextLabel++;
    }
  }
  regions.sort((a, b) => b.area - a.area);
  console.log(`彩色区域块: ${regions.length} 个`);
  regions.forEach((r, i) => {
    console.log(`  [${i}] ${r.color} (${r.minX},${r.minY},${r.maxX - r.minX}x${r.maxY - r.minY}) 面积 ${(r.area / total * 100).toFixed(1)}%`);
  });
}

for (const f of ['下载.jpg', 'u=743045045,463694169&fm=253&app=138&f=JPEG.jpg']) {
  analyze(f);
  console.log();
}
