/**
 * B4371 —— 用户两条反馈：
 *   ① 「寻龙模式里的风的粒子可视化与材质未贴合」
 *   ② 「寻龙模式里很多可视化没有开关」
 *
 * 取证与修法：
 *  - ① 尾迹原先抬升 **+6 场景单位**（同文件里贴地图层用 +0.12/+0.18/+0.22/+1.5）
 *    ⇒ 明显悬空、不贴坡面。改为 **+1.5**（与气场箭头同档）。真机逐粒子测高差：
 *    `diffP50 = diffP95 = 1.5000`（正好 = 抬升量，说明线段贴着地形走）。
 *  - ② `layerVisibility` 里有 6 个图层**没有任何开关按钮**（`flowTrails`/`qiArrows`/`rain`/
 *    `compassClassic`/`mountains`/`xingjia`）⇒ 用户无法开关。补进 `LAYER_CONFIG`（真机按钮 18 → **29**）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

describe('B4371 尾迹贴合 + 图层开关', () => {
  it('① 尾迹抬升改为 1.5 场景单位（与其它贴地图层同档），不再是 6', () => {
    expect(ENGINE).toContain('const LIFT = 1.5;');
    expect(ENGINE).toMatch(/sampleTerrainY\(x0, z0\) \+ LIFT/);
    expect(ENGINE).not.toMatch(/sampleTerrainY\(x0, z0\) \+ 6\b/);
    // 迁移注释必须在场（否则下一轮又会被"优化"回 6）
    expect(ENGINE).toContain('B4371');
  });

  /**
   * B4390 迁移（按能力）：B4376 判定 `mountains` 是**死图层**（引擎 0 写入）并从注册表移除，
   * 于是本锁的"6 个"应断言为"**这 5 个必须在**，`mountains` 必须**不在**" —— 数量变化是能力变化，不是回归。
   */
  it('② 此前无开关的图层都进了 LAYER_CONFIG（mountains 已按 B4376 移除）', () => {
    const MUST = ['flowTrails', 'qiArrows', 'rain', 'compassClassic', 'xingjia'];
    for (const id of MUST) {
      expect(SCENE).toMatch(new RegExp(`\{ id: '${id}', label:`));
    }
    const missing = MUST.filter((id) => !new RegExp(`\{ id: '${id}', label:`).test(SCENE));
    expect(missing).toEqual([]);
    // 反证：死图层不许回来（引擎里没有任何 `layers.get('mountains')` 写入）
    expect(SCENE).not.toMatch(/\{ id: 'mountains', label:/);
    expect(ENGINE).not.toContain("layers.get('mountains')");
  });

  it('③ 反证：其它贴地图层仍在"低抬升"档（别把这次改成新的异常值）', () => {
    // 洼地水面 +0.22、贴地标点 +0.18/+0.12 —— 说明 1.5 是有依据的上界，而不是随手写的
    expect(ENGINE).toMatch(/\+ 0\.22/);
    expect(ENGINE).toMatch(/\+ 0\.18/);
    expect(ENGINE).toMatch(/\+ 1\.5/);
  });

  it('④ 证据（若已生成）：开关 ≥24 个、尾迹存在、贴合 p95 ≤3、pageErrors 空', () => {
    const f = 'docs/evidence/_tmp_b4371_flowtrail_hug.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(j.pageErrors).toEqual([]);
    expect(j.toggleButtons).toBeGreaterThanOrEqual(24);
    expect(j.trailFound).toBe(true);
    expect(j.trailVerts).toBeGreaterThan(0);
    expect(j.diffP95).toBeLessThanOrEqual(3.0);
    expect(j.diffP95).toBeGreaterThanOrEqual(0.5);   // 不为 0（否则是"画在地表里"，会 z-fighting）
    expect(j.bytes).toBeGreaterThan(20000);            // 截图不是空白
  });
});
