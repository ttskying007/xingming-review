/**
 * B4322 —— **去水（水口）不能用全局最远的水**：水系半径放大后，水口被判成了 9.9km 外的河
 *
 * 现场（2026-11-11）：B4320 把水系半径 3km → 10.49km 后，同一 20km 请求的**最优穴位移动了 13.5km**
 * （`34.4009,109.3590` → `34.4090,109.2108`），五维全变（dragon 90→100 / sand 31→23 / water 100→91 /
 * xue 72.5→77 / facing 83→56.3）。根因：`determineWaterExit()` 取「`flowType==='去水'` 中**距离最远**者」，
 * 水系扩到 10km 后"最远"成了 9.9km 外的河 —— 水口是"穴前水流去处"，属近场概念。
 *
 * 处置：候选限定 `WATER_EXIT_MAX_M`（默认 3000m）；近场无候选 ⇒ 诚实返回"无去水"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { determineWaterExit, WATER_EXIT_MAX_M } from '../../../src/engine/fengshui/yin/water_method.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yin/water_method.ts', 'utf8');
const fakeDem = { width: 2, height: 2, resolution: 90, bbox: [0, 0, 0.002, 0.002],
  data: new Float32Array([100, 100, 100, 100]) } as unknown as Parameters<typeof determineWaterExit>[0];

const feat = (distance: number, flowType: string) => ({
  direction: '子', distance, flowType, path: [[0.0005, 0.0005], [0.001, 0.001]],
}) as unknown as Parameters<typeof determineWaterExit>[2][number];

describe('B4322 水口近场约束', () => {
  it('① 常量默认 3000，可 env 覆盖（下限 500）', () => {
    expect(WATER_EXIT_MAX_M).toBeGreaterThanOrEqual(500);
    expect(WATER_EXIT_MAX_M).toBeLessThanOrEqual(5000);
    expect(SRC).toContain('process.env.WATER_EXIT_MAX_M ?? 3000');
  });

  it('② 行为：近场里有去水就选近场的"最远"，不选 9.9km 外的河', () => {
    const w = determineWaterExit(fakeDem, [0.001, 0.001], [
      feat(1200, '去水'), feat(2600, '去水'), feat(9900, '去水'),
    ]);
    expect(w.distance).toBe(2600);
  });

  it('③ 反证：若把近场过滤去掉，同一输入会返回 9,900（这就是修复前的行为）', () => {
    const all = [feat(1200, '去水'), feat(2600, '去水'), feat(9900, '去水')];
    const naive = all.reduce((a, b) => (a.distance > b.distance ? a : b));
    expect(naive.distance).toBe(9900);
  });

  it('④ 近场完全没有水 ⇒ 诚实返回"无去水"（不拿远水硬凑）', () => {
    const w = determineWaterExit(fakeDem, [0.001, 0.001], [feat(9900, '去水')]);
    expect(w.flowType).toBe('无去水');
    expect(w.distance).toBe(9999);
  });

  it('⑤ 回退链（下游/最终回退）也必须限定近场', () => {
    const fn = SRC.slice(SRC.indexOf('export function determineWaterExit('), SRC.indexOf('/**', SRC.indexOf('export function determineWaterExit(') + 10));
    expect(fn).toContain('const nearField = waterFeatures.filter');
    expect(fn).not.toContain('waterFeatures.reduce((a, b) => a.distance > b.distance ? a : b)');
  });
});
