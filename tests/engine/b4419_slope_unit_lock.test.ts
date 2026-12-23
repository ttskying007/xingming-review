/**
 * B4419 —— `穴场坡度` 被**二次换算**：7° 显示成 82°
 *
 * `computeSlope()` 返回的是**度**（`atan(gradient)*180/π`），而 `scoreXueWithBreakdown()`
 * 又做了一次 `Math.atan(slopeAtPoint)*180/π` ⇒ `atan(7 rad)=1.4289 rad ⇒ 81.9°`。
 *
 * 现场（清东陵裕陵 / 明孝陵 的穴评估明细）：
 * ```
 * 穴场坡度: 82.2° (+31)   ← 分数给的是"最佳档"，理由却写"坡度过陡，气不聚"
 * 穴场坡度: 74.5° (+26)
 * ```
 * 实际坡度约 **7.1° / 4.5°**。用户看到 82° 会以为这块地在悬崖上 —— 识别准确性被一个单位换算毁掉。
 *
 * 判据：
 *  ① 源码：`slopeDeg` 直接取 `slopeAtPoint`，**不再** `Math.atan(...)*180/Math.PI`；
 *  ② 行为：给定 7° 的 slope 数组，评估结果里 `穴场坡度` 的 measurement 必须是 **7.0° 附近**（不是 82°）；
 *  ③ 反证：19° 必须显示 19°，且理由分支按真实度数走（>12° ⇒ 陡）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { evaluateExistingXue } from '../../src/engine/fengshui/yin/xue_evaluation.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const N = 80, RES = 30, LAT = 30, LNG = 120;
const cos = Math.cos((LAT * Math.PI) / 180);
const bbox: [number, number, number, number] = [
  LNG - (N / 2) * RES / (111320 * cos), LAT - (N / 2) * RES / 110540,
  LNG + (N / 2) * RES / (111320 * cos), LAT + (N / 2) * RES / 110540,
];
/** 生成"给定坡度（度）"的平直坡面 DEM（slope 数组也按度填同一个值） */
const withSlope = (deg: number) => {
  const data = new Float32Array(N * N);
  const rise = Math.tan((deg * Math.PI) / 180) * RES;
  for (let r = 0; r < N; r += 1) for (let c = 0; c < N; c += 1) data[r * N + c] = 100 + (N - r) * rise;
  const dem: DEMGrid = { width: N, height: N, data, bbox, resolution: RES };
  const slope = new Float32Array(N * N).fill(deg);
  const flow = new Float32Array(N * N).fill(1);
  return { dem, slope, flow };
};

const slopeFactor = (ev: ReturnType<typeof evaluateExistingXue>) =>
  (ev.breakdowns?.xue?.factors ?? []).find((f) => f.name === '穴场坡度') as { measurement: string; reasoning?: string } | undefined;

describe('B4419 穴场坡度单位', () => {
  it('① 源码不再二次换算', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    expect(src).toContain('const slopeDeg = slopeAtPoint;');
    expect(src).not.toContain('const slopeDeg = (Math.atan(slopeAtPoint) * 180 / Math.PI);');
  });

  it('② 7° ⇒ 显示 7.0°（不是 82°）', () => {
    const { dem, slope, flow } = withSlope(7);
    const ev = evaluateExistingXue({ dem, coord: [LAT, LNG], facing: 180, slope, flowAcc: flow } as never);
    const f = slopeFactor(ev);
    expect(f).toBeTruthy();
    expect(f!.measurement).toMatch(/^7\.0°/);
  });

  it('③ 反证：19° ⇒ 显示 19.0° 且理由走"过陡"分支', () => {
    const { dem, slope, flow } = withSlope(19);
    const ev = evaluateExistingXue({ dem, coord: [LAT, LNG], facing: 180, slope, flowAcc: flow } as never);
    const f = slopeFactor(ev);
    expect(f).toBeTruthy();
    expect(f!.measurement).toMatch(/^19\.0°/);
    expect(String(f!.reasoning)).toContain('坡度过陡');
  });
});
