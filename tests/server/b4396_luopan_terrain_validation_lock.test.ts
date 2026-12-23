/**
 * B4396 —— `/api/fengshui/luopan` 与 `/api/fengshui/terrain` 的坏入参**全部 200**
 *
 * 与 B4394/B4395 同一方法（先 200 基线，再单字段变异）：
 * ```
 * luopan 基线 200/58ms ｜ degree '180'/'abc'/{} → 400（原有类型检查）
 *                       ｜ degree -90 → **200** ｜ degree 999 → **200**
 * terrain 基线 200/8.8s ｜ bbox 字符串项 → 200 ｜ bbox 反序 → 200
 *                       ｜ resolution '90' / 0 / -5 / 99999 → 全部 **200**
 * ```
 * 后果不是崩溃而是**静默给结论**：罗盘 −90° 会照出整套 33 层盘面；
 * `resolution:0` 让 `degPerCell=0` ⇒ 网格被 clamp 到 200，「分辨率」设置完全没生效。
 *
 * 判据：纯函数逐条 + 接线断言 + **反证**（合法基线不许被拦）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateLuopanDegree, validateTerrainParams, validateQiFlowInput } from '../../server/fengshui_input_validation.ts';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B4396 罗盘/地形入参校验', () => {
  it('① degree：类型错与越界都拒，0–360 边界收', () => {
    expect(validateLuopanDegree({ degree: '180' })).toContain('必须是数值');
    expect(validateLuopanDegree({ degree: -90 })).toContain('超出范围');
    expect(validateLuopanDegree({ degree: 999 })).toContain('超出范围');
    expect(validateLuopanDegree({ degree: 0 })).toBeNull();
    expect(validateLuopanDegree({ degree: 360 })).toBeNull();
    expect(validateLuopanDegree({})).toContain('缺少罗盘度数');
  });

  it('② bbox：项数/类型/顺序/范围都要拦', () => {
    expect(validateTerrainParams({ bbox: [1, 2, 3] })).toContain('缺少 bbox');
    expect(validateTerrainParams({ bbox: ['110.1', '34.1', '110.2', '34.2'] })).toContain('非数值');
    expect(validateTerrainParams({ bbox: [110.2, 34.2, 110.1, 34.1] })).toContain('经度顺序');
    expect(validateTerrainParams({ bbox: [110.1, 34.2, 110.2, 34.1] })).toContain('纬度顺序');
    expect(validateTerrainParams({ bbox: [-190, 34.1, 110.2, 34.3] })).toContain('超出经纬度范围');
  });

  it('③ resolution：字符串/0/负数/过大都拒，1–1000 收', () => {
    const bb = { bbox: [110.1, 34.1, 110.2, 34.2] };
    expect(validateTerrainParams({ ...bb, resolution: '90' })).toContain('必须是数值');
    expect(validateTerrainParams({ ...bb, resolution: 0 })).toContain('超出范围');
    expect(validateTerrainParams({ ...bb, resolution: -5 })).toContain('超出范围');
    expect(validateTerrainParams({ ...bb, resolution: 99999 })).toContain('超出范围');
    expect(validateTerrainParams({ ...bb, resolution: 1 })).toBeNull();
    expect(validateTerrainParams({ ...bb, resolution: 90 })).toBeNull();
    expect(validateTerrainParams({ ...bb, resolution: 1000 })).toBeNull();
  });

  it('④ 反证：合法基线（含默认不传 resolution）不许被拦', () => {
    expect(validateTerrainParams({ bbox: [110.1, 34.1, 110.2, 34.2] })).toBeNull();
    expect(validateLuopanDegree({ degree: 182.5 })).toBeNull();
  });

  it('⑤ 接线：两条路由都改走校验函数（不再用"typeof === number"这种半判）', () => {
    const i = SRC.indexOf("app.post('/api/fengshui/luopan'");
    const seg = SRC.slice(i, i + 700);
    expect(seg).toContain('validateLuopanDegree');
    expect(seg).not.toContain("if (typeof degree !== 'number') {");
    const j = SRC.indexOf("app.post('/api/fengshui/terrain'");
    const seg2 = SRC.slice(j, j + 900);
    expect(seg2).toContain('validateTerrainParams');
  });
});

describe('B4396b qi-flow 入参（实测 3 个真 500）', () => {
  const fp = { dimensions: { width: 800, height: 600 }, walls: [], doors: [], windows: [], furniture: [], rooms: [] };

  it('⑥ 尺寸：字符串/0/负数/过大都拒', () => {
    expect(validateQiFlowInput({ floorPlan: { ...fp, dimensions: { width: '800', height: 600 } } })).toContain('必须是数值');
    expect(validateQiFlowInput({ floorPlan: { ...fp, dimensions: { width: 0, height: 600 } } })).toContain('超出范围');
    expect(validateQiFlowInput({ floorPlan: { ...fp, dimensions: { width: -800, height: 600 } } })).toContain('超出范围');
    expect(validateQiFlowInput({ floorPlan: { ...fp, dimensions: { width: 1e6, height: 600 } } })).toContain('超出范围');
  });

  it('⑦ 集合字段：walls/doors/windows/furniture/rooms 非数组拒；doors 元素字段必须数值（原来 500）', () => {
    expect(validateQiFlowInput({ floorPlan: { ...fp, walls: 'x' } })).toContain('walls 必须是数组');
    expect(validateQiFlowInput({ floorPlan: { ...fp, doors: [{ x: 'a', y: 0, width: 90 }] } })).toContain('doors[0].x');
    expect(validateQiFlowInput({ floorPlan: { ...fp, doors: ['x'] } })).toContain('doors[0] 必须是对象');
    expect(validateQiFlowInput({ floorPlan: fp, stairsPositions: 5 })).toContain('stairsPositions 必须是数组');
    expect(validateQiFlowInput({ floorPlan: fp, waterFeatures: 'x' })).toContain('waterFeatures 必须是数组');
    expect(validateQiFlowInput({ floorPlan: fp, config: 'x' })).toContain('config 必须是对象');
  });

  it('⑧ 坐向：非法山名拒（原来 facing:"abc" 静默 200），缺省放行', () => {
    expect(validateQiFlowInput({ floorPlan: fp, facing: 'abc' })).toContain('facing');
    expect(validateQiFlowInput({ floorPlan: fp, facing: '午', sitting: '子' })).toBeNull();
    expect(validateQiFlowInput({ floorPlan: fp })).toBeNull();
  });

  it('⑨ 反证：合法基线不许被拦', () => {
    expect(validateQiFlowInput({
      floorPlan: fp, sitting: '子', facing: '午',
      waterFeatures: [], stairsPositions: [], config: { speed: 1 },
    })).toBeNull();
  });
});
