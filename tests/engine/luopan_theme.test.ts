/**
 * G62b 盘色主题单测：预置表完整性 / 按 id 解析 / withAlpha 转换 / 默认主题与原配色一致
 */
import { describe, it, expect } from 'vitest';
import {
  LUOPAN_THEMES,
  LUOPAN_THEME_DEFAULT,
  getLuopanTheme,
  withAlpha,
} from '../../src/components/visualizations/luopan_canvas_core';

describe('LUOPAN_THEMES 盘色预置表', () => {
  it('包含 6 档主题且字段齐全', () => {
    expect(LUOPAN_THEMES.length).toBeGreaterThanOrEqual(6);
    for (const t of LUOPAN_THEMES) {
      expect(t.id).toBeTruthy();
      expect(t.label).toBeTruthy();
      expect(t.bg).toMatch(/^#|^rgba/);
      expect(t.ring).toMatch(/^#|^rgba/);
      expect(t.accent).toMatch(/^#|^rgba/);
      expect(t.text).toMatch(/^#|^rgba/);
      expect(t.plate).toMatch(/^#|^rgba/);
    }
  });

  it('id 全局唯一', () => {
    const ids = LUOPAN_THEMES.map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('getLuopanTheme 按 id 解析', () => {
  it('缺省返回琥珀（原配色）', () => {
    const t = getLuopanTheme();
    expect(t.id).toBe('amber');
    expect(t.bg).toBe('#0a0a2a');
    expect(t.accent).toBe('#fbbf24');
    expect(t.text).toBe('#e0e0f0');
  });

  it('已知 id 返回对应主题', () => {
    expect(getLuopanTheme('jade').id).toBe('jade');
    expect(getLuopanTheme('gold').label).toBe('鎏金');
  });

  it('未知 id 安全回退默认', () => {
    expect(getLuopanTheme('not-exist').id).toBe('amber');
  });

  it('LUOPAN_THEME_DEFAULT 与首项一致', () => {
    expect(LUOPAN_THEME_DEFAULT.id).toBe(LUOPAN_THEMES[0].id);
  });
});

describe('withAlpha 颜色透明度转换', () => {
  it('hex 转 rgba', () => {
    expect(withAlpha('#0a0a2a', 0.8)).toBe('rgba(10,10,42,0.8)');
    expect(withAlpha('#fbbf24', 0.35)).toBe('rgba(251,191,36,0.35)');
  });

  it('rgba 输入重设透明度', () => {
    expect(withAlpha('rgba(15, 23, 42, 0.88)', 0.5)).toBe('rgba(15,23,42,0.5)');
  });

  it('alpha 越界不处理（由调用方保证 0-1）', () => {
    expect(withAlpha('#000000', 1)).toBe('rgba(0,0,0,1)');
  });
});
