/**
 * B5290 —— 综合报告「大运走势」只有曲线 + 当前大运一行
 *
 * 引擎/八字盘里有：起运岁数、顺逆、交运时间（月精度 `luckStartDate`）、起运法、十步大运（startYear+干支+年龄）。
 * 报告此前只画综合分曲线并显示"当前大运"，读者看不到整条大运轴。本批补「起运/交运 + 大运排布」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5290 综合报告大运元信息', () => {
  it('① 面板渲染起运/交运/起运法 + 全量大运排布（不截断）', () => {
    const s = fs.readFileSync('src/components/panels/SummaryReportPanel.tsx', 'utf8');
    expect(s).toContain('交运时间');
    expect(s).toContain('起运法');
    expect(s).toContain('大运排布（');
    expect(s).toContain('bazi.majorLucks.map');
    expect(s).toContain('luckStartDetails?.luckStartDate');
  });
});
