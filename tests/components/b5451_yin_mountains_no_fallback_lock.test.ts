/**
 * B5451 —— 当前穴无朝/案山时回落主穴（B5450 同族）
 *
 * B5435 用 `activePoint.features ?? mainResult.details`：当前穴没找到朝/案山时，
 * 会显示主穴的那一座，而不是「无」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5451 朝案不跨穴回落', () => {
  it('① activePoint 存在时只用该穴字段', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('const activeFacingMountain');
    expect(src).toContain('const activeTableMountain');
    expect(src).toContain('activePoint ? activeFacingMountain : mainResult?.details?.facingMountain');
    expect(src).toContain('activePoint ? activeTableMountain : mainResult?.details?.tableMountain');
  });
});
