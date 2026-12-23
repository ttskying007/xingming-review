/**
 * B4503 —— 阴宅 3D「线不完整」（用户直报）：桥/铁路/塔此前**静默截断**且没有输入/产出计数
 *
 * 现场（源码）：`st.bridges.slice(0, 20)`、`st.railways.slice(0, 20)`、`st.towers.slice(0, 30)`，
 * 每座桥/每条铁路各建一条 `THREE.Line`。后果有两层：
 *  1. **看不到全貌**：报告 40 座桥 ⇒ 屏幕上 20 条，而**没有任何地方会说"截断了 20 条"**；
 *  2. **画不动所以只能截断**：一条线一个 draw call，放宽上限就会掉帧。
 *
 * 处置：①桥/铁路合并为**每类一个 `LineSegments`**（draw call N→1，才有余量放宽上限）；
 * ②上限 20/30 → **500**，并把**截断数**记进 counters（`osmBridgesTruncated` 等）；
 * ③新增输入/产出计数 `osmBridgesIn/Drawn`、`osmRailwaysIn/Drawn`、`osmTowersIn`、`dragonVeinsIn/Drawn`；
 * ④`computeSubEmpty` 扩三类（有输入却 0 产出 ⇒ 自证面报警）。
 *
 * 判据：①`computeSubEmpty` 新三态（含"输入 0 不报"的反证）；②源码不许再有 `.slice(0, 20|30)` 静默截断；
 * ③合并批的 `userData.type` 与段表存在；④截断计数必须写进 counters（不能只放宽上限）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { computeSubEmpty } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8').replace(/\r\n/g, '\n');
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('B4503 阴宅 3D 桥/铁路/塔：静默截断 → 合并批 + 截断可见', () => {
  it('① computeSubEmpty：桥/铁路/塔"有输入却 0 产出"要报，输入 0 不报（反证）', () => {
    expect(computeSubEmpty({ osmBridgesIn: 12, osmBridgesDrawn: 0 })).toContain('roads.bridges');
    expect(computeSubEmpty({ osmRailwaysIn: 3, osmRailwaysDrawn: 0 })).toContain('roads.railways');
    expect(computeSubEmpty({ osmTowersIn: 9, roadsTowerMeshes: 0 })).toContain('roads.towers');

    // 有产出 ⇒ 不报
    expect(computeSubEmpty({ osmBridgesIn: 12, osmBridgesDrawn: 12 })).not.toContain('roads.bridges');
    // 输入 0 ⇒ 不报（"本来没有"不能算缺陷）
    expect(computeSubEmpty({ osmBridgesIn: 0, osmBridgesDrawn: 0 })).not.toContain('roads.bridges');
    expect(computeSubEmpty({})).not.toContain('roads.bridges');
  });

  it('② 源码：不许再有桥/铁路/塔的静默截断（.slice(0,20|30)）', () => {
    const code = strip(SRC);
    expect(code).not.toContain('(st.bridges ?? []).slice(0, 20)');
    expect(code).not.toContain('(st.railways ?? []).slice(0, 20)');
    expect(code).not.toContain('(st.towers ?? []).slice(0, 30)');
    // 放宽后的上限必须带截断计数
    expect(code).toContain('osmBridgesTruncated');
    expect(code).toContain('osmRailwaysTruncated');
    expect(code).toContain('osmTowersTruncated');
  });

  it('③ 桥/铁路合并成单批（draw call N→1），段表留 userData.per', () => {
    expect(SRC).toContain("type: 'osm_bridge_batch'");
    expect(SRC).toContain("type: 'osm_railway_batch'");
    expect(SRC).toMatch(/osm_bridge_batch[\s\S]{0,120}per: bridgePer/);
    expect(SRC).toMatch(/osm_railway_batch[\s\S]{0,120}per: railPer/);
    expect(SRC).toContain('new THREE.LineSegments(geo');
  });

  it('③b 单点几何不许静默丢：用标记点代替 + 单独计数', () => {
    expect(SRC).toContain("type: 'osm_bridge_point'");
    expect(SRC).toContain('osmBridgesSinglePoint');
    expect(SRC).toContain('osmBridgesDropped');
    // 反证：单点分支必须走"画标记点"而不是直接丢弃
    expect(SRC).toContain('bridgeSinglePoint += 1');
  });

  it('③c 计数必须是"逐桥/逐条"，不许按名字去重（同名两桥会被算成一条）', () => {
    expect(SRC).toContain('if (segs) bridgeN += 1;');
    expect(SRC).toContain('railN += 1;');
    expect(SRC).not.toContain('new Set(bridgePer.map((b) => b.name)).size');
    expect(SRC).not.toContain('new Set(railPer.map((r) => r.name)).size');
  });

  it('④ 输入/产出计数齐全（含龙脉）', () => {
    for (const k of ['osmBridgesIn', 'osmBridgesDrawn', 'osmRailwaysIn', 'osmRailwaysDrawn', 'osmTowersIn', 'dragonVeinsIn', 'dragonVeinsDrawn']) {
      expect(SRC, k).toContain(k);
    }
  });
});
