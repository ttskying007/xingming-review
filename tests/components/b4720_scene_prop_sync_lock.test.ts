/**
 * B4720 —— 场景 prop ↔ 引擎**四个面**对齐：props 类型 / 解构 / 构造器 / `updateTerrain` updates。
 *
 * 由来：B4719 发现 `kaizhangPoints` 只在构造器传（报告晚到不刷新），同族的还有
 * `osmBuildings / fengshuiAnnotations / waterGateEstimate / waterGateCrossNote / wrappingRidges /
 * ridgeValleyLines / depressions` —— 本轮全部补进 updates；并用**派生差分**做闸门。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';

function blocks() {
  const s = fs.readFileSync(SCENE, 'utf8');
  const ci = s.indexOf('new YinTerrain3DEngine({');
  const ce = s.indexOf('});', ci);
  const ui = s.indexOf('engineRef.current.updateTerrain(dem, {');
  const ue = s.indexOf('});', ui);
  expect(ci).toBeGreaterThan(0);
  expect(ui).toBeGreaterThan(0);
  const keys = (t: string) => [...new Set([...t.matchAll(/^\s{6,8}(\w+)[:,]/gm)].map((m) => m[1]))];
  return { ctor: keys(s.slice(ci, ce)), upd: keys(s.slice(ui, ue)) };
}

describe('B4720 场景↔引擎 prop 对齐', () => {
  it('① 构造器里"数据类"key 必须也在 updateTerrain updates（允许构造期专用白名单）', () => {
    const CONSTRUCTOR_ONLY = new Set([
      'containerId', 'dem', 'flowSpeedScale', 'layerSpeeds',
      // 纯 UI/外观（改动时由其它路径或重建处理）
      'compassLayers', 'compassOpacity', 'compassSizeScale', 'compassTheme',
      'dragonLineScale', 'satelliteOverlay', 'satelliteOffsetMeters', 'enhancedLighting',
      // B5631：纯显示开关（由「标签去重」专项 effect 调 setLabelDedupe，不走 updateTerrain）
      'labelDedupe',
      // DEM 派生（由 hydrologyFlow/windField 的独立 effect 处理）
      'hydrologyFlow', 'windField',
    ]);
    const { ctor, upd } = blocks();
    expect(ctor.length).toBeGreaterThan(30);
    const missing = ctor.filter((k) => !CONSTRUCTOR_ONLY.has(k) && !upd.includes(k));
    expect(missing).toEqual([]);
  });

  it('② 本轮补齐的 8 个键都在 updates 里（含 osmBuildings / depressions / ridgeValleyLines）', () => {
    const { upd } = blocks();
    for (const k of ['kaizhangPoints', 'osmBuildings', 'fengshuiAnnotations', 'waterGateEstimate',
      'waterGateCrossNote', 'wrappingRidges', 'ridgeValleyLines', 'depressions']) {
      expect(upd).toContain(k);
    }
  });

  it('③ 反证：从 updates 删掉 osmBuildings ⇒ ① 红（闸门真的在比对）', () => {
    const { ctor, upd } = blocks();
    const CONSTRUCTOR_ONLY = new Set(['containerId', 'dem', 'flowSpeedScale', 'layerSpeeds',
      'compassLayers', 'compassOpacity', 'compassSizeScale', 'compassTheme', 'dragonLineScale',
      'satelliteOverlay', 'satelliteOffsetMeters', 'enhancedLighting', 'hydrologyFlow', 'windField', 'labelDedupe']);
    const broken = upd.filter((k) => k !== 'osmBuildings');
    const missing = ctor.filter((k) => !CONSTRUCTOR_ONLY.has(k) && !broken.includes(k));
    expect(missing).toContain('osmBuildings');
  });
});
