/**
 * B5453 —— 当前候选缺 waterDetails 时回落主穴（B5450–B5452 同族最后一处）
 *
 * B5438 仍 `activeWaterDetails ?? details.waterDetails`；某候选缺字段会显示主穴来去水。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5453 来去水不跨穴回落', () => {
  it('① 候选存在时只用 activeWaterDetails', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('? activeWaterDetails');
    expect(src).not.toContain('activeWaterDetails ?? (mainResult?.details?.waterDetails');
  });
});
