/**
 * B4754 —— 「标签去重」可关（默认开），关掉时只复位不隐藏。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';
const TB = 'src/components/panels/yin/YinToolbar.tsx';
const PANEL = 'src/components/panels/FengshuiYinPanel.tsx';

describe('B4754 标签去重开关', () => {
  it('① 关掉时提前返回，并标记 disabled（仍会复位 opacity）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain("['标注去重'] === false");
    expect(s).toContain('suppressed: 0, disabled: true');
    const resetAt = s.indexOf("for (const c of candidates) c.el.style.opacity = '';");
    const retAt = s.indexOf('if (disabled) {');
    expect(retAt).toBeGreaterThan(resetAt);   // 先复位再返回
  });

  it('② 工具栏有开关，默认开', () => {
    expect(fs.readFileSync(TB, 'utf8')).toContain("{ key: '标注去重', label: '标签去重'");
    expect(fs.readFileSync(PANEL, 'utf8')).toContain("|| k === '标注去重'");
  });

  it('③ 调用点把 layers 传进压制函数（否则开关永远无效）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect((s.match(/__layers: layersRef\.current/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
