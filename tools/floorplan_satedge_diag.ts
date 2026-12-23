/**
 * 饱和度边界诊断：验证"墙线 = 低饱和/高饱和色彩突变边界"假设
 * 对饱和度通道做 Sobel + 阈值 + 闭运算 + Hough，统计直线数量与 top60 特征
 * 运行: npx tsx tools/floorplan_satedge_diag.ts <图片路径> [最长边]
 */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const jpeg = require('jpeg-js');
const fs = require('node:fs');

function main() {
  const imgPath = process.argv[2];
  if (!imgPath) { console.error('用法: npx tsx tools/floorplan_satedge_diag.ts <图片路径>'); process.exit(1); }
  const maxSide = Number(process.argv[3] ?? 1800);
  const buf = fs.readFileSync(imgPath);
  const raw = jpeg.decode(buf, { useTArray: true, maxMemoryUsageInMB: 1024 });
  const ow = raw.width, oh = raw.height;

  // 1) 最近邻缩放
  const scale = Math.min(1, maxSide / Math.max(ow, oh));
  const w = Math.max(1, Math.round(ow * scale));
  const h = Math.max(1, Math.round(oh * scale));
  const src = raw.data;
  console.log(`原图 ${ow}x${oh} → 缩放 ${w}x${h} (scale=${scale.toFixed(3)})`);

  // 2) 饱和度通道 + 亮度通道
  const sat = new Float32Array(w * h);
  const light = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(oh - 1, Math.round(y / scale));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(ow - 1, Math.round(x / scale));
      const i = (sy * ow + sx) * 4;
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      sat[y * w + x] = mx === 0 ? 0 : (mx - mn) / mx;
      light[y * w + x] = mx / 255;
    }
  }

  // 3) 饱和度高斯模糊(sigma 2, 3x3近似)
  const blur = (arr: Float32Array): Float32Array => {
    const out = new Float32Array(arr.length);
    const k = [1, 2, 1, 2, 4, 2, 1, 2, 1];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            s += arr[(y + dy) * w + x + dx] * k[(dy + 1) * 3 + dx + 1];
        out[y * w + x] = s / 16;
      }
    }
    return out;
  };
  const satSmooth = blur(sat);

  // 4) Sobel 梯度幅度
  const mag = new Float32Array(w * h);
  let maxMag = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx = -satSmooth[(y-1)*w+x-1] + satSmooth[(y-1)*w+x+1]
               - 2*satSmooth[y*w+x-1] + 2*satSmooth[y*w+x+1]
               - satSmooth[(y+1)*w+x-1] + satSmooth[(y+1)*w+x+1];
      const gy = -satSmooth[(y-1)*w+x-1] - 2*satSmooth[(y-1)*w+x] - satSmooth[(y-1)*w+x+1]
               + satSmooth[(y+1)*w+x-1] + 2*satSmooth[(y+1)*w+x] + satSmooth[(y+1)*w+x+1];
      const m = Math.sqrt(gx * gx + gy * gy);
      mag[y * w + x] = m;
      if (m > maxMag) maxMag = m;
    }
  }
  console.log(`饱和度梯度最大幅值: ${maxMag.toFixed(3)}`);

  // 5) 阈值化 → 掩码（分别试 0.15 / 0.25 / 0.35）
  for (const th of [0.15, 0.25, 0.35]) {
    const mask = new Uint8Array(w * h);
    let cnt = 0;
    for (let i = 0; i < w * h; i++) if (mag[i] >= th) { mask[i] = 255; cnt++; }
    const ratio = cnt / (w * h);
    // 闭运算 (3x3 菱形)
    const closed = closeOp(mask, w, h);
    const edgeCnt = closed.reduce((a, v) => a + (v === 255 ? 1 : 0), 0);
    console.log(`\n=== 阈值 ${th} ===`);
    console.log(`掩码占比 ${(ratio * 100).toFixed(2)}% (${cnt}px)，闭运算后 ${(edgeCnt / (w * h) * 100).toFixed(2)}%`);

    // 6) Hough
    const { lines, totalCandidates } = houghStats(closed, w, h, 40);
    console.log(`Hough≥40 候选 ${totalCandidates} 条，top60 中:`);
    const top = lines.slice(0, 60);
    const lens = top.map(l => Math.hypot(w, h)); // 占位，稍后按 rho/theta 求截线长
    const lenInfo = top.map(l => {
      const cosT = Math.cos(l.theta), sinT = Math.sin(l.theta);
      let x1 = 0, y1 = sinT !== 0 ? l.rho / sinT : 0;
      let x2 = w, y2 = sinT !== 0 ? (l.rho - w * cosT) / sinT : 0;
      if (Math.abs(sinT) < 0.01) { x1 = x2 = l.rho / cosT; y1 = 0; y2 = h; }
      if (Math.abs(cosT) < 0.01) { y1 = y2 = l.rho / sinT; x1 = 0; x2 = w; }
      const cx = Math.max(0, Math.min(w, x1)), cy = Math.max(0, Math.min(h, y1));
      const cxx = Math.max(0, Math.min(w, x2)), cyy = Math.max(0, Math.min(h, y2));
      return Math.hypot(cxx - cx, cyy - cy);
    });
    const avgLen = lenInfo.reduce((a, b) => a + b, 0) / Math.max(1, lenInfo.length);
    const horiz = top.filter(l => { const d = Math.abs(l.theta * 180 / Math.PI - 90); return d < 15 || d > 165; }).length;
    const vert = top.filter(l => { const d = Math.abs(l.theta * 180 / Math.PI - 90); return d >= 15 && d <= 165; }).length;
    const avgVotes = top.reduce((a, l) => a + l.votes, 0) / Math.max(1, top.length);
    console.log(`  平均截线长 ${avgLen.toFixed(0)}px，近水平 ${horiz} 条，其余 ${vert} 条，平均投票 ${avgVotes.toFixed(0)}`);
    console.log(`  top10:`, top.slice(0, 10).map(l => `v${l.votes}@${(l.theta * 180 / Math.PI).toFixed(0)}°`).join(' '));
  }
}

