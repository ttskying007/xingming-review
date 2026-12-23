/**
 * B4372 —— **开关必须有内容**：B4371 补了 6 个按钮，但其中两个图层引擎里 0 处写入
 *
 * 取证（B4371 之后）：
 * ```
 * layers.get('mountains')      0 处写入   ← "山体阴影"只在 2D Terrain3DView 实现
 * layers.get('xingjia')        0 处写入   ← 类型和状态键都有，就是没人往里画
 * rain 4 / compassClassic 1 / qiArrows 4 / flowTrails 1   ← 这些有内容
 * ```
 * 处置：
 *  - `xingjia` **接线**：按 `details.xingjiaElements[].geometry{lat,lng,radiusKm}` 画贴地圆环（类型配色、透明度随 score），
 *    计数 `layerCounters.xingjiaDrawn / xingjiaInputs`；
 *  - `mountains` **移除开关**（留空按钮 = 骗人）：山体阴影是 2D 能力，3D 里没有对应内容；
 *  - 固化判据：**每个保留的图层开关都要能在引擎里找到 `layers.get('<id>')` 的写入**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

/** 从 SCENE 里抽出 LAYER_CONFIG 的 id 列表 */
const toggleIds = (): string[] => {
  const start = SCENE.indexOf('const LAYER_CONFIG');
  const end = SCENE.indexOf('];', start);
  const block = SCENE.slice(start, end);
  return [...block.matchAll(/\{ id: '([A-Za-z]+)'/g)].map((m) => m[1]);
};

describe('B4372 图层开关必须有内容', () => {
  it('① 形家要素真的画出来了（引擎里有写入 + 计数 + 坐标换算）', () => {
    expect(ENGINE).toContain("this.safeBuild('xingjia', () => this.buildXingjia())");
    expect(ENGINE).toContain('private buildXingjia()');
    expect(ENGINE).toMatch(/layers\.get\('xingjia'\)/);
    expect(ENGINE).toContain('xingjiaDrawn');
    expect(ENGINE).toContain('xingjiaInputs');
    // 用 latlngToScene 落位（与其它贴地图层同口径），不是手写投影
    expect(ENGINE).toMatch(/buildXingjia[\s\S]{0,1200}latlngToScene\(/);
  });

  it('② 假开关已移除：`mountains` 不再出现在 LAYER_CONFIG（它引擎里 0 写入）', () => {
    expect(toggleIds()).not.toContain('mountains');
    // 而"山体阴影"是 2D 能力，仍由 Terrain3DView 的 layers['山体阴影'] 控制（不在本锁范围）
  });

  it('③ **总判据**：每个保留的图层开关，引擎里至少有一处 `layers.get(<id>)` 写入', () => {
    const ids = toggleIds();
    expect(ids.length).toBeGreaterThanOrEqual(20);
    const noContent = ids.filter((id) => {
      // terrain / compassClassic 等特殊图层也走 layers.get(id)，统一判据即可
      const re = new RegExp(`layers\\.get\\('${id}'\\)`);
      return !re.test(ENGINE);
    });
    expect(noContent, `以下开关在引擎里没有内容：${noContent.join(', ')}`).toEqual([]);
  });

  it('④ 反证：判据真的会红（故意查一个不存在的图层）', () => {
    const fake = 'definitelyNotALayer';
    expect(new RegExp(`layers\\.get\\('${fake}'\\)`).test(ENGINE)).toBe(false);
  });

  it('⑤ 传给引擎的 props 已接通（YinMapView → Scene → Engine config）', () => {
    const MAP = fs.readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf8');
    expect(MAP).toContain('xingjiaElements=');
    expect(MAP).toMatch(/details as any\)\?\.xingjiaElements/);
    expect(SCENE).toContain('xingjiaElements,');
    expect(ENGINE).toContain("'xingjiaElements' | 'deepMarksLayers'");
  });

  it('⑥ 几何纯函数：3 条要素 ⇒ 3 个圆环，半径按 km→场景单位换算并夹在 [3, 0.25W]', async () => {
    const { xingjiaRingSpecs } = await import('../../src/engine/fengshui/yin/flow_trails.ts');
    const bbox: [number, number, number, number] = [112.44, 34.62, 112.46, 34.64];   // ≈2km
    const els = [
      { geometry: { lat: 34.630, lng: 112.445, radiusKm: 0.3 }, score: 100 },   // 300m
      { geometry: { lat: 34.635, lng: 112.450, radiusKm: 2 }, score: 50 },      // 2km（会被上界夹）
      { geometry: { lat: 34.640, lng: 112.455 }, score: 20 },                   // 无 radius ⇒ 300m 默认
      { geometry: { lat: NaN, lng: 112.45 } },                                  // 非法坐标 ⇒ 跳过
    ];
    const specs = xingjiaRingSpecs(els as never, bbox, 1000);
    expect(specs.length).toBe(3);
    expect(specs[0].radiusScene).toBeGreaterThan(3);
    expect(specs[0].radiusScene).toBeLessThanOrEqual(250);      // 0.25 × terrainWidth
    expect(specs[0].opacity).toBeGreaterThan(specs[2].opacity); // 分数高 ⇒ 更实
    expect(specs.every((s) => s.radiusScene >= 3)).toBe(true);
  });

  /**
   * B4374：真机证据的三条不变量（此前只知道 config 是 0 条，分不清"响应没有"还是"没传进引擎"）：
   *  ① 响应里若带 `xingjiaElements>0` ⇒ **引擎 inputs 必须 >0**（响应→props→config 不丢）；
   *  ② `objects === drawn === inputs`（输入、产出、计数三者对齐）；
   *  ③ 点开关后 `visible` 翻转；截图 >20KB。
   */
  it('⑦ 真机（若已存档）：响应有要素 ⇒ 引擎必须画出；开关翻转；objects===drawn===inputs', () => {
    const f = 'docs/evidence/_tmp_b4372_xingjia_layer.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(j.pageErrors).toEqual([]);
    expect(j.clicked).toBe(true);
    expect(j.after.visible).toBe(true);
    const respMax = Math.max(0, ...(j.yinResponses ?? []).map((r: any) => r.xingjiaElements ?? 0));
    if (respMax > 0) {
      expect(j.before.inputs).toBeGreaterThan(0);         // ← B4374 的核心不变量
      expect(j.before.objects).toBeGreaterThan(0);
      expect(j.before.objects).toBe(j.before.drawn);
      expect(j.before.objects).toBe(j.before.inputs);
    }
    expect(j.shotBytes).toBeGreaterThan(20000);
  });

  it('⑧ 源码：`updateTerrain` 重建链必须包含 `buildXingjia`（否则报告到达后图层恒空）', () => {
    const upd = ENGINE.slice(ENGINE.indexOf('updateTerrain('), ENGINE.indexOf('updateTerrain(') + 12000);
    expect(upd).toContain('this.buildXingjia();');
    expect(upd).toContain("mark('xingjia', tb);");
  });
});
