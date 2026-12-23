/**
 * B4027 — 四个古籍判据在 **3D 视图**里也要可见（advisory-only）
 *
 * B4019/B4020/B4022 把「水交则龙止 / 两水夹一脊 / 平中一突 / 平洋忌避」接进了报告与 **2D 面板**，
 * 但阴宅主视图是 **3D** —— 用户在那里看不到（B3856：进 details ≠ 看得见）。
 *
 * 设计约束：
 * - 引擎**只摆点不判断**（坐标由报告给，避免"两处各算一遍" —— B3848/B3951 同族）；
 * - 计数进 `layerCounters.advisoryMarks{Input,Drawn}`，并挂在 `computeSubEmpty` 的
 *   `advisory.marks` 上（输入 > 0 而产出 = 0 ⇒ 自证面立刻报，B3803 判据）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { computeSubEmpty } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

const ENG = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
const MAPVIEW = fs.readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf8');

describe('B4027 3D 浮层咨询标注', () => {
  it('锁1（接线·纯静态）：buildAdvisoryMarks 由 buildLandmarks 调用，且三类标记各有 userData.type', () => {
    // node 环境无 DOM/WebGL，无法真起 3D 引擎 —— **渲染真机由冒烟里的 3D 自证面覆盖**：
    // `probe_yin3d_layer_stats.mjs` 会读 `counters.advisoryMarks{Input,Drawn}` 与 `subEmpty`，
    // 有输入却零产出 ⇒ `advisory.marks` ⇒ 冒烟 exit 1（B3803/B3811 判据）。
    const iCall = ENG.indexOf('this.buildAdvisoryMarks()');
    const iDef = ENG.indexOf('private buildAdvisoryMarks(');
    const iLandmarks = ENG.indexOf('private buildLandmarks(');
    expect(iDef).toBeGreaterThan(0);
    expect(iCall).toBeGreaterThan(iLandmarks > iDef ? iLandmarks : 0);
    for (const t of ['advisory_water_confluence', 'advisory_two_waters_ridge', 'advisory_flatland_mound']) {
      expect(ENG).toContain(t);
    }
    expect(ENG).toContain('this.layerCounters.advisoryMarksInput');
    expect(ENG).toContain('this.layerCounters.advisoryMarksDrawn');
    // 计数口径（B4027 实测后修正）：input 只算"打算画的"（已截断），截断/跳过各自单列 ⇒ 三者可配平
    expect(ENG).toContain('this.layerCounters.advisoryMarksTruncated');
    expect(ENG).toContain('this.layerCounters.advisoryMarksSkipped');
  });

  it('锁2（自证面）：输入 > 0 而产出 = 0 ⇒ subEmpty 报 `advisory.marks`', () => {
    expect(computeSubEmpty({ advisoryMarksInput: 3, advisoryMarksDrawn: 0 })).toContain('advisory.marks');
    expect(computeSubEmpty({ advisoryMarksInput: 3, advisoryMarksDrawn: 3 })).not.toContain('advisory.marks');
    // 没输入时不报（默认空对象场景）
    expect(computeSubEmpty({})).not.toContain('advisory.marks');
  });

  it('锁3（引擎只摆点不判断）：three 几何/材质来自 config 坐标，不含判据计算', () => {
    const seg = ENG.slice(ENG.indexOf('private buildAdvisoryMarks('), ENG.indexOf('private buildLandmarks('));
    expect(seg).toContain('advisory_water_confluence');
    expect(seg).toContain('advisory_two_waters_ridge');
    expect(seg).toContain('advisory_flatland_mound');
    // 不许在 3D 里重算判据（出现 score 只作为透传字段）
    expect(seg).not.toMatch(/detectWaterConfluenceXue|detectTwoWatersEmbrace|detectFlatlandMound/);
  });

  it('锁4（接线）：场景组件与面板都透传 advisoryMarks', () => {
    expect(SCENE).toContain('advisoryMarks?: {');
    expect(SCENE).toContain('advisoryMarks,');
    expect(MAPVIEW).toContain('advisoryMarks={{');
    expect(MAPVIEW).toContain('waterConfluenceXue?.points');
    expect(MAPVIEW).toContain('twoWatersEmbrace?.items');
    expect(MAPVIEW).toContain('flatlandMound?.points');
  });
});
