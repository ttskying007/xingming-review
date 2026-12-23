/**
 * R7 报告 HTML 自包含构建器（纯函数，无 DOM / jspdf 依赖，可在 node 环境测试）
 *
 * 产出单文件自包含 HTML：内联 CSS + base64（data: URI）图片，无任何外链
 * （无 http(s):// 的 src/href/@import/url()），可直接浏览器打开或另存为 .doc。
 */

import { escapeHtml } from './escape_html';
import { CATEGORY_LABELS, type ReportCategory } from '../components/report/v2/section_registry';

export type ReportTheme = 'ink' | 'modern';

/** 一张随章节嵌入的图片（必须为 data: URI，保证自包含） */
export interface ReportImageBlock {
  /** data:image/...;base64,... */
  dataUrl: string;
  /** 图注（自动编号「图 章-序」） */
  caption?: string;
}

/** 单个章节内容块 */
export interface ReportSectionBlock {
  id: string;
  title: string;
  /**
   * B5295 —— 章节一句话摘要（来自 section_registry 的 `description`）。
   * 目录页与标题并列显示：打印/PDF 的目录不再只有章节名（与 B5294 的综合报告目录同口径）。
   */
  description?: string;
  /** 已转义或可信的正文 HTML（构建器不再转义，调用方自行清洗） */
  bodyHtml?: string;
  /** 图片列表（data: URI） */
  images?: ReportImageBlock[];
}

/**
 * B5598 —— **报告编号**：`XMSY-<8 位 base36>`（标题+生成时间），用于封面/页眉/页脚三处一致。
 * 不引 crypto：导出是纯前端，djb2 足够做"同一份报告同一个编号"的稳定标识。
 */
export function reportDocId(title: string, generatedAt?: string): string {
  const src = `${title}|${generatedAt ?? ''}`;
  let h = 5381;
  for (let i = 0; i < src.length; i += 1) h = ((h << 5) + h + src.charCodeAt(i)) >>> 0;
  return 'XMSY-' + h.toString(36).toUpperCase().padStart(7, '0');
}

export interface BuildReportHtmlOptions {
  title: string;
  subtitle?: string;
  category: ReportCategory;
  /** 命主/宅主信息行（键值对） */
  meta?: Array<{ label: string; value: string }>;
  sections: ReportSectionBlock[];
  theme?: ReportTheme;
  /** 生成时间戳文本 */
  generatedAt?: string;
  /** 免责声明 */
  disclaimer?: string;
}