/** 3x3 十字闭运算 */
function closeOp(mask: Uint8Array, w: number, h: number): Uint8Array {
  // dilate(十字) → erode(十字)
  const dil = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (const [dx, dy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]] as const) {
        const px = x + dx, py = y + dy;
        if (px >= 0 && px < w && py >= 0 && py < h && mask[py * w + px] === 255) { v = 255; break; }
      }
      dil[y * w + x] = v;
    }
  }
  const ero = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 255;
      for (const [dx, dy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]] as const) {
        const px = x + dx, py = y + dy;
        if (px >= 0 && px < w && py >= 0 && py < h && dil[py * w + px] !== 255) { v = 0; break; }
        if (px < 0 || px >= w || py < 0 || py >= h) { v = 0; break; }
      }
      ero[y * w + x] = v;
    }
  }
  return ero;
}

interface HL { rho: number; theta: number; votes: number; }

/** 标准 Hough，返回 top2000 与全部候选数 */
function houghStats(edges: Uint8Array, w: number, h: number, threshold: number): { lines: HL[]; totalCandidates: number } {
  const maxRho = Math.ceil(Math.sqrt(w * w + h * h));
  const thetaSteps = 180;
  const acc = new Int32Array(2 * maxRho * thetaSteps);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (edges[y * w + x] !== 255) continue;
      for (let t = 0; t < thetaSteps; t++) {
        const theta = (t * Math.PI) / thetaSteps;
        const rho = Math.round(x * Math.cos(theta) + y * Math.sin(theta));
        acc[(rho + maxRho) * thetaSteps + t]++;
      }
    }
  }
  const lines: HL[] = [];
  for (let r = 0; r < 2 * maxRho; r++) {
    for (let t = 0; t < thetaSteps; t++) {
      const v = acc[r * thetaSteps + t];
      if (v >= threshold) lines.push({ rho: r - maxRho, theta: (t * Math.PI) / thetaSteps, votes: v });
    }
  }
  lines.sort((a, b) => b.votes - a.votes);
  return { lines: lines.slice(0, 2000), totalCandidates: lines.length };
}

main();
