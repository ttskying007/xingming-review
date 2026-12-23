import { readFileSync } from 'fs';
import { recognizeFloorplanImage } from '../src/engine/fengshui/yang/floorplan_ai_server';

async function main() {
  // 从 diag_files.txt 读取实际文件名（避免控制台编码问题）
  const names = readFileSync('diag_files.txt', 'utf8')
    .split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
  for (const f of names) {
    const b64 = readFileSync(f).toString('base64');
    try {
      const r = await recognizeFloorplanImage(b64);
      const fp = r.floorPlan;
      const primary = fp.rooms.filter(x => ['bedroom', 'kitchen', 'living', 'bathroom'].includes(x.type)).length;
      console.log('=====', f, '=====');
      console.log('诊断:', r.diagnosis.verdict, '| 反色:', r.diagnosis.inverted, '| 裁剪:', r.diagnosis.cropped);
      console.log('房间', fp.rooms.length, '(主要', primary + ')', '门', fp.doors.length, '窗', r.windows.length, '墙', r.walls.length, '置信度', r.confidence.toFixed(3));
      r.debugInfo.forEach(d => console.log('  ', d));
      for (const room of fp.rooms) {
        console.log(`   ${room.name}(${room.type}) bbox=(${room.x},${room.y},${room.width}x${room.height})`);
      }
      // 重叠检测（含详情，排查剩余重叠对身份）
      let overlaps = 0, totalPair = 0;
      for (let i = 0; i < fp.rooms.length; i++) {
        for (let j = i + 1; j < fp.rooms.length; j++) {
          const a = fp.rooms[i], b = fp.rooms[j];
          const ix = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
          const iy = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
          if (ix > 0 && iy > 0) {
            const inter = ix * iy;
            const minArea = Math.min(a.width * a.height, b.width * b.height);
            const ratio = inter / minArea;
            if (ratio > 0.15) {
              overlaps++;
              console.log(`   ⚠ 重叠: ${a.name}(${a.x},${a.y},${a.width}x${a.height}) × ${b.name}(${b.x},${b.y},${b.width}x${b.height}) inter=${ix}x${iy} ratio=${ratio.toFixed(2)}`);
            }
            totalPair++;
          }
        }
      }
      console.log(`  房间重叠对: ${overlaps}/${totalPair}`);
    } catch (e) {
      console.log('=====', f, '=====');
      console.log('REJECT:', (e as Error).message);
    }
  }
}
main();
