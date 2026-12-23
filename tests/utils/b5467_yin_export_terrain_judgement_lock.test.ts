/**
 * B5467 —— 阴宅导出「地形判据」四个数 NaN 会印 NaNm / NaN 样本
 * （B5466 修了同段 DEM 源行，这里继续同段下游）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B5467 导出地形判据', () => {
  it('① centerStdDev/p50/robustRelief/samples 统一 tf 有限性格式化', () => {
    const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    expect(src).toContain('const tf = (v: unknown, digits: number)');
    expect(src).toContain('${tf(tr.centerStdDev ?? tr.effStdDev, 1)}m');
    expect(src).toContain('${tf(tr.p50, 0)}m');
    expect(src).toContain('${tf(tr.robustRelief, 0)}m');
    expect(src).toContain('${tf(tr.samples, 0)}');
    expect(src).not.toContain('Number(tr.centerStdDev ?? tr.effStdDev ?? 0).toFixed(1)');
  });
});
