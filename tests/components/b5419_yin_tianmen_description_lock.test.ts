/**
 * B5419 —— 面板天门地户只有度数，没有 description 裁断
 *
 * 真报告 description 已写「天门开阔…地户疏空…去水直泄无拦」；
 * 面板只显示「天门开 51 · 地户未闭 15」，导出 B5392 有 description。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5419 阴宅天门地户 description', () => {
  it('① 面板渲染 tianmenDihu.description', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('waterExtendedData.tianmenDihu.description');
    expect(src).toContain('text-[10px] text-slate-500 pl-1');
  });
});