/** ink / modern 两套主题的内联样式 */
function themeStyles(theme: ReportTheme): string {
  const ink = theme === 'ink';
  const accent = ink ? '#3a3226' : '#0f4c81';
  const rule = ink ? '#8a7a5c' : '#c9d6e3';
  const heading = ink ? '#2a2318' : '#12314e';
  const bg = ink ? '#fbf8f1' : '#ffffff';
  const text = ink ? '#2c2a24' : '#1f2733';
  return `
  :root {
    --r-accent: ${accent};
    --r-rule: ${rule};
    --r-heading: ${heading};
    --r-bg: ${bg};
    --r-text: ${text};
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--r-bg);
    color: var(--r-text);
    font-family: "Noto Serif SC", "Songti SC", "SimSun", serif;
    font-size: 10.5pt;
    line-height: 1.8;
  }
  .report-page { max-width: 820px; margin: 0 auto; padding: 32px 40px; }
  /**
   * B5594 —— **字体分级 / 版面统一**（命理 · 风水 · 择日共用这一份样式）：
   *  h1 26pt > h2 16pt > h3 12.5pt > h4 11pt > 正文 10.5pt > 表格 9.5pt > 注 9pt。
   *  table 允许跨页（长表不能被"整表不拆"顶到下一页空白），但 **行不许撕开**，表头每页重复。
   */
  h1, h2, h3, h4 { font-family: "Cinzel", "Noto Serif SC", serif; color: var(--r-heading); }
  h1 { font-size: 26pt; letter-spacing: 0.04em; margin: 0 0 0.6em; }
  h2 { font-size: 16pt; border-bottom: 2px solid var(--r-rule); padding-bottom: 6px; margin: 1.6em 0 0.8em; }
  h3 { font-size: 12.5pt; color: var(--r-accent); margin: 1.2em 0 0.5em; }
  h4 { font-size: 11pt; color: var(--r-accent); margin: 1em 0 0.4em; }
  p { margin: 0.5em 0; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0; }
  th { font-weight: 600; }
  /* 斑马纹：长表逐行阅读不串行（内联背景（表头）优先级更高，不受影响） */
  tbody tr:nth-child(even) td { background: ${ink ? 'rgba(58,50,38,0.035)' : 'rgba(15,76,129,0.045)'}; }
  /* 数字/日期列等宽对齐，避免 31 行日期抖动 */
  .num, td.num { font-variant-numeric: tabular-nums; }
  .cover { text-align: center; padding: 120px 0 80px; }
  .cover .cover-title { font-size: 30pt; margin-bottom: 12px; }
  .cover .cover-sub { font-size: 14pt; color: var(--r-accent); margin-bottom: 40px; }
  /* B5598：封面装饰线 + 报告编号（打印件可核对，与页眉/页脚三处同号） */
  .cover-rule { width: 42%; height: 2px; background: var(--r-rule); margin: 0 auto 28px; }
  .cover-rule + .cover-title + .cover-sub + .cover-rule { margin: 0 auto 40px; }
  .cover-id { margin-top: 28px; font-size: 9.5pt; letter-spacing: 0.06em; color: var(--r-accent); }
  .cover-time { margin-top: 8px; font-size: 9.5pt; color: #999; }
  /* 屏幕不显示页眉页脚；打印时 fixed 元素会逐页重复（Chrome/Edge） */
  .print-running-head, .print-running-foot { display: none; }
  .cover-meta { display: inline-block; text-align: left; margin: 0 auto; border-top: 1px solid var(--r-rule); border-bottom: 1px solid var(--r-rule); padding: 16px 24px; }
  .cover-meta div { margin: 4px 0; }
  .cover-meta .k { color: var(--r-accent); display: inline-block; min-width: 84px; }
  .toc { page-break-after: always; }
  .toc ol { list-style: none; padding: 0; counter-reset: toc; }
  .toc li { counter-increment: toc; padding: 5px 0; border-bottom: 1px dotted var(--r-rule); }
  .toc li::before { content: counter(toc) ". "; color: var(--r-accent); }
  /* B5295：目录项右侧一句话摘要 */
  .toc li { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; }
  .toc .toc-desc { font-size: 9pt; color: #888; text-align: right; }
  .toc a { color: inherit; text-decoration: none; }
  .report-section { page-break-before: always; }
  .report-section:first-of-type { page-break-before: auto; }
  .fig { margin: 16px 0; text-align: center; page-break-inside: avoid; }
  .fig img { max-width: 100%; border: 1px solid var(--r-rule); }
  .fig figcaption { font-size: 9pt; color: var(--r-accent); margin-top: 6px; }
  .disclaimer { margin-top: 48px; font-size: 9pt; color: #888; border-top: 1px solid var(--r-rule); padding-top: 12px; }
  @page { size: A4; margin: 18mm 16mm; }
  @media print {
    body { background: #fff; font-size: 10.5pt; line-height: 1.8; }
    .report-page { max-width: none; padding: 0; }
    /* B5505：分页可读性——标题不落页脚、段落不成孤行 */
    h1, h2, h3, h4 { break-after: avoid; page-break-after: avoid; }
    /* B5594 —— 长表必须能跨页：旧规则给 table 加 page-break-inside:avoid，
       31 行的择日全表 / 158 字段的风水表在 A4 一页放不下，浏览器只能整表顶到下一页（或叠字）。
       现在：table 允许断页；行不许撕开；thead 每页重复表头（display: table-header-group）。 */
    table { break-inside: auto; page-break-inside: auto; }
    tr, td, th { break-inside: avoid; page-break-inside: avoid; }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    p, li { orphans: 2; widows: 2; }
    /* B5598：逐页页眉/页脚（标题 + 报告编号 + 生成时间） */
    .print-running-head, .print-running-foot {
      display: block; position: fixed; left: 0; right: 0; font-size: 8.5pt; color: #8a7a5c;
    }
    .print-running-head { top: 0; padding-bottom: 4px; border-bottom: 1px solid var(--r-rule); }
    .print-running-foot { bottom: 0; padding-top: 4px; border-top: 1px solid var(--r-rule); text-align: center; }
    .cover { padding-top: 80px; }
    /* 打印时斑马纹淡一档（纸面更干净，但仍能逐行对齐） */
    tbody tr:nth-child(even) td { background: rgba(0,0,0,0.025); }
  }`;
}

