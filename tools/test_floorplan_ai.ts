/**
 * 户型 AI 识别端到端验证（模型就绪后运行）
 *
 * 用法: npx tsx tools/test_floorplan_ai.ts [图片路径...]
 * 默认: tools/test_floorplan_cad.png / color / photo 三张测试图
 *
 * 验证内容:
 * 1. 模型加载 + 推理不报错
 * 2. 房间/门/窗/墙段数量与耗时
 * 3. 输出坐标范围合法（在原图内）
 */
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { recognizeFloorplanImage } from '../src/engine/fengshui/yang/floorplan_ai_server';

const DEFAULT_IMAGES = [
  'tools/test_floorplan_cad.png',
  'tools/test_floorplan_color.png',
  'tools/test_floorplan_photo.png',
];

async function main() {
  const images = process.argv.slice(2).length > 0 ? process.argv.slice(2) : DEFAULT_IMAGES;
  let failed = 0;

  for (const rel of images) {
    const p = join(process.cwd(), rel);
    if (!existsSync(p)) {
      console.error(`✗ 文件不存在: ${p}`);
      failed++;
      continue;
    }
    const b64 = readFileSync(p).toString('base64');
    console.log(`\n===== ${rel} (${(b64.length / 1024).toFixed(0)} KB base64) =====`);
    try {
      const r = await recognizeFloorplanImage(b64);
      const { floorPlan, inferenceMs } = r as typeof r & { inferenceMs: number };
      const byType = new Map<string, number>();
      for (const room of floorPlan.rooms) {
        byType.set(room.type, (byType.get(room.type) ?? 0) + 1);
      }
      console.log(`  推理耗时: ${inferenceMs}ms, 置信度: ${r.confidence.toFixed(3)}`);
      console.log(`  房间 ${floorPlan.rooms.length} 个: ${[...byType.entries()].map(([t, n]) => `${t}×${n}`).join(', ') || '(无)'}`);
      console.log(`  门 ${floorPlan.doors.length} 个, 窗 ${r.windows.length} 个, 墙段 ${r.walls.length} 条`);
      // 坐标合法性校验
      const { width: W, height: H } = floorPlan.dimensions;
      let inRange = true;
      for (const room of floorPlan.rooms) {
        if (room.x < 0 || room.y < 0 || room.x + room.width > W || room.y + room.height > H) inRange = false;
      }
      console.log(`  坐标范围: ${inRange ? 'PASS' : 'FAIL'} (图 ${W}x${H})`);
      console.log(`  debug: ${r.debugInfo.join(' | ')}`);
      if (floorPlan.rooms.length < 2) {
        console.warn('  ⚠ 房间数偏少，可能识别不理想');
        failed++;
      }
    } catch (e) {
      console.error(`  ✗ 识别失败: ${(e as Error).message}`);
      failed++;
    }
  }

  console.log(`\n${failed === 0 ? '✅ 全部通过' : `❌ ${failed} 项失败`}`);
  process.exit(failed === 0 ? 0 : 1);
}

main();
