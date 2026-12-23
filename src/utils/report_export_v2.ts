/**
 * R7 报告三格式导出：HTML（自包含）/ WORD（.doc）/ PDF（jspdf + html2canvas）
 *
 * 共同数据源：report_html.buildSelfContainedHtml 产出的自包含 HTML 字符串。
 *  - HTML：直接下载该字符串
 *  - WORD：以 application/msword MIME 包裹 HTML（零新依赖）
 *  - PDF：将 HTML 渲染进离屏容器 → html2canvas → jspdf 按 A4 分页
 *  - 在线看/打印：window.print 作为备用（保留既有 pdf_export 路径）
 *
 * jspdf / html2canvas 均为运行期动态 import，避免污染 node 测试环境。
 */

import { buildSelfContainedHtml, reportDocId, type BuildReportHtmlOptions } from './report_html';

/** 触发浏览器下载一个文本 Blob */
function downloadBlob(content: BlobPart, filename: string, mime: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeName(title: string): string {
  return (title || 'report').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 80);
}

/** 导出为自包含 HTML 文件 */
export function exportAsHtml(opts: BuildReportHtmlOptions): string {
  const html = buildSelfContainedHtml(opts);
  downloadBlob('\ufeff' + html, `${safeName(opts.title)}.html`, 'text/html;charset=utf-8');
  return html;
}

/**
 * 导出为 WORD（.doc）：HTML-to-doc 方案。
 * Word 能直接打开带 MSO 头的 HTML，图片走 data: URI 内联。
 */
export function exportAsWord(opts: BuildReportHtmlOptions): string {
  const inner = buildSelfContainedHtml(opts);
  // 加 Word 兼容外壳（xmlns:office / ProgId），BOM 保证中文不乱码
  const doc =
    '\ufeff' +
    inner.replace(
      '<html lang="zh-CN">',
      '<html lang="zh-CN" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">',
    );
  downloadBlob(doc, `${safeName(opts.title)}.doc`, 'application/msword;charset=utf-8');
  return doc;
}

/**
 * 导出为 PDF：离屏渲染 HTML → 按 section 分块逐段 html2canvas → jspdf 拼装 A4。
 * 必须分块：整份大报告（100+ 页）单张 canvas 高度会超浏览器 32767px 上限，
 * 导致输出空白或直接抛错。每个 section 起新页，段内超一页时负偏移分页。
 * 失败时抛错供上层降级为 window.print。
 */
export async function exportAsPdf(opts: BuildReportHtmlOptions): Promise<void> {
  if (typeof document === 'undefined') throw new Error('PDF 导出仅可在浏览器环境执行');

  const html = buildSelfContainedHtml(opts);

  // 离屏容器（固定 A4 内容宽度 ~ 794px @96dpi）
  const holder = document.createElement('div');
  holder.style.position = 'fixed';
  holder.style.left = '-99999px';
  holder.style.top = '0';
  holder.style.width = '794px';
  holder.style.background = '#ffffff';
  holder.innerHTML = html;
  document.body.appendChild(holder);

  try {
    const [{ default: html2canvas }, jspdfMod] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);
    const JsPDF = (jspdfMod as unknown as { jsPDF: new (...a: unknown[]) => JsPdfLike }).jsPDF
      ?? (jspdfMod as unknown as { default: new (...a: unknown[]) => JsPdfLike }).default;

    // 分块目标：封面/目录/各章节（.report-page 下的顶层 section）
    const page = holder.querySelector('.report-page') as HTMLElement | null;
    const sectionEls = page
      ? (Array.from(page.querySelectorAll(':scope > section')) as HTMLElement[])
      : [];
    const targets = sectionEls.length > 0 ? sectionEls : [page ?? holder];

    const pdf = new JsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWmm = 210;
    const pageHmm = 297;
    const MAX_CANVAS_H = 30000; // 浏览器 canvas 高度上限保护（32767px 留余量）

    let firstBlock = true;
    for (const el of targets) {
      if (!el || el.offsetHeight === 0) continue;
      // 超高段自动降 scale，确保单段 canvas 不超上限
      // B3443：scale 上限 2 → 1.5（像素量 -44%）；配合 JPEG 0.82，实测 PDF 29.8MB 目标 ≤12MB
      const scale = Math.min(1.25, Math.max(0.5, MAX_CANVAS_H / Math.max(1, el.offsetHeight)));
      const canvas = await html2canvas(el, {
        backgroundColor: '#ffffff',
        scale,
        useCORS: true,
        logging: false,
      });
      if (canvas.width === 0 || canvas.height === 0) continue;

      const imgHmm = (canvas.height * pageWmm) / canvas.width;
      const imgData = canvas.toDataURL('image/jpeg', 0.80);

      if (!firstBlock) pdf.addPage();
      firstBlock = false;

      // 段内分页：整段图像负偏移堆叠，页面视窗裁剪出各页
      let heightLeft = imgHmm;
      let position = 0;
      pdf.addImage(imgData, 'JPEG', 0, position, pageWmm, imgHmm);
      heightLeft -= pageHmm;
      while (heightLeft > 0) {
        position -= pageHmm;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, position, pageWmm, imgHmm);
        heightLeft -= pageHmm;
      }
    }
    // B5601：盖章逻辑抽成纯函数（可用 mock 逐次验证，而非只看源码里有没有这几行）
    stampPdfPageFooters(pdf, opts.title, opts.generatedAt, pageWmm, pageHmm);
    pdf.save(`${safeName(opts.title)}.pdf`);
  } finally {
    document.body.removeChild(holder);
  }
}

