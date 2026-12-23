/**
 * B5395 —— 阴宅面板「地户闭」不看布尔判据
 *
 * 现场：真报告 `tianmenDihu = { tianmenOpen:true, dihuClosed:false, openness:51, closure:15 }`，
 * 面板仍写「天门开 51 · 地户闭 15」——同一段的 description 却说「地户疏空（关闭度15）」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatTianmenDihu } from '../../src/utils/yin_content_labels.ts';

describe('B5395 天门地户布尔判据', () => {
  it('① dihuClosed=false → 地户未闭，不写地户闭', () => {
    const s = formatTianmenDihu({ tianmenOpen: true, dihuClosed: false, tianmenOpenness: 51, dihuClosure: 15 });
    expect(s).toBe('天门开 51 · 地户未闭 15');
    expect(s).not.toContain('地户闭');
  });

  it('② 两项都闭/开才写天门开 · 地户闭', () => {
    expect(formatTianmenDihu({ tianmenOpen: true, dihuClosed: true, tianmenOpenness: 60, dihuClosure: 80 }))
      .toBe('天门开 60 · 地户闭 80');
    expect(formatTianmenDihu({ tianmenOpen: false, dihuClosed: false, tianmenOpenness: 10, dihuClosure: 5 }))
      .toBe('天门未开 10 · 地户未闭 5');
  });

  it('③ 面板使用共享 formatTianmenDihu，不再硬写「地户闭 {」', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('formatTianmenDihu(waterExtendedData.tianmenDihu)');
    expect(src).not.toContain('地户闭 {waterExtendedData.tianmenDihu.dihuClosure}');
  });
});
