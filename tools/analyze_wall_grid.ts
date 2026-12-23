/**
 * 墙线网格分析：水平/垂直墙线投影 → 推断实际房间网格
 * 原理：平面图中墙线是深色像素，统计每行/每列的"深色像素数"，
 *       连续的高响应带 = 墙体位置；墙体网格把图切成房间网格。
 */
import { readFileSync } from 'fs';
import { decode } from 'jpeg-js';

function loadJpeg(path: string) {
  return decode(readFileSync(path), { useTArray: true }); // RGBA 输出
}

function analyze(path: string) {
  const img = loadJpeg(path);
  const { width: w, height: h, data } = img;
  const total = w * h;

  // 深色像素判定：亮度 < 180 且非纯黑背景（背景 < 40 判定为背景本身）
  // 统计整体亮度直方图确定阈值
  let darkPixels = 0;
  const rowSum = new Float32Array(h);
  const colSum = new Float32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum < 180) {
        rowSum[y]++;
        colSum[x]++;
        darkPixels++;
      }
    }
  }
  console.log(`=== ${path} (${w}x${h}) 深色像素 ${(darkPixels / total * 100).toFixed(1)}% ===`);

  // 行投影：找连续的墙带（行深色像素 > 图宽 5% 视为墙带）
  const rowThreshold = w * 0.05;
  const colThreshold = h * 0.05;
  const rowBands: [number, number][] = [];
  let start = -1;
  for (let y = 0; y < h; y++) {
    if (rowSum[y] > rowThreshold) { if (start < 0) start = y; }
    else if (start >= 0) { rowBands.push([start, y - 1]); start = -1; }
  }
  if (start >= 0) rowBands.push([start, h - 1]);
  const colBands: [number, number][] = [];
  start = -1;
  for (let x = 0; x < w; x++) {
    if (colSum[x] > colThreshold) { if (start < 0) start = x; }
    else if (start >= 0) { colBands.push([start, x - 1]); start = -1; }
  }
  if (start >= 0) colBands.push([start, w - 1]);

  console.log(`水平墙带 ${rowBands.length} 条:`, rowBands.map(b => `y=${b[0]}-${b[1]}`).join(' '));
  console.log(`垂直墙带 ${colBands.length} 条:`, colBands.map(b => `x=${b[0]}-${b[1]}`).join(' '));

  // 房间网格：墙带之间的区域
  const rowGaps: [number, number][] = [];
  let gy = 0;
  for (const [a, b] of rowBands) { if (a - gy > 20) rowGaps.push([gy, a - 1]); gy = b + 1; }
  if (h - gy > 20) rowGaps.push([gy, h - 1]);
  const colGaps: [number, number][] = [];
  let gx = 0;
  for (const [a, b] of colBands) { if (a - gx > 20) colGaps.push([gx, a - 1]); gx = b + 1; }
  if (w - gx > 20) colGaps.push([gx, w - 1]);

  console.log(`水平房间带 ${rowGaps.length} 条:`, rowGaps.map(g => `y=${g[0]}-${g[1]}`).join(' '));
  console.log(`垂直房间带 ${colGaps.length} 条:`, colGaps.map(g => `x=${g[0]}-${g[1]}`).join(' '));
  const cells = rowGaps.length * colGaps.length;
  console.log(`→ 推断房间网格: ${rowGaps.length} x ${colGaps.length} = ${cells} 格`);
}

for (const f of ['下载.jpg', 'u=743045045,463694169&fm=253&app=138&f=JPEG.jpg', 'tools/test_floorplan_real.png']) {
  try { analyze(f); } catch (e) { console.log(`${f}: ${(e as Error).message}`); }
  console.log();
}
