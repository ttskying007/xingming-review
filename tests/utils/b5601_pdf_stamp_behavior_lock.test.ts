/**
 * B5601 —— **PDF 逐页盖章的行为级验证**（B5598 只有静态断言）
 *
 * B5598 在 `exportAsPdf` 里加了"逐页盖页码"，但锁只能查源码里有没有 `getNumberOfPages/setPage`。
 * 这种判据抓不到四类真错：只盖第一页 / 页号写错 / 盖在 `save` 之后 / 编号与封面不同源。
 *
 * 本批把盖章抽成纯函数 `stampPdfPageFooters(pdf, title, generatedAt, w, h)`，
 * 用 **mock pdf** 记录调用序列，逐页核对：每页两次 `text`、文本内容、对齐、字号/颜色、页序。
 */
import { describe, it, expect } from 'vitest';
import { stampPdfPageFooters } from '../../src/utils/report_export_v2.ts';
import { reportDocId } from '../../src/utils/report_html.ts';

function mockPdf(pages: number) {
  const calls: Array<{ op: string; args: unknown[] }> = [];
  const pdf = {
    getNumberOfPages: () => pages,
    setPage: (n: number) => { calls.push({ op: 'setPage', args: [n] }); },
    setFontSize: (n: number) => { calls.push({ op: 'setFontSize', args: [n] }); },
    setTextColor: (...a: number[]) => { calls.push({ op: 'setTextColor', args: a }); },
    text: (s: string, x: number, y: number, o?: unknown) => { calls.push({ op: 'text', args: [s, x, y, o] }); },
  };
  return { pdf, calls };
}

describe('B5601 PDF 逐页盖章', () => {
  it('① 每一页都盖：setPage 1..N，每页 2 条 text（页眉 + 页码）', () => {
    const { pdf, calls } = mockPdf(3);
    const r = stampPdfPageFooters(pdf as never, '命理综合报告', '2026-12-08 21:00:00', 210, 297);
    expect(r.pages).toBe(3);
    const setPages = calls.filter((c) => c.op === 'setPage').map((c) => c.args[0]);
    expect(setPages).toEqual([1, 2, 3]);
    const texts = calls.filter((c) => c.op === 'text').map((c) => c.args[0] as string);
    expect(texts).toHaveLength(6);
    expect(texts).toEqual([
      '命理综合报告 · XMSY-' + r.docId.replace('XMSY-', '') , `第 1 / 3 页`,
      '命理综合报告 · XMSY-' + r.docId.replace('XMSY-', ''), `第 2 / 3 页`,
      '命理综合报告 · XMSY-' + r.docId.replace('XMSY-', ''), `第 3 / 3 页`,
    ]);
  });

  it('② 页脚右对齐 / 页眉左对齐 / 字号 8 / 颜色 138,122,92', () => {
    const { pdf, calls } = mockPdf(1);
    stampPdfPageFooters(pdf as never, 'T', undefined, 210, 297);
    const texts = calls.filter((c) => c.op === 'text');
    expect(texts[0].args[3]).toBeUndefined();                 // 页眉无 align（默认左）
    expect(texts[1].args[3]).toEqual({ align: 'right' });     // 页脚右对齐
    expect(texts[1].args[1]).toBe(200);                       // pageW - 10
    expect(texts[1].args[2]).toBe(292);                       // pageH - 5
    expect(calls.find((c) => c.op === 'setFontSize')?.args).toEqual([8]);
    expect(calls.find((c) => c.op === 'setTextColor')?.args).toEqual([138, 122, 92]);
  });

  it('③ 编号与封面同源：同一 (title, generatedAt) → 与 reportDocId 完全一致', () => {
    const { pdf } = mockPdf(2);
    const r = stampPdfPageFooters(pdf as never, '命理综合报告', '2026-12-08 21:00:00', 210, 297);
    expect(r.docId).toBe(reportDocId('命理综合报告', '2026-12-08 21:00:00'));
    // 换时间 → 换号（保证"同一份报告同号"而不是"永远一个号"）
    const r2 = stampPdfPageFooters(mockPdf(1).pdf as never, '命理综合报告', '2026-12-09 00:00:00', 210, 297);
    expect(r2.docId).not.toBe(r.docId);
  });

  it('④ 盖章失败不抛（PDF 已生成，不因页码失败让用户拿不到文件）', () => {
    const bad = {
      getNumberOfPages: () => { throw new Error('no pages'); },
      setPage: () => {}, setFontSize: () => {}, setTextColor: () => {}, text: () => {},
    };
    expect(() => stampPdfPageFooters(bad as never, 'T', undefined, 210, 297)).not.toThrow();
    expect(stampPdfPageFooters(bad as never, 'T', undefined, 210, 297).pages).toBe(0);
  });

  it('⑤ exportAsPdf 已改用该纯函数（不再内联一份）', () => {
    const src = require('node:fs').readFileSync('src/utils/report_export_v2.ts', 'utf8') as string;
    expect(src).toContain('stampPdfPageFooters(pdf, opts.title, opts.generatedAt, pageWmm, pageHmm)');
    // 内联版本不得回归（getNumberOfPages 只应出现在纯函数里）
    // 只数**调用**（接口声明 `getNumberOfPages(): number;` 不算）
    const occurrences = (src.match(/\.getNumberOfPages\(\)/g) ?? []).length;
    expect(occurrences).toBe(1);
  });
});
