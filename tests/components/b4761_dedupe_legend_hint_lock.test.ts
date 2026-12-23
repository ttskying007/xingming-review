/**
 * B4761 —— 「标签去重」默认开启，图例必须说明（否则用户以为标签丢了）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4761 图例说明去重', () => {
  it('① 图例含说明与关闭入口提示', () => {
    const s = fs.readFileSync('src/components/visualizations/TerrainMap.tsx', 'utf8');
    expect(s).toContain('标签重叠时只显示优先项');
    expect(s).toContain('关掉「标签去重」');
  });
});
