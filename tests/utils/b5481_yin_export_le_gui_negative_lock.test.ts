/** B5481 —— 导出乐/鬼山未找到时整行消失：分不清「没有」与「没分析」 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5481 导出辅弼否定结论', () => {
  it('① 未找到时输出原因（真实报告 found=false）', () => {
    const h = html();
    expect(h).toContain('乐山：未识别（穴后±60°、100-500m 范围内未发现可倚靠之山，穴后空虚无乐山）');
    expect(h).toContain('鬼山：未识别（穴后正后方±30°、50-300m 范围内无明显高耸山体，无鬼山之患）');
  });
  it('② 有值时仍走 mOr，不回归', () => {
    const src = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');
    expect(src).toContain('乐山：${ls.found ? `有（高 ${mOr(ls.height)}');
    expect(src).toContain('negReason');
  });
});
