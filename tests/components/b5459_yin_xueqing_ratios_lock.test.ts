/**
 * B5459 —— 穴情「天心十道」「明堂聚气」比例/分数缺失显示 NaN
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5459 穴情比例守卫', () => {
  it('① uniformity / enclosure / value 均有 isFinite 守卫', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('Number.isFinite(Number(xueQingDerived.tianxin.uniformity))');
    expect(src).toContain('Number.isFinite(Number(xueQingDerived.qiGather.enclosure))');
    expect(src).toContain('Number.isFinite(Number(xueQingDerived.qiGather.value))');
    expect(src).not.toContain('Math.round(xueQingDerived.tianxin.uniformity * 4)');
    expect(src).not.toContain('Math.round(xueQingDerived.qiGather.enclosure * 100)');
  });
});
