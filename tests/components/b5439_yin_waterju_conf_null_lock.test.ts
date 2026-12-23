/**
 * B5439 —— waterJu.confidence=null 时面板显示「置信 0%」
 *
 * `Number(null)=0` 且 `Number.isFinite(0)` 为 true；应像导出一样先判 `!= null`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5439 水局置信 null', () => {
  it('① 面板先判 confidence != null', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('waterExtendedData.waterJu.confidence != null');
  });
});
