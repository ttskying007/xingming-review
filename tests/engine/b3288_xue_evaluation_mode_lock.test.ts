/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3288 锁：评估模式（既有穴/坟评估，用户需求④核心）
 *
 * 需求原文：「使用与寻龙点穴**完全相同**的龙脉计算方法和数据元素。判断该穴位/坟墓是否合理、
 *   龙脉是否有力、是否存在冲煞或气场问题，并给出明确结论与优化建议。」
 * 实现锚：新模块 `xue_evaluation.evaluateExistingXue` —— 直接复用 `evaluateXuePoint`
 *   （同一五维评分/四象/外煞/罗盘/穴形链），输入同一 DEM/龙脉/水系/坡度/汇流/OSM/卫星上下文；
 *   输出结论分级（合用/基本合用/欠佳/不合用，含硬否决降档）、龙脉关系（最近脉距+脉级+贴脉判定）、
 *   问题清单（结构化冲煞+评审判据）、优化建议（朝向优选 8 向扫描 + 煞型处置 + 气脉不接另择）。
 * 红线：不做第二套算法；评估为同判据相对结论（不替代实地勘验）；朝向优选也在同一链路上扫描。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateExistingXue } from '../../src/engine/fengshui/yin/xue_evaluation.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/types.ts';

const kLng = 111320 * Math.cos(40 * Math.PI / 180);

function makeDem(): DEMGrid {
  const W = 120, H = 120, RES = 10;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) data[r * W + c] = 100 + Math.abs(c - W / 2) * 1.2;
  }
  return { width: W, height: H, data, bbox, resolution: RES };
}

function makeVein(dem: DEMGrid): DragonVein {
  const path: [number, number][] = [];
  const [w, s, e, n] = dem.bbox as [number, number, number, number];
  const lng = (w + e) / 2;
  for (let i = 0; i <= 40; i++) path.push([s + ((n - s) * i) / 40, lng]);
  return {
    id: 'v1', name: '合成主脉', level: 'main', strength: 80,
    path, pathFull: path, lengthMeters: 1200, sinuosity: 1.1,
  } as unknown as DragonVein;
}

describe('B3288 评估模式（既有穴/坟）', () => {
  it('锁1：同链评估——输出结论分级/五维/龙脉关系（贴脉判定随分辨率自适应）', () => {
    const dem = makeDem();
    const vein = makeVein(dem);
    const e = evaluateExistingXue({ dem, coord: [40.0, 116.0], facing: 180, veins: [vein] });
    expect(['good', 'fair', 'poor', 'bad']).toContain(e.level);
    expect(e.levelLabel.length).toBeGreaterThan(0);
    expect(e.totalScore).toBeGreaterThanOrEqual(0);
    expect(e.totalScore).toBeLessThanOrEqual(100);
    for (const k of ['dragon', 'sand', 'water', 'xue', 'facing'] as const) {
      expect(typeof e.dimensions[k]).toBe('number');
    }
    // 坐标恰在脉上 → 贴脉
    expect(e.dragonRelation.onVein).toBe(true);
    expect(e.dragonRelation.nearestVeinM).not.toBeNull();
    expect(e.dragonRelation.note).toContain('龙脉');
  });

  it('锁2：远离龙脉 → 贴脉判定为假 + 气脉弱提示进入建议（评分偏低时）', () => {
    const dem = makeDem();
    const vein = makeVein(dem);
    const e = evaluateExistingXue({ dem, coord: [40.03, 116.0], facing: 180, veins: [vein], facingScanStep: 0 });
    expect(e.dragonRelation.onVein).toBe(false);
    expect(e.dragonRelation.nearestVeinM!).toBeGreaterThan(60);
    if (e.totalScore < 60) {
      expect(e.suggestions.join('|')).toContain('气脉偏弱');
    }
  });

  it('锁3：无龙脉数据 → 明示无法判定（不臆造结论）', () => {
    const e = evaluateExistingXue({ dem: makeDem(), coord: [40.0, 116.0], veins: [], facingScanStep: 0 });
    expect(e.dragonRelation.nearestVeinM).toBeNull();
    expect(e.dragonRelation.note).toContain('未取到龙脉数据');
  });

  it('锁4：朝向优选在同一链路扫描——8 向扫描产出 bestFacing 或明确无增益', () => {
    const dem = makeDem();
    const vein = makeVein(dem);
    const e = evaluateExistingXue({ dem, coord: [40.0, 116.0], facing: 0, veins: [vein] });
    if (e.bestFacing) {
      expect(e.bestFacing.facing).not.toBe(0);
      expect(e.bestFacing.delta).toBeGreaterThan(0);
      expect(e.suggestions.some(s => s.includes('朝向优选'))).toBe(true);
    } else {
      // 无增益时不应有朝向建议
      expect(e.suggestions.some(s => s.includes('朝向优选'))).toBe(false);
    }
  });

  it('锁5：问题清单结构化（冲煞含 severity/距离；评审判据以 pitfall 归一）', () => {
    const e = evaluateExistingXue({ dem: makeDem(), coord: [40.0, 116.0], facing: 180, veins: [makeVein(makeDem())], facingScanStep: 0 });
    for (const it of e.issues) {
      expect(['sha', 'pitfall']).toContain(it.kind);
      expect(typeof it.description).toBe('string');
      if (it.kind === 'sha') expect(['high', 'medium', 'low']).toContain(it.severity);
    }
  });

  it('锁6：引擎接线锚——input.evaluatePoint → details.existingXueEvaluation（同一 DEM/龙脉/水系/OSM）', () => {
    const ty = readFileSync(join(__dirname, '../../src/engine/fengshui/types.ts'), 'utf-8');
    expect(ty).toContain('evaluatePoint?: {');
    const idx = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(idx).toContain('B3288：评估模式（既有穴/坟评估——与寻龙点穴同一计算链）');
    expect(idx).toContain('existingXueEvaluation: input.evaluatePoint');
    expect(idx).toContain('veins: dragonVeins');
    expect(idx).toContain('waters: waterFeatures');
    expect(idx).toContain('buildings: osmBuildings');
  });

  it('锁7：前端锚——评估模式开关/朝向输入/结论卡/缓存键含评估点', () => {
    const tb = readFileSync(join(__dirname, '../../src/components/panels/yin/YinToolbar.tsx'), 'utf-8');
    expect(tb).toContain('评估模式');
    expect(tb).toContain('评估既有穴位/坟墓是否合理');
    expect(tb).toContain('onEvaluateFacingChange');
    const panel = readFileSync(join(__dirname, '../../src/components/panels/FengshuiYinPanel.tsx'), 'utf-8');
    expect(panel).toContain('evaluatePoint: evaluateMode && selectedPoint ?');
    const hook = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinAnalysis.ts'), 'utf-8');
    expect(hook).toContain('evaluatePoint: evaluatePoint ?? null, // B3288');
    expect(hook).toContain(':ev${params.evaluatePoint.coord[0].toFixed(5)}');
    const results = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(results).toContain('穴位评估结论');
    expect(results).toContain('优化建议');
    expect(results).toContain('levelLabel');
  });
});
