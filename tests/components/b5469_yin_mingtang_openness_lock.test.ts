/**
 * B5469 —— 阴宅明堂「开阔度」`!= null` 拦不住 NaN（NaN%）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5469 明堂开阔度', () => {
  it('① openness 用 isFinite，旧 != null 表达式不存在', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Number.isFinite(Number(mt.openness))');
    expect(src).not.toContain('{mt.openness != null &&');
  });
});
