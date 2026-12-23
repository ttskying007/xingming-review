/**
 * B4736 —— 占位标记（未检出/未定/不适用）也要进图例（面板 + 导出两处）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4736 占位图例', () => {
  it('① 导出图例含 5 条占位（颜色与绘制侧同值）', () => {
    const s = fs.readFileSync('src/components/visualizations/LegendPanel.tsx', 'utf8');
    for (const k of ['罗城未合', '朝案未检出', '龙格或出脉未检出', '官鬼禽曜未检出', '黄泉不适用']) {
      expect(s).toContain(k);
    }
    expect(s).toContain("罗城未合: '#b085f5'");
    expect(s).toContain("朝案未检出: '#9C27B0'");
  });

  it('② 面板图例（MapLegend）也写明三条占位', () => {
    const s = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(s).toContain('B4736');
    expect(s).toContain('朝案未检出');
    expect(s).toContain('龙格未定');
    expect(s).toContain('8/24 山有黄泉位');
  });

  it('③ 反证：不许把占位混进阳宅共用图例（YIN2D 专用字典之外）', () => {
    const s = fs.readFileSync('src/components/visualizations/LegendPanel.tsx', 'utf8');
    const iF = s.indexOf('FENGSHUI_LEGEND_ITEMS');
    const iY = s.indexOf('YIN2D_LEGEND_ITEMS');
    expect(iF).toBeGreaterThan(0);
    expect(iY).toBeGreaterThan(0);
    // 占位条目必须出现在 YIN2D 段之后
    expect(s.indexOf('罗城未合')).toBeGreaterThan(iY);
  });
});
