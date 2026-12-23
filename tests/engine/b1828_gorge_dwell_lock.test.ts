/**
 * B1828 过峡驻留可达性锁（阴宅实机批五要素复检）。
 *
 * 背景（B1828 实机复检发现）：
 * - B1826 修复后过峡数据链全通（gorges 序列化/DEM Array.from/两段式回填/
 *   dataFp 四层），但 B1828 实机轮「▶ 龙脉动画」过峡驻留不触发：
 *   43 帧连点画面中心全部 miss，日志无「龙脉追踪动画开始」。
 * - 根因排查：探针先误点「🌐 3D」（MapLibre globe 视图）而非「🐲 寻龙」
 *   （viewMode='3d-dragon'，YinTerrain3DScene 挂载需 fullDemData 就绪）；
 *   修正后动画正常启动。
 * - 次生根因：playDragonTraceAnimation 驻留点投影阈值 nearTh =
 *   terrainWidth*0.04（20km 场景 ≈800m），两段式重跑 pass2 主脉几何
 *   抖动使回填的 pass1 gorges 投影距离超阈值 → stops 空 → 无「过峡·束气」
 *   驻留 → 点击必 miss。B1828 将 nearTh 放宽至 0.06（≈1.2km，动画层
 *   UI 参数，非过峡检测算法红线）。
 * - 实机证据（B1828 探针，秦始皇陵 preset）：
 *   ①「🐲寻龙」→ 3D 场景 ready ~2s；②「▶ 龙脉动画」点击命中；
 *   ③ gorge panel HIT at iter 40（~11.2s，过峡驻留窗口内）；
 *   ④ 截图 docs/_b1828_yin_live.png：黄色追踪管道 + 金色驻留环 +
 *      「峡中无水」驻留标签 + 白/青箭头场 + 蓝色水系宽带 + 聚水汇高亮 +
 *      图例 8/8 + 滑条 22 + anim 气场/龙脉/风。
 *
 * 锁策略：源码文本锁（nearTh 参数 + 驻留逻辑 + 挂载条件）+ 视图模式
 * 语义锁（'3d-dragon' 需 fullDemData）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf-8');

describe('B1828 过峡驻留可达性锁', () => {
  // ── ① 驻留投影阈值参数落锁 ──
  it('1.1 playDragonTraceAnimation nearTh = terrainWidth*0.06（B1828 放宽注释锚定）', () => {
    const src = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(src).toContain('B1828：nearTh 从 terrainWidth*0.04 提至 0.06');
    expect(src).toMatch(/nearTh\s*=\s*Math\.max\(1\.5,\s*this\.terrainWidth\s*\*\s*0\.06\)/);
    // 旧值 0.04 不得残留于驻留计算（防回退）
    expect(src).not.toMatch(/nearTh\s*=\s*Math\.max\(1\.5,\s*this\.terrainWidth\s*\*\s*0\.04\)/);
  });

  // ── ② 驻留点生成逻辑完整性 ──
  it('1.2 驻留点 stops 由 gorgePositions 投影主脉曲线生成（200 采样 + nearTh 过滤）', () => {
    const src = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(src).toContain('if (this.gorgePositions.length > 0)');
    expect(src).toMatch(/for\s*\(let\s+i\s*=\s*0;\s*i\s*<=\s*200;\s*i\+\+\)/);
    expect(src).toMatch(/bestD\s*<=\s*nearTh/);
    expect(src).toContain('stops.sort((a, b) => a.t - b.t)');
  });

  // ── ③ 驻留窗口与视觉反馈参数 ──
  it('1.3 过峡驻留 700ms + 高亮光环 + 「过峡·束气」浮动标签', () => {
    const src = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(src).toContain('dwellUntil = now + 700');
    expect(src).toContain("createTextSprite('过峡·束气', 0xffd700)");
    expect(src).toMatch(/RingGeometry\(0\.5,\s*0\.85,\s*32\)/);
  });

  // ── ④ 3D 场景挂载条件（探针排障结论固化）──
  it('2.1 YinTerrain3DScene 仅在 viewMode=3d-dragon 且 fullDemData 就绪时挂载', () => {
    const src = read('src/components/panels/yin/YinMapView.tsx');
    expect(src).toMatch(/viewMode === '3d-dragon' && !fullDemData/);
    expect(src).toMatch(/viewMode === '3d-dragon' && fullDemData/);
    expect(src).toContain('YinTerrain3DSceneLazy');
  });

  // ── ⑤ 视图模式按钮语义（🌐 3D vs 🐲 寻龙）──
  it('2.2 YinToolbar「🐲 寻龙」按钮绑定 3d-dragon（非 3d），hasDem 门控', () => {
    const src = read('src/components/panels/yin/YinToolbar.tsx');
    expect(src).toMatch(/setViewMode\('3d-dragon'\)/);
    expect(src).toMatch(/disabled=\{!hasDem\}/);
  });

  // ── ⑥ 动画时长语义（帧率无关性护栏）──
  it('2.3 主脉行进 progress += 0.0035（约 4.8s 全程）与 orbit 4.2s 收尾保持', () => {
    const src = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(src).toMatch(/dt\.progress \+= 0\.0035/);
    expect(src).toContain('const ORBIT_MS = 4200');
  });
});
