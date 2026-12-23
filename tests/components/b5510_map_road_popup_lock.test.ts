/** B5510 —— 2D 弹窗印英文枚举 + NaN 距离/高度（道路/水系/铁路/塔/建筑） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const src = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');

describe('B5510 2D 弹窗类型与数值', () => {
  it('① 道路/水系类型中文化', () => {
    expect(src).toContain('类型: ${escapeHtml(formatRoadType(rd.type))}');
    expect(src).toContain('类型: ${escapeHtml(formatWaterType(wb.type))}');
    expect(src).not.toContain('类型: ${rd.type}');
    expect(src).not.toContain('类型: ${wb.type}');
  });
  it('② 距离/高度/朝向判有限，不印 NaN', () => {
    expect(src).not.toMatch(/distance != null \? `距穴: \$\{Math\.round/);
    expect(src).not.toContain('if (h == null) return');
    expect(src).toContain("朝向 ${Number.isFinite(Number(facing))");
    expect(src).toContain('类型: 铁路');
    expect(src).toContain("towerType === 'wind_generator' ? '风塔'");
  });
});