function renderCover(opts: BuildReportHtmlOptions, docId: string): string {
  const metaRows = (opts.meta ?? [])
    .map((m) => `<div><span class="k">${escapeHtml(m.label)}</span>${escapeHtml(m.value)}</div>`)
    .join('');
  return `
  <section class="cover">
    <div class="cover-rule"></div>
    <div class="cover-title">${escapeHtml(opts.title)}</div>
    <div class="cover-sub">${escapeHtml(opts.subtitle ?? CATEGORY_LABELS[opts.category])}</div>
    <div class="cover-rule"></div>
    ${metaRows ? `<div class="cover-meta">${metaRows}</div>` : ''}
    <div class="cover-id">报告编号　${escapeHtml(docId)}</div>
    ${opts.generatedAt ? `<div class="cover-time">生成时间：${escapeHtml(opts.generatedAt)}</div>` : ''}
  </section>`;
}

function renderToc(sections: ReportSectionBlock[]): string {
  // B5508：0 章时不再输出「目录」空页（打印会白白多一页）
  if (sections.length === 0) return '';
  // B5295：目录项带一句摘要（有则显示；没有则退化为只有标题，不伪造）
  // B5508：目录项可点击跳转（HTML 导出）；锚点由 renderSection 的 section id 提供
  const items = sections.map((s) => {
    const desc = s.description ? `<span class="toc-desc">${escapeHtml(s.description)}</span>` : '';
    return `<li><a href="#${escapeHtml(s.id)}"><span class="toc-title">${escapeHtml(s.title)}</span>${desc}</a></li>`;
  }).join('');
  return `<section class="toc"><h2>目录</h2><ol>${items}</ol></section>`;
}

function renderFigures(chapterNo: number, images: ReportImageBlock[] | undefined): string {
  if (!images || images.length === 0) return '';
  return images
    .map((img, i) => {
      const num = `图 ${chapterNo}-${i + 1}`;
      const cap = img.caption ? `${num}　${escapeHtml(img.caption)}` : num;
      // 仅接受 data: URI，杜绝外链，保证自包含
      const safeSrc = img.dataUrl.startsWith('data:') ? img.dataUrl : '';
      return safeSrc
        ? `<figure class="fig"><img src="${safeSrc}" alt="${escapeHtml(cap)}"/><figcaption>${cap}</figcaption></figure>`
        : `<figure class="fig"><figcaption>${cap}（图像不可用）</figcaption></figure>`;
    })
    .join('');
}

function renderSection(section: ReportSectionBlock, chapterNo: number): string {
  return `
  <section class="report-section" id="${escapeHtml(section.id)}">
    <h2>第 ${chapterNo} 章　${escapeHtml(section.title)}</h2>
    ${section.bodyHtml ?? ''}
    ${renderFigures(chapterNo, section.images)}
  </section>`;
}

/**
 * 构建完整自包含 HTML 文档字符串。
 */
export function buildSelfContainedHtml(opts: BuildReportHtmlOptions): string {
  const theme = opts.theme ?? 'ink';
  const cover = renderCover(opts, reportDocId(opts.title, opts.generatedAt));
  const toc = renderToc(opts.sections);
  const body = opts.sections
    .map((s, idx) => renderSection(s, idx + 1))
    .join('\n');
  const disclaimer = opts.disclaimer
    ? `<div class="disclaimer">${escapeHtml(opts.disclaimer)}</div>`
    : '';

  const docId = reportDocId(opts.title, opts.generatedAt);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>${escapeHtml(opts.title)} · ${escapeHtml(docId)}</title>
<style>${themeStyles(theme)}</style>
</head>
<body>
<div class="print-running-head">${escapeHtml(opts.title)}　·　${escapeHtml(docId)}</div>
<div class="print-running-foot">星命溯源命盘分析系统　·　${escapeHtml(docId)}${opts.generatedAt ? `　·　${escapeHtml(opts.generatedAt)}` : ''}</div>
<div class="report-page">
${cover}
${toc}
${body}
${disclaimer}
</div>
</body>
</html>`;
}

/**
 * 自包含性校验（供测试）：不含任何 http(s):// 外链，也不含协议相对 //cdn 外链。
 * 仅允许 data: URI、锚点 #、相对片段。
 */
export function isSelfContained(html: string): boolean {
  // 检出 src=/href= 指向 http(s) 或协议相对的外链
  const externalRef = /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i;
  // 检出 CSS 中的外链（@import url(http...) / url("http...")）
  const externalCssUrl = /url\(\s*["']?(?:https?:)?\/\//i;
  const externalImport = /@import\s+["']?(?:https?:)?\/\//i;
  return !externalRef.test(html) && !externalCssUrl.test(html) && !externalImport.test(html);
}
