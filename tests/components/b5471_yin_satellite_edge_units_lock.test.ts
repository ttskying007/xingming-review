/**
 * B5471 —— 阴宅卫星水缘「最近水缘距离/方位」「像元分辨率」NaN/undefined 直接拼单位
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5471 卫星水缘单位', () => {
  it('① distanceM/bearingDeg/pixelSizeM 均判 isFinite', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Number.isFinite(Number(satelliteWaterEdge.nearest.distanceM))');
    expect(src).toContain('Number.isFinite(Number(satelliteWaterEdge.nearest.bearingDeg))');
    expect(src).toContain('Number.isFinite(Number(satelliteWaterEdge.pixelSizeM))');
  });
});
