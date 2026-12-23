/**
 * B5472 —— 阴宅朝/案/乐/鬼四山「高度/距离」NaN 直接拼 m
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5472 四山单位', () => {
  it('① 四组 height/distance 均判 isFinite', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    for (const k of ['facingMountainData', 'tableMountainData', 'leShanData', 'guiShanData']) {
      expect(src).toContain(`Number.isFinite(Number(${k}.height))`);
      expect(src).toContain(`Number.isFinite(Number(${k}.distance))`);
    }
    expect(src).not.toContain('+{facingMountainData.height}m');
  });
});
