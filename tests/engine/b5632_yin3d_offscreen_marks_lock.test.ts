/**
 * B5632 —— 用户反馈两个现象：
 *  ①「龙脉/祖山/父母山/明堂/四象/过峡/曜星/鬼星…不显示或不可见」
 *  ②「有一些粒子效果没有贴合在图上，而是偏移出去了」
 *
 * 实测（秦始皇陵，1920×1080，探针 `probe_b5632`）：
 *  - **尾迹粒子 419 个顶点 100% 出界**：`zOfRow` 写成了 `-((r/(h-1)) * …)`，
 *    而 `geoToScene` 的约定是 `z = (maxLat-lat)*米/度*scale`（**正 z**）⇒ 整片粒子被扔到图外北侧；
 *  - **标签/标记是亚像素**：七要 **0.3px**、三落 0.8px、星峰 0.9px、四象 2.3px、水口环 2.2px
 *    —— 对象在、`visible` 也为真，`emptyIntended` 只数对象数，所以**永远不报**；
 *  - 按需渲染 ⇒ 静止时不再出帧，**晚建的**深标/地标标签连一次 LOD tick 都碰不到，停在亚像素。
 *
 * 本锁：①z 方向必须为正（与 geoToScene 同向）；②标签最小 13px、标记最小 6px（上限 6×/24×）；
 * ③构建完成与增量重建后都要立刻应用（不能只等 15 帧 LOD）；④计数进自证面。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B5632 阴宅 3D 要素可见性 / 尾迹贴地', () => {
  it('① 尾迹 z 方向必须为正（此前负号 ⇒ 100% 顶点在图外）', () => {
    const s = fs.readFileSync(ENGINE, 'utf8');
    const block = s.slice(s.indexOf('const xOfCol = (c: number) => (c / Math.max(1, width - 1))'), s.indexOf('const xOfCol = (c: number) => (c / Math.max(1, width - 1))') + 600);
    expect(block).toContain('const zOfRow = (r: number) => ((r / Math.max(1, height - 1))');
    expect(block, '尾迹 z 又写成负方向了').not.toMatch(/zOfRow = \(r: number\) => -\(\(r/);
    // 与 geoToScene 的约定一致：`z = (maxLat - lat) * 米/度 * scale`（南为正）
    expect(s).toContain('const z = (maxLat - lat) * METERS_PER_DEG_LAT * terrainScale;');
    expect(block).toContain('(bbox[3] - bbox[1])');
  });

  it('② 标签最小 13px（上限 6×）/ 标记最小 6px（上限 24×）', () => {
    const s = fs.readFileSync(ENGINE, 'utf8');
    expect(s).toContain('private applyLabelMinSize(');
    expect(s).toContain('MIN_LABEL_PX = 13');
    expect(s).toMatch(/MAX_GROW = 6/);
    expect(s).toContain('private applyMarkerMinSize(');
    expect(s).toContain('private applyMarkerMinSize(minPx = 6)');
    expect(s).toContain('base * 24');            // 最小标记 SphereGeometry(0.07)
    expect(s).toContain('r > 2) return;');       // 只补"标记类"小几何，不动地形/管道
    // 基准缩放必须记住（否则每次 LOD 都乘一遍 → 越放越大）
    expect(s).toContain('if (!ud.baseScale) ud.baseScale');
    expect(s).toContain("if (ud.baseScale === undefined) ud.baseScale = mesh.scale.x || 1;");
  });

  it('③ 构建完成 / 增量重建后立刻应用（按需渲染不会再有 LOD tick）', () => {
    const s = fs.readFileSync(ENGINE, 'utf8');
    const buildEnd = s.indexOf('场景初始化完成');
    const beforeBuildEnd = s.slice(Math.max(0, buildEnd - 1200), buildEnd);
    expect(beforeBuildEnd, '构造期没在首帧前补尺寸').toContain('this.applyLabelMinSize();');
    expect(beforeBuildEnd).toContain('this.applyMarkerMinSize();');
    // 注意：注释里也出现过这句话（B3845 的说明）⇒ 只认日志调用那一处
    const updEnd = s.lastIndexOf("'DEM 增量更新完成（引擎未销毁）'");
    const beforeUpdEnd = s.slice(Math.max(0, updEnd - 1200), updEnd);
    expect(beforeUpdEnd, 'updateTerrain 末尾没补尺寸').toContain('this.applyLabelMinSize();');
    expect(beforeUpdEnd).toContain('this.applyMarkerMinSize();');
    // LOD 每 15 帧也要跑（相机拉远/拉近跟随）
    const lodStart = s.indexOf('private updateLabelLOD');
    const lod = s.slice(lodStart, lodStart + 1400);   // 只看本方法开头（标记尺寸必须在早退之前）
    expect(lod).toContain('this.applyMarkerMinSize();');
    expect(lod).toContain('this.applyLabelMinSize();');
    // 反证：标记尺寸必须在 `labelSprites.length === 0` 早退之前
    expect(lod.indexOf('this.applyMarkerMinSize();')).toBeLessThan(lod.indexOf('if (this.labelSprites.length === 0) return;'));
  });

  it('④ 计数进自证面（"小到看不见"必须可查，不是靠肉眼）', () => {
    const s = fs.readFileSync(ENGINE, 'utf8');
    for (const k of ['labelsMinPxTarget', 'markersMinPxTarget', 'markersScaledUp']) {
      expect(s, `缺计数 ${k}`).toContain(k);
    }
  });
});
