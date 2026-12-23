/**
 * B1039 永久测试：水法四步文本并入 **PDF 报告导出**（阴宅报告水法章节）
 *
 * 承接 B1038（水法四步汇总 + 复制导出）：本批把同一文本纳入 **PDF 报告**，
 * 使纸质/存档报告也带上水法判读（水口/互参/关拦/坐向）。
 *
 * 设计：
 *   · `FengshuiPdfExtras.waterMethodText?: string` —— 由调用方传入（面板可算到几步就传几步，
 *     缺项由 `summarizeWaterMethod` 自动省略）；
 *   · 渲染为独立 `<h2>水法四步</h2>` 章节 + `.hint` 免责说明 + `<pre class="water-steps">`（保留换行 +
 *     **HTML 转义**，避免样式/注入问题）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const EXPORT = read('src/utils/fengshui_pdf_export.ts');
const PANEL = read('src/components/panels/yin/YinResultsPanel.tsx');

const minimalReport = {
  meta: { title: '测试' },
  summary: { score: 70 },
} as unknown as Parameters<typeof buildFengshuiPrintHTML>[0];

describe('B1039 水法四步并入 PDF 导出', () => {
  it('extras 契约：waterMethodText 为可选字符串（缺省不渲染章节）', () => {
    expect(EXPORT).toContain('waterMethodText?: string;');
    const html = buildFengshuiPrintHTML(minimalReport, 'yin', {});
    expect(html).not.toContain('<h2>水法四步</h2>');
  });

  it('传入文本 → 渲染章节 + 免责说明 + 保留换行', () => {
    const text = '【1. 水口】正东方 · 汇水 1.20km²\n    DEM 汇流出口（推测口径）\n【3. 关拦】关拦有力（水口砂 1 类）\n    水口关拦有力…';
    const html = buildFengshuiPrintHTML(minimalReport, 'yin', { waterMethodText: text });
    expect(html).toContain('<h2>水法四步</h2>');
    expect(html).toContain('判读提示');
    expect(html).toContain('非实测');
    expect(html).toContain('实地须复核');
    expect(html).toContain('class="water-steps"');
    // 换行与内容保留
    expect(html).toContain('【1. 水口】');
    expect(html).toContain('【3. 关拦】');
    expect(html).toContain('\n    DEM 汇流出口');
  });

  it('HTML 转义：< > & 不原样进入（防注入/破坏版式）', () => {
    const html = buildFengshuiPrintHTML(minimalReport, 'yin', {
      waterMethodText: 'A <b>x</b> & B',
    });
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('&amp;');
    expect(html).not.toContain('A <b>x</b> & B');
  });

  it('空白文本不渲染章节（trim 生效）', () => {
    for (const v of ['', '   ', '\n\t']) {
      const html = buildFengshuiPrintHTML(minimalReport, 'yin', { waterMethodText: v });
      expect(html).not.toContain('<h2>水法四步</h2>');
    }
  });

  it('样式：pre.water-steps 与 .hint 已定义（版式可读）', () => {
    expect(EXPORT).toContain('pre.water-steps {');
    expect(EXPORT).toContain('white-space: pre-wrap;');
    expect(EXPORT).toContain('.hint {');
  });

  it('面板接线：导出时计算并传入 waterMethodText（可算几步传几步）', () => {
    expect(PANEL).toContain("import { summarizeWaterMethod } from '../../../engine/fengshui/yin/water_method_summary';");
    expect(PANEL).toContain('const waterMethodText = (() => {');
    expect(PANEL).toContain('summarizeWaterMethod({');
    expect(PANEL).toContain('lockAdvisory: lockAdv && lockAdv.level !== \'unknown\' ? lockAdv : null,');
    expect(PANEL).toContain('return summary.hasData ? summary.text : \'\';');
    // 传入 extras
    expect(PANEL).toContain('mapImageDataUrl, waterMethodText, annotations:');
  });
});
