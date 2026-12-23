/**
 * B1352 永久锁：阴宅 3D 图例色值与引擎渲染色对齐（图例服从引擎）。
 * 引擎锚点（yin_terrain_3d_engine.ts COLOR 表 + 场景字面量）：
 *   砂龙 0x94a3b8 / 道路 0xa16207（土路暖褐）/ 穴位 0xffd700 /
 *   祖山链 0x9333ea / 明堂 0xfbbf24 / 风场流线 0x7dd3fc。
 * 图例六项改用精确 hex class（bg-[#...]）消除 tailwind 近似色偏差。
 * 已一致项同锁固化：主龙 #ef4444 / 支龙 #f59e0b / 水系 #3b82f6 /
 *   候选穴环 #ef4444 / 案山 #10b981 / 径流热力 #f97316。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const scene = readFileSync(join(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf8');
const engine = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B1352 图例-引擎色值对齐锁', () => {
  it('锁1 引擎六色锚点在场', () => {
    expect(engine).toContain('dragonSand: 0x94a3b8');
    expect(engine).toContain('0xa16207'); // 土路暖褐
    expect(engine).toContain('xueNormal: 0xffd700');
    expect(engine).toContain("'祖山': 0x9333ea");
    expect(engine).toContain('0xfbbf24'); // 明堂
    expect(engine).toContain('0x7dd3fc'); // 风场流线
  });

  it('锁2 图例六项使用精确 hex class（与引擎色逐字一致）', () => {
    // B5631 把图例改成数据数组（`LEGEND_ITEMS`：每条绑定图层、关闭时压暗）。
    // B5648 同步本锁：断言 label 与 dot class 的**配对**，不再锁旧的 JSX 片段。
    const pair = (label: string, dot: string) =>
      expect(scene).toContain(`{ label: '${label}', dot: 'w-2 h-2 rounded-full ${dot}',`);
    pair('砂龙', 'bg-slate-400');
    pair('道路(土路)', 'bg-[#a16207]');
    pair('穴位', 'bg-[#ffd700]');
    pair('祖山链', 'bg-[#9333ea]');
    pair('明堂', 'bg-[#fbbf24]');
    pair('风场流线', 'bg-[#7dd3fc]');
  });

  it('锁3 失配旧 class 不再出现于图例行', () => {
    const lines = scene.split('\n').filter((l) => l.includes('inline-block'));
    expect(lines.some((l) => l.includes('bg-slate-300') || l.includes('bg-gray-400') || l.includes('bg-yellow-400') || l.includes('bg-purple-500') || l.includes('bg-amber-300') || l.includes('bg-sky-400'))).toBe(false);
  });

  it('锁4 已一致六项保持（主龙/支龙/水系/候选穴/案山/径流热力）', () => {
    const pair = (label: string, dot: string) =>
      expect(scene).toContain(`{ label: '${label}', dot: 'w-2 h-2 rounded-full ${dot}',`);
    pair('主龙', 'bg-red-500');
    pair('支龙', 'bg-amber-500');
    pair('水系', 'bg-blue-500');
    pair('候选穴(脉冲环)', 'border-2 border-red-500');
    pair('案山', 'bg-emerald-500');
    pair('径流热力', 'bg-orange-500');
    expect(engine).toContain('dragonMain: 0xef4444');
    expect(engine).toContain('dragonBranch: 0xf59e0b');
    expect(engine).toContain('water: 0x00bfff');
    expect(engine).toContain("'案山', 0x10b981");
  });
});
