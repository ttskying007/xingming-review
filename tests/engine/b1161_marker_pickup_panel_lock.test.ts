/**
 * B1161 永久测试：风止/风口/聚水/脉旁之水——标记拾取与面板同步（前端同步性）
 *
 * B1159/B1160 新增四类标记（sprite userData 带 basis），若 raycast 不拾取、面板不展示
 * ⇒ 口径与判读信息不可达（同 B1135 洼地/ B1147 水滴教训）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const SCENE = () => readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

describe('B1161 新标记拾取与面板同步', () => {
  it('① 引擎 raycast 拾取四类新标记（含类型透传）', () => {
    const src = ENG();
    expect(src).toContain("if (ud?.type === 'wind_stop_marker') return { type: 'windStop', data: ud };");
    expect(src).toContain("if (ud?.type === 'wind_gap_marker') return { type: 'windGap', data: ud };");
    expect(src).toContain("if (ud?.type === 'vein_water_pool_marker') return { type: 'waterPool', data: ud };");
    expect(src).toMatch(/'vein_water_companion' \|\| ud\?\.type === 'vein_water_droplet'/);
  });

  it('② Scene 面板：四类详情块在位（判读提示 + basis 透传）', () => {
    const src = SCENE();
    expect(src).toContain("selectedInfo.type === 'windStop' ? '风止·聚气详情'");
    expect(src).toContain("selectedInfo.type === 'windGap' ? '风口详情'");
    expect(src).toContain("selectedInfo.type === 'waterPool' ? '聚水详情'");
    expect(src).toContain("selectedInfo.type === 'veinWater' ? '脉旁之水详情'");
    // 判读语义（形法互参提示）
    expect(src).toContain('聚气候选');
    expect(src).toContain('凹风扫穴之忌');
    expect(src).toContain('宜与水口关拦、明堂余气互参');
    // basis 诚实透传（四块均渲染 data.basis）
    expect((src.match(/selectedInfo\.data\.basis &&/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });
});
