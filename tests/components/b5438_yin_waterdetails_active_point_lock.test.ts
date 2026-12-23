/**
 * B5438 —— 来去水按当前候选穴：details.waterDetails 是 bestPoints[0] 投影
 *
 * 面板整体水文卡读 top-level，切候选后仍主穴的 entry/exit；
 * 每个候选的 waterDetails 在 bestPoints[i] 上。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5438 来去水按当前穴', () => {
  it('① 派生层先读 bestPoints[activeXueIndex].waterDetails', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('(bestPoints[activeXueIndex] || bestPoints[0]) as { waterDetails?: WaterDetailsLite }');
    expect(src).toContain(': (mainResult?.details?.waterDetails as WaterDetailsLite');
  });
});
