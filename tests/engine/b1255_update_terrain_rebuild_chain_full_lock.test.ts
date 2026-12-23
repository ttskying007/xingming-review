/**
 * B1255 永久锁：updateTerrain 增量重建链**全量覆盖**审计（夸张滑杆/DEM 刷新后 Y 烘焙图层零悬空）。
 *
 * 背景：用户反馈「夸张变化时粒子悬空/不同步」。审计结论（B1255 探针）：
 * updateTerrain 重建链在 B1229（qiArrows）+ B1246（buildRidgeValley）补齐后已覆盖
 * 全部 Y 烘焙 builder——辅助 builder（buildRibbonMesh/buildOsmWaterFlow/
 * buildRainCurtain/buildVeinWaterCompanions/buildDragonFeatureMarks/
 * buildDragonDeepMarks）均由重建链内 builder 内部调用，非遗漏。
 * 唯一例外 buildSkyDome（天空穹顶，与地形 Y 无关，仅初始化一次）。
 * 本测试将上述结论固化为结构锁，防止未来新增 builder 漏接重建链。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');

/** updateTerrain 函数体（从签名到 terrainKey 前一行） */
const body = SRC.slice(SRC.indexOf('  updateTerrain(dem: DEMGrid'), SRC.indexOf('  /** P2-C3：地形标识'));

/** 顶层 Y 烘焙 builder：必须在 updateTerrain 内被直接调用 */
const DIRECT = [
  'buildTerrain', 'buildDragonVeins', 'buildXuePoints', 'buildFourSymbols', 'buildWater',
  'buildOSMWater', 'buildRoads', 'buildRidgeValley', 'buildEnvFeatures', 'buildHydrologyFlow',
  'buildDepressions', 'buildWindField', 'buildCompass', 'buildCompassClassic', 'buildQiParticles',
  'buildLandmarks', 'buildQiField', 'buildXueHeatmapOverlay', 'buildRunoffHeatmapOverlay',
  'buildQiArrowField',
];

/** 辅助 builder：由重建链内 builder 内部调用（调用点位置锁；宿主由 B1255 探针实测） */
const HELPER_CALLSITE: Array<[string, string]> = [
  ['buildOsmWaterFlow', 'buildOSMWater'],             // OSM 水系流动飞线（Y 烘焙）
  ['buildRainCurtain', 'buildHydrologyFlow'],         // 雨幕（随水文重建）
  ['buildVeinWaterCompanions', 'buildHydrologyFlow'], // 水伴脉线
  ['buildDragonFeatureMarks', 'buildLandmarks'],      // 龙脉寻龙要素标注（宿主实测=buildLandmarks）
  ['buildDragonDeepMarks', 'buildDragonFeatureMarks'], // 深层标注（经 buildDragonFeatureMarks 传递重建）
];

describe('B1255 updateTerrain 重建链全量覆盖锁', () => {
  it('① 全部顶层 Y 烘焙 builder 在 updateTerrain 内直接重建', () => {
    for (const b of DIRECT) {
      expect(body, `updateTerrain 必须调用 this.${b}()（缺则夸张变化后悬空）`).toContain(`this.${b}()`);
    }
  });

  it('② 辅助 builder 的调用点位于重建链 builder 内部', () => {
    for (const [helper, host] of HELPER_CALLSITE) {
      const hostBody = SRC.slice(SRC.indexOf(`private ${host}`));
      const nextPrivate = hostBody.indexOf('  private ', 10);
      const scope = nextPrivate > 0 ? hostBody.slice(0, nextPrivate) : hostBody;
      expect(scope, `${host} 内部应调用 ${helper}`).toContain(`this.${helper}(`);
    }
  });

  it('③ b1229/b1246 既有锚不回归（qiArrows 增量重建注释 + ridgeValley 重建）', () => {
    expect(body).toContain("this.buildQiArrowField(); // B1229");
    expect(body).toContain('this.buildRidgeValley(); // B1246');
    expect(body).toContain("'qiArrows'];");
  });

  it('④ skyDome 仅初始化一次（与地形 Y 无关的合法例外）', () => {
    expect(body).not.toContain('this.buildSkyDome()');
  });
});
