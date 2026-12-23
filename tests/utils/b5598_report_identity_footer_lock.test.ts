/**
 * B5598 —— **打印件的"身份"与"可翻性"**：报告编号、逐页页眉页脚、PDF 页码
 *
 * 用户反馈：「字体，风格等」要优化；导出的 PDF 要完整、便于观看。
 * 现场三处缺失：
 *  ① 封面没有**报告编号** ⇒ 打印件散页后无法判断属于哪一份；
 *  ② 浏览器打印（HTML/WORD）没有页眉页脚 ⇒ 每页只有正文，翻页后不知道在看哪份；
 *  ③ **PDF 没有页码**：`exportAsPdf` 是"逐章截图 + jsPDF 拼页"，100+ 页的 PDF 翻到中途没有任何定位。
 *
 * 修法：
 *  - `reportDocId(title, generatedAt)`：稳定编号（djb2 → base36），封面/`<title>`/页眉/页脚/PDF 五处同号；
 *  - 打印 CSS：`.print-running-head/.print-running-foot`（`position: fixed`，打印时逐页重复；屏幕隐藏）；
 *  - PDF：拼装完成后 `getNumberOfPages()` 逐页 `setPage` + 盖「标题·编号」「第 n / N 页」；
 *  - 封面加装饰线、编号行、时间行（视觉层次）。
 *
 * 本锁：①编号稳定且随标题/时间变化；②HTML 五处编号一致 + 打印类存在且屏幕隐藏；
 * ③PDF 代码真的逐页盖章（getNumberOfPages/setPage/「第 n / N 页」）；④封面有装饰线与编号行。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSelfContainedHtml, reportDocId } from '../../src/utils/report_html.ts';

const OPTS = {
  title: '命理综合报告 · 测试',
  category: 'mingli' as const,
  sections: [{ id: 'a', title: '章', bodyHtml: '<p>x</p>' }],
  generatedAt: '2026-12-08 20:00:00',
  meta: [{ label: '命主', value: '张三' }],
};

describe('B5598 报告编号 / 页眉页脚 / PDF 页码', () => {
  it('① 编号稳定且可区分（同一输入同号；换标题/时间就变）', () => {
    const a = reportDocId('报告A', '2026-12-08 20:00:00');
    const b = reportDocId('报告A', '2026-12-08 20:00:00');
    const c = reportDocId('报告B', '2026-12-08 20:00:00');
    const d = reportDocId('报告A', '2026-12-09 00:00:00');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(d);
    expect(a).toMatch(/^XMSY-[0-9A-Z]{7}$/);
  });

  it('② HTML：标题/封面/页眉/页脚同号，且打印类存在、屏幕隐藏', () => {
    const id = reportDocId(OPTS.title, OPTS.generatedAt);
    const html = buildSelfContainedHtml(OPTS as never);
    // 五处同号：<title> / 封面 / 页眉 / 页脚（正文也含一处以上的编号）
    const occurrences = html.split(id).length - 1;
    expect(occurrences).toBeGreaterThanOrEqual(4);
    expect(html).toContain('<div class="print-running-head">');
    expect(html).toContain('<div class="print-running-foot">');
    expect(html).toContain('.print-running-head, .print-running-foot { display: none; }');
    expect(html).toContain('.print-running-foot { bottom: 0;');
    expect(html).toContain('报告编号　' + id);
  });

  it('③ PDF：逐页盖章（标题·编号 + 第 n / N 页），不是只印第一页', () => {
    const src = fs.readFileSync('src/utils/report_export_v2.ts', 'utf8');
    expect(src).toContain('pdf.getNumberOfPages()');
    expect(src).toContain('pdf.setPage(p)');
    // B5601：盖章逻辑抽成纯函数 `stampPdfPageFooters`（行为由 b5601 锁逐页核对）
    expect(src).toContain('stampPdfPageFooters');
    expect(src).toContain('第 ${p} / ${pages} 页');
    expect(src).toContain('stampPdfPageFooters(pdf, opts.title, opts.generatedAt, pageWmm, pageHmm)');
    // 盖章循环必须在 save 之前（否则会盖在已保存的副本上）
    // 调用必须在 save 之前（否则页码会盖在已保存的副本上）
    expect(src.indexOf('stampPdfPageFooters(pdf, opts.title')).toBeLessThan(src.indexOf('pdf.save('));
  });

  it('④ 封面：装饰线 + 编号行 + 时间行', () => {
    const html = buildSelfContainedHtml(OPTS as never);
    expect(html).toContain('class="cover-rule"');
    expect(html).toContain('class="cover-id"');
    expect(html).toContain('class="cover-time"');
    expect(html).toContain('生成时间：2026-12-08 20:00:00');
  });
});
