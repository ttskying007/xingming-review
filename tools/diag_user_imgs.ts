import { readFileSync } from 'fs';
import { recognizeFloorplanImage } from '../src/engine/fengshui/yang/floorplan_ai_server';

async function main() {
  for (const f of ['FyjQvXlaAAEssM7.jpg', 'GcuHm8cbcAAdZ7L.jpg', 'HLBz_KaaYAEQ_gB.jpg', 'HLQXZiNakAAL1JO.jpg']) {
    const b64 = readFileSync(f).toString('base64');
    try {
      const r = await recognizeFloorplanImage(b64);
      const fp = r.floorPlan;
      const primary = fp.rooms.filter(x => ['bedroom', 'kitchen', 'living', 'bathroom'].includes(x.type)).length;
      console.log(f, '| OK | 房间', fp.rooms.length, '(主要', primary + ')', '门', fp.doors.length, '窗', r.windows.length, '墙', r.walls.length, '| 诊断:', r.diagnosis.verdict, r.diagnosis.inverted ? '反色' : '', r.diagnosis.cropped ? '裁剪' : '');
      r.debugInfo.forEach(d => console.log('   ', d));
    } catch (e) {
      console.log(f, '| REJECT |', (e as Error).message);
    }
  }
}
main();
