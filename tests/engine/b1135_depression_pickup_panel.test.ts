/**
 * B1135 永久测试：洼地水面拾取 + 积满时间面板呈现（源码级锁）
 *
 * B1132 积满时间已写入水面 mesh userData，但 raycastAt 未拾取 depressions 组
 * ⇒ 字段不可达（UI 不可见）。本批：①引擎 raycastAt 加 depression 分支；
 * ②面板呈现 basinId/面积/深度/积满时间（含 Infinity「不积满」口径与诚实标注）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const UI = () => readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

describe('B1135 洼地拾取与积满时间呈现', () => {
  it('① 引擎 raycastAt 拾取 depressions 组（depression_water → type=depression）', () => {
    const src = ENG();
    expect(src).toContain("const depGroup = this.layers.get('depressions')");
    // B3796：合批后按 faceIndex 二分回填（旧形状 depression_water 分支保留兼容）
    expect(src).toContain("if (ud?.type === 'depression_water_batch')");
    expect(src).toContain("if (ud?.type === 'depression_water')");
    // 批量分支回填的是段表里的 data（与合批前同一份字段）；旧分支仍回填 userData
    expect(src).toContain("return { type: 'depression', data: found.data };");
    expect(src).toContain("return { type: 'depression', data: ud };");
  });

  it('② UI 面板呈现积满时间（含不积满兜底与诚实标注）', () => {
    const src = UI();
    expect(src).toContain("selectedInfo.type === 'depression' ? '洼地积水详情'");
    expect(src).toContain('selectedInfo.data.fillTimeMin !== undefined');
    expect(src).toContain("fillTimeMin === Infinity ? '不积满'");
    expect(src).toContain('selectedInfo.data.fillBasis');
  });
});
