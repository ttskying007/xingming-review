import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateExistingXue } from '../../src/engine/fengshui/yin/xue_evaluation.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { DragonVein } from '../../src/engine/fengshui/types.ts';

/**
 * B3308 — 评估模式「朝向优选」两级细扫锁
 *
 * 缺口（实机 2026-10-20 秦始皇陵）：旧实装只做粗扫网格（缺省 45°=8 向），
 * 推荐朝向被网格量化——理想朝向 100°，旧建议只给 135°（+11）；本轮两级精修
 * （±45° 内 15°、再 ±10° 内 5°）后给 130°（+15），并在文案中标注理想朝向。
 *
 * 红线：同一判据、同一链路（runAt = evaluateXuePoint），仅提高扫描密度，不引入新评分口径。
 */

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

/** 斜向主脉：使「与来龙相合」的朝向落在 45° 网格之间 */
function makeVein(bearingDeg: number): DragonVein {
  const D = 2000;
  const dLat = (D * Math.cos((bearingDeg * Math.PI) / 180)) / 110540;
  const dLng = (D * Math.sin((bearingDeg * Math.PI) / 180)) / kLng;
  const path: [number, number][] = [[40.0, 116.0], [40.0 + dLat, 116.0 + dLng]];
  return {
    id: 'v1', name: '斜脉', level: 'main', strength: 80,
    path, pathFull: path, lengthMeters: D, sinuosity: 1,
  } as unknown as DragonVein;
}

describe('B3308 朝向优选细扫', () => {
  it('锁1：细扫突破 45° 网格——推荐朝向非 45 倍数且贴近理想朝向', () => {
    const dem = makeDem();
    const vein = makeVein(105); // 来龙 105° → 理想朝向 285°
    const e = evaluateExistingXue({ dem, coord: [40.0, 116.0], facing: 180, veins: [vein] });
    expect(e.bestFacing).toBeDefined();
    // 旧粗扫只能给 270/315；细扫给出网格间的更优解
    expect(e.bestFacing!.facing % 45).not.toBe(0);
    expect(Math.abs(e.bestFacing!.facing - 285)).toBeLessThanOrEqual(25);
    // 理想朝向透出（向不合龙判据 direction）
    expect(e.idealFacingDeg).toBeDefined();
    expect(Math.abs(e.idealFacingDeg! - 285)).toBeLessThanOrEqual(5);
    // 建议文案同时给出可调朝向与理想朝向
    const sug = e.suggestions.find((s) => s.includes('朝向优选'));
    expect(sug).toBeDefined();
    expect(sug).toContain('理想朝向约');
  });

  it('锁2：facingScanStep=0 关闭扫描（既有契约不变）', () => {
    const dem = makeDem();
    const vein = makeVein(105);
    const e = evaluateExistingXue({ dem, coord: [40.0, 116.0], facing: 180, veins: [vein], facingScanStep: 0 });
    expect(e.bestFacing).toBeUndefined();
  });

  it('锁3：细扫增益不低于粗扫（同盘对比）', () => {
    const dem = makeDem();
    const vein = makeVein(105);
    const fine = evaluateExistingXue({ dem, coord: [40.0, 116.0], facing: 180, veins: [vein] });
    // 用 45° 粗扫（旧行为）做对照：只扫描 45 倍数
    const coarseBest = (() => {
      let best = fine.totalScore;
      for (let f = 0; f < 360; f += 45) {
        if (f === 180) continue;
        const pv = evaluateExistingXue({ dem, coord: [40.0, 116.0], facing: f, veins: [vein], facingScanStep: 0 });
        if (pv.totalScore > best) best = pv.totalScore;
      }
      return best;
    })();
    expect(fine.bestFacing!.score).toBeGreaterThanOrEqual(coarseBest);
  });

  it('锁4：纯同链——源码锚（runAt 复用 evaluateXuePoint / 两级精修 / 无新评分口径）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/xue_evaluation.ts'), 'utf-8');
    expect(src).toContain('scanAround(bestF, step, fine1)');
    expect(src).toContain('scanAround(bestF, fine2 * 2, fine2)');
    expect(src).toContain("evaluateXuePoint(dem, coord, veins, waters, facing");
    expect(src).toContain('idealFacingDeg');
    expect(src).not.toContain('score +=');
    // 前端显示出口（B1747 显示遗漏防回归）
    const panel = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(panel).toContain('existingXueEvaluation.idealFacingDeg');
  });
});