/** jspdf 实例的最小结构约束（避免引入其类型即可编译） */
interface JsPdfLike {
  addImage(data: string, format: string, x: number, y: number, w: number, h: number): void;
  addPage(): void;
  save(filename: string): void;
  /** B5598：逐页盖章需要（页码 / 报告编号） */
  getNumberOfPages(): number;
  setPage(n: number): void;
  setFontSize(size: number): void;
  setTextColor(r: number, g: number, b: number): void;
  text(s: string, x: number, y: number, options?: { align?: 'left' | 'center' | 'right' }): void;
}

/**
 * B5601 —— **PDF 逐页盖章（纯函数）**：标题 + 报告编号 + 「第 n / N 页」。
 *
 * 抽出来的理由：B5598 只做了静态断言（"源码里有 getNumberOfPages/setPage"），
 * 但"循环写错页 / 只盖第一页 / 盖在 save 之后"这类错误静态看不出来。
 * 现在这里只依赖 6 个方法，测试用 mock 记录调用序列即可逐页核对。
 *
 * 口径：①**每一页**都盖；②页眉左对齐、页脚右对齐；③编号与封面/页眉同源（`reportDocId`）；
 * ④出错不抛（PDF 已生成，盖不上页码不应让用户拿不到文件）。
 */
export function stampPdfPageFooters(
  pdf: Pick<JsPdfLike, 'getNumberOfPages' | 'setPage' | 'setFontSize' | 'setTextColor' | 'text'>,
  title: string,
  generatedAt: string | undefined,
  pageWmm: number,
  pageHmm: number,
): { pages: number; docId: string } {
  const docId = reportDocId(title, generatedAt);
  let pages = 0;
  try {
    pages = pdf.getNumberOfPages();
    for (let p = 1; p <= pages; p += 1) {
      pdf.setPage(p);
      pdf.setFontSize(8);
      pdf.setTextColor(138, 122, 92);
      pdf.text(`${title} · ${docId}`, 10, 7);
      pdf.text(`第 ${p} / ${pages} 页`, pageWmm - 10, pageHmm - 5, { align: 'right' });
    }
  } catch { /* 盖章失败不回滚已生成的 PDF */ }
  return { pages, docId };
}

export type ReportExportFormat = 'html' | 'word' | 'pdf';

/** 统一导出入口 */
export async function exportReport(format: ReportExportFormat, opts: BuildReportHtmlOptions): Promise<void> {
  switch (format) {
    case 'html':
      exportAsHtml(opts);
      return;
    case 'word':
      exportAsWord(opts);
      return;
    case 'pdf':
      await exportAsPdf(opts);
      return;
    default:
      throw new Error(`未知导出格式: ${String(format)}`);
  }
}
