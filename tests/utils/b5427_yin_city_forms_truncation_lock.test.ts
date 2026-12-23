/**
 * B5427 —— 面板城墙水形态超过 3 个时没有「等 N 种」
 *
 * 旧实现 `[...new Set(forms)].slice(0,3).join('、')`，4 个形态只显示 3 个，
 * 不写还有 1 个；与其他列表的截断口径不一致。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatCityForms } from '../../src/utils/yin_content_labels.ts';

describe('B5427 城墙水形态截断', () => {
  it('① 超过 3 个写「等 N 种」', () => {
    expect(formatCityForms(['木城', '水城', '土城', '金城'], 3)).toBe('木城、水城、土城 等 4 种');
    expect(formatCityForms(['木城', '水城'], 3)).toBe('木城、水城');
  });

  it('② 面板使用 formatCityForms', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('formatCityForms([...new Set(waterExtendedData.cityForms');
    expect(src).toContain('formatCityForms');
  });
});
