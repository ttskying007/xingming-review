/**
 * B5436 —— 切候选后乐山/鬼山仍显示主穴顶层副本（B5435 同族）
 *
 * `details.leShan/guiShan` 是 bestPoints[0] 投影；当前穴有 detail 时应以它为准，
 * 当前穴 found=false 时也不能回落到主穴的 found=true。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5436 乐山/鬼山按当前穴', () => {
  it('① active detail 优先，found=false 不回落', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('const activeLe = activePoint?.leShanDetail');
    expect(src).toContain('const activeGui = activePoint?.guiShanDetail');
    expect(src).toContain('activeLe ? (activeLe.found ? activeLe : undefined) : mainResult?.details?.leShan');
    expect(src).toContain('activeGui ? (activeGui.found ? activeGui : undefined) : mainResult?.details?.guiShan');
  });
});
