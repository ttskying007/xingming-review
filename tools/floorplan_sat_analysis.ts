/**
 * 饱和度/亮度分析：验证"墙体低饱和暗色、家具高饱和彩色"假设
 * 运行: npx tsx tools/floorplan_sat_analysis.ts <图片路径>
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const jpeg = require('jpeg-js');
const fs = require('node:fs');

function main() {
  const imgPath = process.argv[2];
  if (!imgPath) { console.error('用法: npx tsx tools/floorplan_sat_analysis.ts <图片路径>'); process.exit(1); }
  const buf = fs.readFileSync(imgPath);
  const raw = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 1024 });
  const w = raw.width, h = raw.height;
  const data = raw.data;
  console.log(`尺寸: ${w}x${h}`);

  // 采样统计（每 4px）
  const histSat = new Array(101).fill(0);
  const histLight = new Array(101).fill(0);
  const histDark = new Array(101).fill(0); // 暗色像素的饱和度分布
  const histSatDark = new Array(101).fill(0); // 低饱和像素的亮度分布
  let n = 0;
  for (let i = 0; i < w * h; i += 4) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const light = mx / 255;
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    const si = Math.round(sat * 100);
    const li = Math.round(light * 100);
    histSat[si]++; histLight[li]++;
    if (light < 0.6) { histDark[si]++; n++; }
    if (sat < 0.25) histSatDark[li]++;
  }
  const total = Math.ceil(w * h / 4);
  const pct = (arr: number[]) => arr.map((v, i) => `${i}:${((v / total) * 100).toFixed(1)}%`).filter((s, i) => arr[i] > total * 0.005).join(' ');

  console.log('饱和度分布(占比>0.5%):', pct(histSat));
  console.log('亮度分布(占比>0.5%):', pct(histLight));
  console.log(`暗色(亮度<60%)像素占总采样: ${(n / total * 100).toFixed(1)}%`);
  console.log('暗色像素饱和度分布(占比>0.5%):', pct(histDark));
  console.log('低饱和(<25%)像素亮度分布(占比>0.5%):', pct(histSatDark));

  // 假设验证
  const darkLowSat = histDark.slice(0, 25).reduce((a, b) => a + b, 0) / Math.max(n, 1) * 100;
  console.log(`\n暗色+低饱和(饱和<25%, 亮度<60%) 占暗色像素: ${darkLowSat.toFixed(1)}%`);
}

main();
