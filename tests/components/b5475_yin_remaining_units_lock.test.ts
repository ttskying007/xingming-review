/** B5475 —— 候选卡朝案距离 / 砂方位 / 道路距离：漏判 NaN 与 null */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5475 剩余带单位字段', () => {
  const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
  it('① 朝/案距离判 isFinite', () => {
    expect(src).toContain('Number.isFinite(Number(tableMountainData.distance))');
    expect(src).toContain('Number.isFinite(Number(facingMountainData.distance))');
    expect(src).not.toContain('{Math.round(tableMountainData.distance)}m');
  });
  it('② 砂 direction 不用 !== undefined（放行 null/NaN）', () => {
    expect(src).toContain('Number.isFinite(Number(s.direction))');
    expect(src).not.toContain('s.direction !== undefined ?');
  });
  it('③ 道路 typeof number 改成 isFinite 且回退距离也判', () => {
    expect(src).toContain('Number.isFinite(Number(r.distanceFromXueM))');
    expect(src).toContain("Number.isFinite(Number(r.distance)) ? `距中心");
    expect(src).not.toContain("typeof r.distanceFromXueM === 'number'");
  });
});
