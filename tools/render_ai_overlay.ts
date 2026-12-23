/**
 * AI 识别结果标注渲染：原图 + 房间 bbox + 墙段 → PNG
 * 用于视觉验证识别质量（浏览器/人工查看）
 */
import { readFileSync, writeFileSync } from 'fs';
import { decode } from 'jpeg-js';
import { PNG as PNGImpl } from 'pngjs';
import { recognizeFloorplanImage } from '../src/engine/fengshui/yang/floorplan_ai_server';

// ambient.d.ts 声明过简（仅 sync.read），这里用 any 以支持 new PNG / sync.write
const PNG = PNGImpl as any;

const ROOM_COLORS: Record<string, [number, number, number]> = {
  living: [59, 130, 246], bedroom: [139, 92, 246], kitchen: [249, 115, 22],
  bathroom: [6, 182, 212], storage: [148, 163, 184], corridor: [226, 232, 240],
};

function drawLine(buf: Buffer, w: number, h: number, x1: number, y1: number, x2: number, y2: number, c: [number, number, number], t: number) {
  const len = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let i = 0; i <= len; i++) {
    const x = Math.round(x1 + (x2 - x1) * i / len);
    const y = Math.round(y1 + (y2 - y1) * i / len);
    for (let dy = -t; dy <= t; dy++) for (let dx = -t; dx <= t; dx++) {
      const px = x + dx, py = y + dy;
      if (px >= 0 && py >= 0 && px < w && py < h) {
        const idx = (py * w + px) * 4;
        buf[idx] = c[0]; buf[idx + 1] = c[1]; buf[idx + 2] = c[2]; buf[idx + 3] = 255;
      }
    }
  }
}

async function main() {
  const [srcPath, outPath] = process.argv.slice(2);
  const b64 = readFileSync(srcPath).toString('base64');
  const r = await recognizeFloorplanImage(b64);
  const { width: w, height: h } = r.floorPlan.dimensions;

  // 原图底（PNG/JPEG 通用）
  const raw = readFileSync(srcPath);
  const isPng = raw[0] === 0x89 && raw[1] === 0x50;
  const png = new PNG({ width: w, height: h });
  if (isPng) {
    const src = PNG.sync.read(raw);
    for (let i = 0; i < w * h; i++) {
      png.data[i * 4] = src.data[i * 4];
      png.data[i * 4 + 1] = src.data[i * 4 + 1];
      png.data[i * 4 + 2] = src.data[i * 4 + 2];
      png.data[i * 4 + 3] = 255;
    }
  } else {
    const img = decode(raw, { useTArray: true });
    for (let i = 0; i < w * h; i++) {
      png.data[i * 4] = img.data[i * 4];
      png.data[i * 4 + 1] = img.data[i * 4 + 1];
      png.data[i * 4 + 2] = img.data[i * 4 + 2];
      png.data[i * 4 + 3] = 255;
    }
  }

  // 房间 bbox（半透明填充 + 边框）
  for (const room of r.floorPlan.rooms) {
    const c = ROOM_COLORS[room.type] ?? [255, 255, 255];
    for (let y = room.y; y < room.y + room.height && y < h; y++) {
      for (let x = room.x; x < room.x + room.width && x < w; x++) {
        const idx = (y * w + x) * 4;
        // 边框 3px 高亮，内部 25% 混色
        const border = x < room.x + 3 || x >= room.x + room.width - 3 || y < room.y + 3 || y >= room.y + room.height - 3;
        const mix = border ? 0.85 : 0.25;
        png.data[idx] = Math.round(png.data[idx] * (1 - mix) + c[0] * mix);
        png.data[idx + 1] = Math.round(png.data[idx + 1] * (1 - mix) + c[1] * mix);
        png.data[idx + 2] = Math.round(png.data[idx + 2] * (1 - mix) + c[2] * mix);
      }
    }
    // 房间名
    const cx = room.x + room.width / 2, cy = room.y + room.height / 2;
    const label = `${room.name}`;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -label.length * 3; dx <= label.length * 3; dx++) {
      const px = Math.round(cx) + dx, py = Math.round(cy) + dy;
      if (px >= 0 && py >= 0 && px < w && py < h) {
        const idx = (py * w + px) * 4;
        png.data[idx] = 255; png.data[idx + 1] = 255; png.data[idx + 2] = 0;
      }
    }
  }

  // 墙段（红色粗线）
  for (const wall of r.walls) {
    drawLine(png.data, w, h, wall.x1, wall.y1, wall.x2, wall.y2, [255, 60, 60], Math.max(1, Math.round(wall.thickness / 2)));
  }
  // 门（绿）、窗（蓝）
  for (const d of r.doors) drawLine(png.data, w, h, d.x, d.y, d.x + d.width, d.y + d.height, [0, 255, 0], 3);
  for (const win of r.windows) drawLine(png.data, w, h, win.x, win.y, win.x + win.width, win.y + win.height, [0, 200, 255], 2);

  writeFileSync(outPath, PNG.sync.write(png));
  console.log(`OK ${outPath} (${w}x${h}) 房间${r.floorPlan.rooms.length} 门${r.doors.length} 窗${r.windows.length} 墙${r.walls.length}`);
}

main().catch(e => { console.error(e); process.exit(1); });
