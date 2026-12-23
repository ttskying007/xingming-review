/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 命盘分析报告 PDF 导出工具
 * 纯浏览器 API：window.print() + 隐藏 iframe
 */

import { pickExportRecommendations } from './export_recommendations';
import type { FullXMSYReport } from "../engine/types.ts";
import { escapeHtml } from "./escape_html.ts";
import { takeWithNote, EXPORT_FULL_CAP } from "./trunc_note.ts";   // B4571/B5597：导出全量（安全阀）
import { buildSectionBlocks } from "./report_section_content.ts";   // B5604：旧 PDF 补齐覆盖章（同源）
import { reportDocId } from "./report_html.ts";   // B5608：窗口标题带编号（打印另存文件名）
import { getSectionsByCategory } from "../components/report/v2/section_registry.ts";   // B5604
import { describeTransitOverlay, liuYaoRows, twelveGodRows, describeBorrowStar } from '../components/panels/ziwei/transit_overlay.ts';   // B4520
import { formatPatternLevel } from './display_labels';   // B5336

export interface ExportConfig {
  title: string;
  userName: string;
  birthInfo: string;
  sections: ExportSection[];
  theme: "ink" | "modern";
  report?: FullXMSYReport | null;
}

export type ExportSection =
  | "bazi"
  | "ziwei"
  | "qizheng"
  | "tieban"
  | "shaozi"
  | "huangji"
  | "qimen"
  | "liuyao"
  | "fengshui"
  | "lifecycle"
  | "crossValidation"
  | "conclusion";

export const SECTION_LABELS: Record<ExportSection, string> = {
  bazi: "八字命理分析",
  ziwei: "紫微斗数命盘",
  qizheng: "七政四余星盘",
  tieban: "铁板神数条文",
  shaozi: "邵子神数条文",
  huangji: "皇极经世卦象",
  qimen: "奇门遁甲盘",
  liuyao: "六爻卦象",
  fengshui: "风水分析报告",
  lifecycle: "百年大运流年",
  crossValidation: "多系统交叉验证",
  conclusion: "综合结论与建议",
};

const SECTION_ORDER: ExportSection[] = [
  "bazi",
  "ziwei",
  "qizheng",
  "tieban",
  "shaozi",
  "huangji",
  "qimen",
  "liuyao",
  "fengshui",
  "lifecycle",
  "crossValidation",
  "conclusion",
];

function fmtDate(date = new Date()): string {
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getScoreColor(score: number): string {
  if (score >= 70) return "#16a34a";
  if (score >= 50) return "#ca8a04";
  return "#dc2626";
}

function scoreBar(label: string, score: number, max = 100): string {
  const pct = max > 0 ? Math.max(0, Math.min(100, (score / max) * 100)) : 0;
  const color = getScoreColor((score / max) * 100);
  return `
    <div class="score-bar avoid-break">
      <span style="min-width:80px;font-size:10pt">${escapeHtml(label)}</span>
      <div class="score-bar-track"><div class="score-bar-fill" style="width:${pct.toFixed(1)}%;background:${color}"></div></div>
      <span style="min-width:50px;text-align:right;font-size:10pt;font-weight:bold">${score.toFixed(1)}</span>
    </div>
  `;
}

function emptyNote(text = "暂无可用数据"): string {
  return `<p class="empty-note">${escapeHtml(text)}</p>`;
}

function joinTags(items: unknown[] | undefined | null, max = 12): string {
  if (!items || items.length === 0) return emptyNote();
  return items
    .slice(0, max)
    .map((it) => `<span class="tag">${escapeHtml(String(it))}</span>`)
    .join("");
}

/* ═══════════════════════════════════════════════════════════════
   内联打印样式（自包含，不依赖外部 CSS）
   ═══════════════════════════════════════════════════════════════ */
function buildInlineStyles(): string {
  return `
    <style>
      @page { size: A4; margin: 18mm 16mm 22mm 16mm; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; box-sizing: border-box; }
      body { margin: 0; padding: 0; background: #fff; color: #222; }
      .report-cover { page-break-after: always; }
      .report-toc { page-break-after: always; }
      .report-section { page-break-before: always; }
      .report-section:first-of-type { page-break-before: auto; }
      .avoid-break { page-break-inside: avoid; }
      .no-print { display: none !important; }
      .page-footer { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 9pt; color: #666; border-top: 1px solid #ccc; padding-top: 6px; }
      .page-footer::after { content: "第 " counter(page) " 页"; }
      table { border-collapse: collapse; width: 100%; font-size: 10pt; margin: 10px 0; }
      th, td { border: 1px solid #666; padding: 6px 10px; text-align: left; }
      th { background-color: #f5f5f5; font-weight: bold; }
      svg { max-width: 100%; height: auto; display: block; margin: 0 auto; }

      .theme-ink { font-family: 'SimSun','STSong','Songti SC','Noto Serif CJK SC',serif; color: #222; background: #fff; line-height: 1.8; }
      .theme-ink .report-cover { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; text-align: center; padding: 40px; background: radial-gradient(circle at 20% 30%,rgba(0,0,0,0.04) 0%,transparent 40%),radial-gradient(circle at 80% 70%,rgba(0,0,0,0.03) 0%,transparent 40%); }
      .theme-ink .report-cover h1 { font-size: 28pt; font-weight: bold; letter-spacing: 6px; margin-bottom: 60px; border-bottom: 3px double #333; padding-bottom: 20px; }
      .theme-ink .report-cover .cover-meta { font-size: 13pt; line-height: 2.4; color: #444; }
      .theme-ink .report-cover .cover-seal { margin-top: 80px; width: 90px; height: 90px; border: 3px solid #8b0000; color: #8b0000; display: flex; align-items: center; justify-content: center; font-size: 11pt; font-weight: bold; border-radius: 8px; transform: rotate(-8deg); opacity: 0.85; }
      .theme-ink .section-title { border-bottom: 2px solid #333; font-size: 18pt; padding-bottom: 8px; margin-top: 0; margin-bottom: 18px; color: #111; }
      .theme-ink .section-subtitle { font-size: 13pt; font-weight: bold; color: #333; margin-top: 18px; margin-bottom: 8px; border-left: 4px solid #555; padding-left: 10px; }
      .theme-ink .content { font-size: 11pt; line-height: 1.8; color: #222; }
      .theme-ink .toc-list { list-style: none; padding: 0; margin: 0; font-size: 12pt; }
      .theme-ink .toc-list li { display: flex; justify-content: space-between; border-bottom: 1px dotted #aaa; padding: 8px 0; }
      .theme-ink .toc-list li span:first-child { flex: 1; }
      .theme-ink .toc-list li span:last-child { min-width: 40px; text-align: right; }
      .theme-ink .tag { display: inline-block; padding: 2px 8px; border: 1px solid #666; border-radius: 3px; font-size: 10pt; margin-right: 6px; margin-bottom: 6px; }
      .theme-ink .info-box { border: 1px solid #999; background: #fafafa; padding: 12px; margin: 12px 0; border-radius: 4px; }
      .theme-ink .score-bar { display: flex; align-items: center; gap: 8px; margin: 6px 0; }
      .theme-ink .score-bar-track { flex: 1; height: 10px; background: #eee; border: 1px solid #ccc; border-radius: 5px; overflow: hidden; }
      .theme-ink .score-bar-fill { height: 100%; background: #333; }

      .theme-modern { font-family: 'PingFang SC','Microsoft YaHei','Helvetica Neue',Arial,sans-serif; color: #1f2937; background: #fff; line-height: 1.7; }
      .theme-modern .report-cover { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; text-align: center; padding: 40px; background: linear-gradient(135deg,#f8fafc 0%,#e2e8f0 100%); }
      .theme-modern .report-cover h1 { font-size: 30pt; font-weight: 800; color: #0f172a; margin-bottom: 50px; letter-spacing: 2px; }
      .theme-modern .report-cover .cover-meta { font-size: 12pt; line-height: 2.2; color: #475569; }
      .theme-modern .report-cover .cover-badge { margin-top: 70px; padding: 12px 28px; background: #0f172a; color: #fff; font-size: 10pt; border-radius: 999px; }
      .theme-modern .section-title { font-size: 18pt; font-weight: 700; color: #0f172a; border-bottom: 3px solid #3b82f6; padding-bottom: 8px; margin-top: 0; margin-bottom: 18px; }
      .theme-modern .section-subtitle { font-size: 13pt; font-weight: 600; color: #334155; margin-top: 18px; margin-bottom: 8px; padding-left: 10px; border-left: 4px solid #3b82f6; }
      .theme-modern .content { font-size: 11pt; line-height: 1.7; color: #334155; }
      .theme-modern .toc-list { list-style: none; padding: 0; margin: 0; font-size: 12pt; }
      .theme-modern .toc-list li { display: flex; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding: 10px 0; }
      .theme-modern .toc-list li span:first-child { flex: 1; }
      .theme-modern .toc-list li span:last-child { min-width: 40px; text-align: right; color: #64748b; }
      .theme-modern .tag { display: inline-block; padding: 3px 10px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; border-radius: 999px; font-size: 10pt; margin-right: 6px; margin-bottom: 6px; }
      .theme-modern .info-box { border: 1px solid #e2e8f0; background: #f8fafc; padding: 12px; margin: 12px 0; border-radius: 8px; }
      .theme-modern .score-bar { display: flex; align-items: center; gap: 8px; margin: 6px 0; }
      .theme-modern .score-bar-track { flex: 1; height: 10px; background: #e2e8f0; border-radius: 5px; overflow: hidden; }
      .theme-modern .score-bar-fill { height: 100%; background: #3b82f6; }

      .empty-note { color: #888; font-style: italic; font-size: 10pt; }
      .text-center { text-align: center; }
      .mt-2 { margin-top: 12px; }
      .mb-1 { margin-bottom: 6px; }
    </style>
  `;
}

/* ═══════════════════════════════════════════════════════════════
   数据提取辅助
   ═══════════════════════════════════════════════════════════════ */
function getBaziTable(report: FullXMSYReport | null | undefined): string {
  const bazi = report?.astrometricData?.bazi;
  if (!bazi) return emptyNote("八字排盘数据不可用");
  /** B4571：神煞每柱只列 5 条 —— 截断要写出总数（此前无声截断，用户以为该柱只有 5 个神煞） */
  const shenshaCell = (arr?: Array<{ name?: string } | string>) => {
    const { list, note } = takeWithNote(arr as unknown[], EXPORT_FULL_CAP);
    const text = list.map((x) => (typeof x === 'string' ? x : String((x as { name?: string })?.name ?? ''))).filter(Boolean).join('、');
    return (text || '—') + note;
  };
  const rows = [
    ["年柱", bazi.year.gan, bazi.year.zhi, bazi.year.nayin, shenshaCell(bazi.year.shensha as never)],
    ["月柱", bazi.month.gan, bazi.month.zhi, bazi.month.nayin, shenshaCell(bazi.month.shensha as never)],
    ["日柱", bazi.day.gan, bazi.day.zhi, bazi.day.nayin, shenshaCell(bazi.day.shensha as never)],
    ["时柱", bazi.hour.gan, bazi.hour.zhi, bazi.hour.nayin, shenshaCell(bazi.hour.shensha as never)],
  ];
  return `
    <table>
      <thead><tr><th>柱</th><th>天干</th><th>地支</th><th>纳音</th><th>神煞</th></tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}
      </tbody>
    </table>
  `;
}

function getBaziWuxing(report: FullXMSYReport | null | undefined): string {
  const scoring = report?.baziScoring;
  if (!scoring) return emptyNote("五行数据不可用");
  const forces = scoring.tenGodScores || {};
  const entries = Object.entries(forces) as [string, number][];
  if (entries.length === 0) return emptyNote("十神力量数据暂无");
  const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
  return `
    <table>
      <thead><tr><th>十神</th><th>力量</th><th>占比</th></tr></thead>
      <tbody>
        ${entries.map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${v.toFixed(1)}</td><td>${((v / total) * 100).toFixed(1)}%</td></tr>`).join("")}
      </tbody>
    </table>
  `;
}

function getBaziDayunSummary(report: FullXMSYReport | null | undefined): string {
  const scoring = report?.baziScoring;
  if (!scoring || !scoring.dayunScores || scoring.dayunScores.length === 0) {
    return emptyNote("大运数据暂无");
  }
  return `
    <table>
      <thead><tr><th>大运</th><th>起岁</th><th>评分</th></tr></thead>
      <tbody>
        ${scoring.dayunScores.map((d: { dayunName?: string; startAge?: number; score?: number }) => `
          <tr>
            <td>${escapeHtml(d.dayunName || "—")}</td>
            <td>${d.startAge ?? "—"}</td>
            <td>${d.score?.toFixed(1) ?? "—"}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function getZiweiChartSVG(report: FullXMSYReport | null | undefined): string {
  const chart = report?.ziweiChart;
  if (!chart || !chart.palaces || chart.palaces.length === 0) {
    return emptyNote("紫微斗数命盘数据不可用");
  }
  const palaceNames = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
  const size = 720;
  const cellW = size / 4;
  const cellH = size / 4;
  let svg = `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg" style="max-width:680px">`;
  svg += `<rect width="${size}" height="${size}" fill="none" stroke="#333" stroke-width="2"/>`;
  // 外圈12宫格
  const positions = [
    [1, 3], [0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3],
  ];
  for (let i = 0; i < 12; i++) {
    const [row, col] = positions[i];
    const x = col * cellW;
    const y = row * cellH;
    svg += `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" fill="none" stroke="#999" stroke-width="1"/>`;
    const p = chart.palaces[i];
    const stars = p?.mainStars?.slice(0, 3).join(" ") || "";
    svg += `<text x="${x + 4}" y="${y + 14}" font-size="9" fill="#666">${palaceNames[i]}</text>`;
    svg += `<text x="${x + cellW / 2}" y="${y + cellH / 2 + 4}" text-anchor="middle" font-size="10" font-weight="bold">${escapeHtml(stars)}</text>`;
  }
  // 中心信息
  const cx = cellW; const cy = cellH; const cw = cellW * 2; const ch = cellH * 2;
  svg += `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="#fafafa" stroke="#333" stroke-width="1.5"/>`;
  svg += `<text x="${cx + cw / 2}" y="${cy + ch / 2 - 10}" text-anchor="middle" font-size="14" font-weight="bold">紫微斗数</text>`;
  svg += `<text x="${cx + cw / 2}" y="${cy + ch / 2 + 14}" text-anchor="middle" font-size="11">${escapeHtml(report?.inputData?.birthDateTime || "")}</text>`;
  svg += `</svg>`;
  return svg;
}

/**
 * B4520 —— PDF 导出补「流年叠宫 / 流曜 / 十二神 / 借星 / 分构成」。
 *
 * 由来：B4502/B4512 把这几块补到了**面板**与**报告模式**，但最常用的 **PDF 导出**里一块都没有 ——
 * 用户说"展示不够"时，导出的那份 PDF 同样是"看不到"。
 * 取值复用面板纯函数 `panels/ziwei/transit_overlay`（不写第二套，B3858）；分构成读 `ziweiChart.scoreBreakdown`
 * （B4518c：引擎随报告透出，导出侧**零引擎依赖**，`b3006` 的约束）。
 */
/**
 * B4521 —— PDF 导出补「三元年命（禄元/命元/身元）」。
 * 面板（B4502 `SanyuanSection`）与报告模式（B4512）都有，PDF 没有 ⇒ 三个面不一致。
 * 读 `astrometricData.bazi.sanyuan`（引擎产出，不重算）；`resolved === false` 写「未判定」。
 */
function getSanyuanTable(report: FullXMSYReport | null | undefined): string {
  const sy = (report as unknown as {
    astrometricData?: { bazi?: { sanyuan?: {
      tianganLu?: { element?: string; state?: string; analysis?: string };
      dizhiMing?: { element?: string; state?: string; analysis?: string };
      nayinShen?: { element?: string; state?: string; analysis?: string };
      comparison?: string; overallScore?: number; resolved?: boolean;
    } } };
  } | null | undefined)?.astrometricData?.bazi?.sanyuan;
  if (!sy) return '';
  const rows: Array<[string, { element?: string; state?: string; analysis?: string } | undefined]> = [
    ['禄元（天干）', sy.tianganLu],
    ['命元（地支）', sy.dizhiMing],
    ['身元（纳音）', sy.nayinShen],
  ];
  return `<h4 class="section-subtitle">三元年命（禄元 / 命元 / 身元）</h4>`
    + `<table class="data-table"><thead><tr><th>元</th><th>五行</th><th>状态</th><th>说明</th></tr></thead><tbody>`
    + rows.map(([label, v]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(v?.element ?? '—')}</td>`
      + `<td>${escapeHtml(v?.state ?? '—')}</td><td>${escapeHtml(v?.analysis ?? '')}</td></tr>`).join('')
    + `</tbody></table>`
    + (sy.comparison ? `<p>${escapeHtml(sy.comparison)}</p>` : '')
    + `<p>综合：${sy.resolved === false ? '未判定' : `${sy.overallScore ?? '—'} 分`}</p>`;
}

function getZiweiTransitTables(report: FullXMSYReport | null | undefined): string {
  const r = report as unknown as {
    ziweiChart?: { palaces?: Array<{ name?: string; dizhi?: string }>; borrowStarResult?: unknown; scoreBreakdown?: { weightedScores?: Array<{ name: string; score: number; weight: number; contribution: number }> } };
    ziweiTransit?: Record<string, unknown>;
  } | null | undefined;
  const z = r?.ziweiChart;
  const t = r?.ziweiTransit;
  if (!z && !t) return '';
  const palaces = (z?.palaces ?? []).map((p, i) => ({ index: i, name: p.name, dizhi: p.dizhi }));
  const out: string[] = [];

  const rowOf = (label: string, o: ReturnType<typeof describeTransitOverlay>) => {
    if (!o) return null;
    return `<tr><td>${label}</td><td>${escapeHtml(o.layers.map((l) => `${l.label}·${l.palaceName}`).join(' → '))}</td>`
      + `<td>${escapeHtml([...o.chips.main, ...o.chips.aux].join('、') || '空宫')}</td>`
      + `<td>${escapeHtml([...o.chips.sha, ...o.chips.sihua].join('、') || '—')}</td></tr>`;
  };
  const rows = [
    rowOf('流年', describeTransitOverlay(t?.liunianOverlay as never, palaces)),
    rowOf('流月', describeTransitOverlay(t?.liuyueOverlay as never, palaces)),
  ].filter(Boolean) as string[];
  if (rows.length) {
    out.push('<h4 class="section-subtitle">流年/流月叠宫（本命 → 大限 → 流年）</h4>');
    out.push(`<table class="data-table"><thead><tr><th>层级</th><th>三盘落宫</th><th>主辅星</th><th>煞/四化</th></tr></thead><tbody>${rows.join('')}</tbody></table>`);
  }

  const liuyao = liuYaoRows(t?.liunianLiuYao as Record<string, number> | undefined, palaces);
  if (liuyao.length) {
    out.push('<h4 class="section-subtitle">流曜落宫（流年）</h4>');
    out.push(`<table class="data-table"><thead><tr><th>流曜</th><th>落宫</th></tr></thead><tbody>`
      + liuyao.map((x) => `<tr><td>${escapeHtml(x.label)}</td><td>${escapeHtml(x.palace)}</td></tr>`).join('')
      + '</tbody></table>');
  }

  const gods = twelveGodRows(t, palaces);
  if (gods.length) {
    out.push('<h4 class="section-subtitle">流年十二神落宫</h4>');
    out.push(`<table class="data-table"><thead><tr><th>组</th><th>落宫（神@宫）</th></tr></thead><tbody>`
      + gods.map((g) => `<tr><td>${escapeHtml(g.label)}</td><td>${escapeHtml(g.rows.map((x) => `${x.god}@${x.palace}`).join('、'))}</td></tr>`).join('')
      + '</tbody></table>');
  }

  const borrow = describeBorrowStar(z?.borrowStarResult);
  if (borrow && borrow.emptyPalaceCount > 0) {
    out.push('<h4 class="section-subtitle">借星安宫（空宫借对宫）</h4>');
    out.push(`<table class="data-table"><thead><tr><th>空宫</th><th>借自</th><th>借入星曜（折减）</th></tr></thead><tbody>`
      + borrow.list.map((b) => `<tr><td>${escapeHtml(b.palaceName)}</td><td>${escapeHtml(b.duigongName)}</td><td>${escapeHtml(b.stars.map((s) => `${s.name}${s.powerRatio != null ? `（${Math.round(s.powerRatio * 100)}%）` : ''}`).join('、') || '—')}</td></tr>`).join('')
      + '</tbody></table>');
  }

  /**
   * B4534 —— PDF 也要有**小限**（前 12 岁示范；面板只显示当前一岁）。
   */
  const xiaoxian = (report as unknown as { ziweiXiaoxian?: Record<string, { age?: number; palaceName?: string; mainStars?: string[]; evilStars?: string[] }> })?.ziweiXiaoxian;
  if (xiaoxian) {
    const sorted = Object.values(xiaoxian).filter((x) => typeof x?.age === 'number').sort((a, b) => (a.age ?? 0) - (b.age ?? 0));
    const { list, note: xiaoxianNote } = takeWithNote(sorted, EXPORT_FULL_CAP);
    if (list.length) {
      out.push(`<h4 class="section-subtitle">小限（虚岁前 12）${xiaoxianNote}</h4>`);
      out.push(`<table class="data-table"><thead><tr><th>虚岁</th><th>宫位</th><th>主星</th><th>煞星</th></tr></thead><tbody>`
        + list.map((x) => `<tr><td>${x.age ?? '—'}</td><td>${escapeHtml(String(x.palaceName ?? '—'))}</td>`
          + `<td>${escapeHtml((x.mainStars ?? []).join('、') || '空宫')}</td>`
          + `<td>${escapeHtml((x.evilStars ?? []).join('、') || '—')}</td></tr>`).join('')
        + '</tbody></table>');
    }
  }

  /**
   * B4531 —— PDF 也要有**紫微格局**（`ziweiPatterns`：名称/等级/成破/取象）。
   */
  const patterns = (report as unknown as { ziweiPatterns?: Array<{ name?: string; level?: string; description?: string; broken?: boolean; breakReason?: string }> })?.ziweiPatterns ?? [];
  if (patterns.length) {
    /** B4571：格局列表可能 >12，截断要写出总数 */
    const __pat = takeWithNote(patterns, EXPORT_FULL_CAP);
    out.push(`<h4 class="section-subtitle">紫微格局${__pat.note}</h4>`);
    out.push(`<table class="data-table"><thead><tr><th>格局</th><th>等级</th><th>成/破</th><th>取象</th></tr></thead><tbody>`
      + __pat.list.map((p) => `<tr><td>${escapeHtml(String(p.name ?? '—'))}</td>`
        + `<td>${escapeHtml(formatPatternLevel(p.level))}</td>`
        + `<td>${p.broken ? `破（${escapeHtml(String(p.breakReason ?? '').slice(0, 40))}）` : '成'}</td>`
        + `<td>${escapeHtml(String(p.description ?? '').slice(0, 60))}</td></tr>`).join('')
      + '</tbody></table>');
  }

  /**
   * B4530 —— PDF 也要有**大限详批**（前 6 段；面板 12 段）。与报告模式同源字段，不重算。
   */
  const dayuns = (report as unknown as { ziweiDayunReports?: Array<{ daxianPalace?: string; daxianBranch?: string; startAge?: number; endAge?: number; score?: number; summary?: string }> })?.ziweiDayunReports ?? [];
  if (dayuns.length) {
    // B4624：紫微 12 个大限全出（原前 6，用户要"展示完整"；6 行不过一页）
    const __dy = takeWithNote(dayuns, EXPORT_FULL_CAP);
    out.push(`<h4 class="section-subtitle">大限详批${__dy.note}</h4>`);
    out.push(`<table class="data-table"><thead><tr><th>大限</th><th>宫位</th><th>分数</th><th>摘要</th></tr></thead><tbody>`
      + __dy.list.map((d) => `<tr><td>${d.startAge ?? '—'}–${d.endAge ?? '—'}岁</td>`
        + `<td>${escapeHtml(`${d.daxianPalace ?? '—'}${d.daxianBranch ? `（${d.daxianBranch}）` : ''}`)}</td>`
        + `<td>${d.score ?? '—'}</td><td>${escapeHtml(String(d.summary ?? '').slice(0, 80))}</td></tr>`).join('')
      + '</tbody></table>');
  }

  const ws = z?.scoreBreakdown?.weightedScores;
  if (ws?.length) {
    out.push('<h4 class="section-subtitle">综合分构成</h4>');
    out.push(`<table class="data-table"><thead><tr><th>宫位</th><th>得分</th><th>权重</th><th>贡献</th></tr></thead><tbody>`
      + ws.map((w) => `<tr><td>${escapeHtml(w.name)}</td><td>${Math.round(w.score)}</td><td>${Math.round(w.weight * 100)}%</td><td>${Math.round(w.contribution)}</td></tr>`).join('')
      + '</tbody></table>');
  }

  return out.join(String.fromCharCode(10));
}


function getZiweiSummary(report: FullXMSYReport | null | undefined): string {
  const chart = report?.ziweiChart;
  if (!chart) return emptyNote("紫微斗数数据暂无");
  const mingGong = chart.palaces?.[chart.mingGong];
  const shenGong = chart.palaces?.[chart.shenGong];
  let html = `<div class="info-box avoid-break">`;
  html += `<strong>命宫：</strong>${escapeHtml(mingGong?.mainStars?.join("、") || "—")}<br/>`;
  html += `<strong>身宫：</strong>${escapeHtml(shenGong?.mainStars?.join("、") || "—")}<br/>`;
  html += `<strong>五行局：</strong>${escapeHtml(String(chart.wuxingJu || "—"))}`;
  html += `</div>`;
  return html;
}

function getQizhengSummary(report: FullXMSYReport | null | undefined): string {
  const astro = report?.astrometricData;
  if (!astro) return emptyNote("七政四余数据暂无");
  const mingDu = astro.mingDuRuler;
  let html = `<div class="info-box avoid-break">`;
  html += `<strong>命度主：</strong>${escapeHtml(mingDu || "—")}<br/>`;
  html += `<strong>命宫主：</strong>${escapeHtml(astro.mingGongRuler || "—")}`;
  html += `</div>`;
  /**
   * B4526 —— PDF 也要写「恩用仇难」的**逐星依据**（B4515 只到了面板与报告模式）。
   * 读 `astrometricData.ennYongChouNan.basis`（引擎派生，不重算）。
   */
  /**
   * B4533 —— PDF 也要有**星曜力量**（报告模式早有「星曜力量」表，PDF 只有命度主/命宫主两行）。
   * 读 `starPowers`（引擎派生：亮度/昼夜/季节/宫位/逆行合力），不重算。
   */
  /**
   * B4586 —— 七政**限运神煞**（22 条判据的报告级出口；此前只有面板有）。
   * 只列有注记的大限，每大限最多 6 条（`total` 给真实条数）。
   */
  /** B4632 —— 七政近 10 年流年（导出此前没有；面板在「流年详批」） */
  const ry = (report as unknown as { qizhengRecentYears?: Array<{ year: number; ganZhi: string; xiaoxianBranch?: string; limitPalace: string; score: number; shenshaNames: string[]; shenshaCount: number }> })?.qizhengRecentYears;
  if (Array.isArray(ry) && ry.length) {
    html += `<h4 class="section-subtitle">七政流年（近 ${ry.length} 年）</h4>`;
    html += '<table class="data-table"><thead><tr><th>年</th><th>干支</th><th>小限</th><th>大限宫</th><th>分</th><th>神煞</th></tr></thead><tbody>';
    for (const y of ry) {
      html += `<tr><td>${y.year}</td><td>${escapeHtml(y.ganZhi)}</td><td>${y.xiaoxianBranch ? '小限' + escapeHtml(y.xiaoxianBranch) : '—'}</td>`
        + `<td>${escapeHtml(y.limitPalace)}</td><td>${y.score}</td>`
        + `<td>${escapeHtml(y.shenshaNames.join('、') || '—')}${y.shenshaCount > y.shenshaNames.length ? `（共 ${y.shenshaCount}）` : ''}</td></tr>`;
    }
    html += '</tbody></table>';
  }

  /**
   * B4859 —— 七政**限运体用**（报告模式 `ZiweiQizhengSection` 早有卡片，**PDF 一直没有**）。
   *
   * 读报告已有的 `limitTiyong`（`processor` 算好的 `LimitTiyong[]`），不重算。
   * 列：大限 / 分 / 体用 / 限宫主 / 命度主 / 总论（截 40 字）。
   * 截断规则同 B4571：**写出总数**（`共 N 步，列前 8`）。
   *
   * 注：同名的 `generateLimitReport()` 是 **ASCII 文本版**（`═` 边框 + 缩进），
   * PDF 用表格比文本块更合适 ⇒ 那边不接线（B4859 一并标 `@unwired`）。
   */
  const lt = (report as unknown as { limitTiyong?: Array<{ limitPalace: string; score: number; relation: string; limitRuler: string; mingduRuler: string; analysis?: { overall?: string } }> })?.limitTiyong;
  if (Array.isArray(lt) && lt.length) {
    const shown = takeWithNote(lt, EXPORT_FULL_CAP);
    const avg = Math.round(lt.reduce((a, b) => a + (Number(b.score) || 0), 0) / lt.length);
    const best = lt.reduce((a, b) => ((Number(a.score) || 0) >= (Number(b.score) || 0) ? a : b));
    const worst = lt.reduce((a, b) => ((Number(a.score) || 0) <= (Number(b.score) || 0) ? a : b));
    html += `<h4 class="section-subtitle">限运体用（${lt.length} 步大限${shown.note ? shown.note.replace(/^（共 \d+，/, '，').replace(/）$/, '') : ''}）</h4>`;
    html += '<table class="data-table"><thead><tr><th>大限</th><th>分</th><th>体用</th><th>限宫主</th><th>命度主</th><th>总论</th></tr></thead><tbody>';
    for (const x of shown.list) {
      const ov = String(x.analysis?.overall ?? '');
      html += `<tr><td>${escapeHtml(x.limitPalace)}</td><td>${Number(x.score) || 0}</td>`
        + `<td>${escapeHtml(x.relation)}</td><td>${escapeHtml(x.limitRuler)}</td>`
        + `<td>${escapeHtml(x.mingduRuler)}</td>`
        + `<td>${escapeHtml(ov.length > 40 ? `${ov.slice(0, 40)}…` : ov)}</td></tr>`;
    }
    html += '</tbody></table>';
    html += `<div class="info-box avoid-break">`
      + `<strong>一生限运：</strong>均分 ${avg} ｜ 最佳 ${escapeHtml(best.limitPalace)}（${Number(best.score) || 0}）`
      + ` ｜ 最需留意 ${escapeHtml(worst.limitPalace)}（${Number(worst.score) || 0}）</div>`;
  }

  const xl = (report as unknown as { qizhengXianShensha?: { steps: Array<{ startYear: number; endYear: number; ganzhi: string; palace: string; notes: Array<{ rule: string; verdict: string; quote: string }>; total: number }>; stepsWithNotes: number; totalSteps: number; totalNotes: number } })?.qizhengXianShensha;
  if (xl && xl.stepsWithNotes > 0) {
    /** 只列前 8 个有注记的大限 —— 截断必须写出总数（B4571 口径） */
    const __xl = takeWithNote(xl.steps.filter((st) => st.total > 0), EXPORT_FULL_CAP);
    const rows = __xl.list;
    html += `<h4 class="section-subtitle">限运神煞（${xl.stepsWithNotes}/${xl.totalSteps} 个大限有注 · 共 ${xl.totalNotes} 条）${__xl.note}</h4>`;
    html += `<table class="data-table"><thead><tr><th>大限</th><th>宫位</th><th>神煞</th><th>判语</th></tr></thead><tbody>`;
    for (const st of rows) {
      html += `<tr><td>${st.startYear}–${st.endYear}（${escapeHtml(st.ganzhi)}）</td><td>${escapeHtml(st.palace)}</td>`
        + `<td>${escapeHtml(st.notes.map((n) => n.rule).join('、'))}${st.total > st.notes.length ? `（共 ${st.total} 条）` : ''}</td>`
        + `<td>${escapeHtml(st.notes.map((n) => n.verdict).join('；'))}</td></tr>`;
    }
    html += `</tbody></table>`;
  }

  const powers = (report as unknown as { starPowers?: Record<string, { totalPower?: number; breakdown?: string }> })?.starPowers;
  if (powers && typeof powers === 'object') {
    /** B4571：星曜力量只列前 11，截断要写出总数 */
    const __pw = takeWithNote(Object.entries(powers), EXPORT_FULL_CAP);
    const rows = __pw.list;
    if (rows.length) {
      html += `<h4 class="section-subtitle">星曜力量${__pw.note}</h4>`;
      html += `<table class="data-table"><thead><tr><th>星曜</th><th>力量</th><th>构成</th></tr></thead><tbody>`;
      for (const [star, p] of rows) {
        html += `<tr><td>${escapeHtml(star)}</td><td>${escapeHtml(String(p?.totalPower ?? '—'))}</td>`
          + `<td>${escapeHtml(String(p?.breakdown ?? ''))}</td></tr>`;
      }
      html += `</tbody></table>`;
    }
  }

  const eycn = (astro as unknown as { ennYongChouNan?: { tiStar?: string; tiElement?: string; basis?: Array<{ star: string; element: string; role: string; reason: string }> } }).ennYongChouNan;
  if (eycn?.basis?.length) {
    html += `<h4 class="section-subtitle">恩用仇难（体用宾主）</h4>`;
    html += `<p>体星：${escapeHtml(eycn.tiStar ?? '—')}（五行 ${escapeHtml(eycn.tiElement ?? '—')}）</p>`;
    html += `<table class="data-table"><thead><tr><th>角色</th><th>星曜</th><th>五行</th><th>依据</th></tr></thead><tbody>`;
    for (const b of eycn.basis) {
      html += `<tr><td>${escapeHtml(b.role)}</td><td>${escapeHtml(b.star)}</td><td>${escapeHtml(b.element)}</td><td>${escapeHtml(b.reason)}</td></tr>`;
    }
    html += `</tbody></table>`;
  }
  return html;
}

function getTiebanSummary(report: FullXMSYReport | null | undefined): string {
  const tb = report?.tiebanResult;
  if (!tb) return emptyNote("铁板神数数据暂无");
  const clauses = tb.clauses || [];
  let html = `<div class="info-box avoid-break">`;
  html += `<strong>太玄总数：</strong>${tb.taixuanTotal ?? "—"}<br/>`;
  html += `<strong>先天卦：</strong>${escapeHtml(tb.xiantianGua || "—")}<br/>`;
  html += `<strong>后天卦：</strong>${escapeHtml(tb.houtianGua || "—")}<br/>`;
  html += `<strong>条文数：</strong>${clauses.length}`;
  html += `</div>`;
  if (clauses.length > 0) {
    /** B4572：只列前 15 条时必须写出总数 */
    const __cl = takeWithNote(clauses, EXPORT_FULL_CAP);
    html += `<div class="note-line">条文列表${__cl.note}</div>`;
    html += `<table><thead><tr><th>ID</th><th>条文</th></tr></thead><tbody>`;
    html += __cl.list.map((c: { id: number; clause: string }) => `<tr><td>${c.id}</td><td>${escapeHtml(c.clause)}</td></tr>`).join("");
    html += `</tbody></table>`;
  }
  return html;
}

function getShaoziSummary(report: FullXMSYReport | null | undefined): string {
  const sz = report?.shaoziResult;
  if (!sz) return emptyNote("邵子神数数据暂无");
  const clauses = sz.clauses || [];
  let html = `<div class="info-box avoid-break">`;
  html += `<strong>先天卦：</strong>${escapeHtml(sz.xiantianMingGua?.upper || "")}${escapeHtml(sz.xiantianMingGua?.lower || "—")}<br/>`;
  html += `<strong>后天卦：</strong>${escapeHtml(sz.houtianMingGua?.upper || "")}${escapeHtml(sz.houtianMingGua?.lower || "—")}<br/>`;
  html += `<strong>条文数：</strong>${clauses.length}`;
  html += `</div>`;
  if (clauses.length > 0) {
    /** B4572：邵子条文同样只列前 15 条，必须写出总数 */
    const __sz = takeWithNote(clauses, EXPORT_FULL_CAP);
    html += `<div class="note-line">条文列表${__sz.note}</div>`;
    html += `<table><thead><tr><th>ID</th><th>条文</th></tr></thead><tbody>`;
    html += __sz.list.map((c: { id: number; clause: string }) => `<tr><td>${c.id}</td><td>${escapeHtml(c.clause)}</td></tr>`).join("");
    html += `</tbody></table>`;
  }
  return html;
}

function getHuangjiSummary(report: FullXMSYReport | null | undefined): string {
  const hj = report?.huangjiResult;
  if (!hj) return emptyNote("皇极经世数据暂无");
  let html = `<div class="info-box avoid-break">`;
  html += `<strong>本命卦：</strong>${escapeHtml(hj.natalGua || "—")}<br/>`;
  html += `<strong>值年卦：</strong>${escapeHtml(hj.annualGua || "—")}`;
  html += `</div>`;
  if (hj.yearlyScores && hj.yearlyScores.length > 0) {
    html += `<h4 class="section-subtitle">近年卦气分</h4>`;
    html += `<table><thead><tr><th>年份</th><th>卦气分</th></tr></thead><tbody>`;
    /** B4572：皇极流年只列前 10 年，必须写出总数 */
    const __hj = takeWithNote(hj.yearlyScores, EXPORT_FULL_CAP);
    html += `<div class="note-line">流年评分${__hj.note}</div>`;
    html += __hj.list.map((ys: { year: number; finalScore: number }) => `<tr><td>${ys.year}</td><td>${ys.finalScore.toFixed(1)}</td></tr>`).join("");
    html += `</tbody></table>`;
  }
  return html;
}

/**
 * B5323 —— 旧版打印预览的奇门/六爻此前是**硬编码占位**（"需单独起局/手动摇卦"），
 * 而聚合报告里 `qimenChart` / `liuyaoChart`（出生时刻）一直有值 ⇒ 预览说"没数据"。
 * 这里按现代导出同口径搬运，缺数据才写"本次未产出"。
 */
function getQimenSummary(report?: FullXMSYReport | null): string {
  const q = report?.qimenChart;
  if (!q) return emptyNote("本次分析未产出奇门盘（需完成排盘后生成）。");
  const kv: Array<[string, string]> = [
    ['局', `${q.juType === 'yang' ? '阳遁' : '阴遁'} ${q.juNumber} 局 · ${q.yuanType}`],
    ['节气', q.solarTerm],
    ['旬首', q.xunShou],
    ['值符', q.zhiFu],
    ['值使', q.zhiShi],
    ['空亡', (q.kongWang ?? []).join('、') || '—'],
    ['马星', q.maXing],
  ];
  let html = `<div class="info-box avoid-break">` + kv.map(([k, v]) => `<strong>${k}：</strong>${escapeHtml(String(v))}`).join('<br/>') + `</div>`;
  html += `<table class="data-table"><thead><tr><th>宫</th><th>天盘星</th><th>天盘奇</th><th>地盘奇</th><th>门</th><th>神</th></tr></thead><tbody>`;
  (q.tianPan ?? []).forEach((cell, i) => {
    html += `<tr><td>${escapeHtml(cell.palace)}</td><td>${escapeHtml(cell.tianPanStar ?? '—')}</td>`
      + `<td>${escapeHtml(cell.tianPanQi ?? '—')}</td><td>${escapeHtml(q.diPan?.[i]?.diPanQi ?? '—')}</td>`
      + `<td>${escapeHtml(q.renPan?.[i]?.door ?? '—')}</td><td>${escapeHtml(q.shenPan?.[i]?.god ?? '—')}</td></tr>`;
  });
  return html + `</tbody></table>`;
}

function getLiuyaoSummary(report?: FullXMSYReport | null): string {
  const ly = report?.liuyaoChart;
  if (!ly) return emptyNote("本次分析未产出六爻盘（需完成时间起卦后生成）。");
  const pos = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
  const kv: Array<[string, string]> = [
    ['本卦', ly.hexagram?.name ?? '—'],
    ['变卦', ly.bianHexagram?.name ?? '无动爻'],
    ['卦宫', ly.guaGong],
    ['世爻', pos[ly.shiYao] ?? `第${ly.shiYao + 1}爻`],
    ['应爻', pos[ly.yingYao] ?? `第${ly.yingYao + 1}爻`],
    ['日辰', `${ly.dayGan}${ly.dayBranch}`],
    ['月建', ly.monthBranch],
  ];
  let html = `<div class="info-box avoid-break">` + kv.map(([k, v]) => `<strong>${k}：</strong>${escapeHtml(String(v))}`).join('<br/>') + `</div>`;
  html += `<table class="data-table"><thead><tr><th>爻位</th><th>地支</th><th>六亲</th><th>六神</th><th>动静</th><th>世应</th><th>状态</th></tr></thead><tbody>`;
  (ly.yaoLines ?? []).forEach((y, i) => {
    html += `<tr><td>${pos[i] ?? `${i + 1}爻`}</td><td>${escapeHtml(y.diZhi)}</td><td>${escapeHtml(y.liuQin)}</td>`
      + `<td>${escapeHtml(y.liuShen)}</td><td>${y.isDong ? '动' : '静'}</td>`
      + `<td>${y.isShiYao ? '世' : y.isYingYao ? '应' : ''}</td>`
      + `<td>${[y.isKongWang ? '空亡' : '', y.isYuePo ? '月破' : '', y.isRiChong ? '日冲' : ''].filter(Boolean).join('/') || '—'}</td></tr>`;
  });
  html += `</tbody></table>`;
  if (ly.summary) html += `<p>${escapeHtml(ly.summary)}</p>`;
  return html;
}

function getFengshuiSummary(report: FullXMSYReport | null | undefined): string {
  const fs = report?.fengshuiResult;
  if (!fs?.yangReport) {
    return emptyNote("风水分析数据不可用（需提供坐向参数后生成）。");
  }
  const yang = fs.yangReport;
  const overallScore = yang.overallScore;
  const results = yang.results || [];

  let html = "";
  if (typeof overallScore === "number") {
    html += `
      <div class="info-box avoid-break">
        <strong>综合风水评分：</strong>${overallScore.toFixed(1)} / 100
      </div>
    `;
  }

  if (results.length > 0) {
    /** B4572：流派可能 >6，截断要写出总数 */
    const __sch = takeWithNote(results, EXPORT_FULL_CAP);
    html += `<h4 class="section-subtitle">流派分析摘要${__sch.note}</h4>`;
    html += `<table><thead><tr><th>流派</th><th>评分</th><th>吉方</th><th>凶方</th></tr></thead><tbody>`;
    html += __sch.list
      .map(
        (r) => `
        <tr>
          <td>${escapeHtml(r.schoolName || r.school)}</td>
          <td>${r.score.toFixed(1)}</td>
          <td>${escapeHtml((r.auspicious || []).join("、") || "—")}</td>
          <td>${escapeHtml((r.inauspicious || []).join("、") || "—")}</td>
        </tr>
      `,
      )
      .join("");
    html += `</tbody></table>`;

    // 建议汇总
    const allRecommendations = results.flatMap((r) => r.recommendations || []);
    if (allRecommendations.length > 0) {
      html += `<h4 class="section-subtitle">综合建议</h4>`;
      html += `<div class="info-box">`;
      /**
       * B4746 —— **逐条导出**（上限 40 仅作安全阀）。旧实现 `.slice(0, 8)` 会静默丢掉
       * 真实报告里的后 6 条（地形类型/坐向、范围不足提示、砂手不足、坐向五行相克…），
       * 而面板是全量的 ⇒ 同一份分析导出与面板不一致。截断时必须明写"还有几条"。
       */
      const picked = pickExportRecommendations(allRecommendations);
      html += picked.items
        .map((rec) => `<div class="content" style="margin-bottom:4px">• ${escapeHtml(rec)}</div>`)
        .join("");
      if (picked.dropped > 0) {
        html += `<div class="content" style="margin-bottom:4px;color:#64748b">（另有 ${picked.dropped} 条建议未在导出件中展开，见面板「综合建议」）</div>`;
      }
      html += `</div>`;
    }
  }

  return html || emptyNote("风水分析数据暂无。");
}

function getLifecycleSummary(report: FullXMSYReport | null | undefined): string {
  const lc = report?.lifecycleReport;
  if (!lc) return emptyNote("百年运程数据不可用");
  const dayuns = lc.dayunAnalyses || [];
  const keyYears = [
    ...(lc.peakYears || []).slice(0, 5).map((y: { age: number; overallScore: number }) => ({ age: y.age, score: y.overallScore, label: "高峰" })),   // trunc-ok: 生命周期曲线采样点（高峰 Top5），标题即「高峰」，不是完整年份表
    ...(lc.troughYears || []).slice(0, 5).map((y: { age: number; overallScore: number }) => ({ age: y.age, score: y.overallScore, label: "低谷" })),   // trunc-ok: 生命周期曲线采样点（低谷 Top5），标题即「低谷」
    ...(lc.turningPoints || []).slice(0, 5).map((y: { age: number }) => ({ age: y.age, score: 0, label: "转折" })),   // trunc-ok: 生命周期曲线采样点（转折 Top5），标题即「转折」
  ].sort((a, b) => a.age - b.age);

  let html = `<p class="content">总计覆盖 ${lc.totalYears ?? "—"} 年，共 ${dayuns.length} 步大运。下方为大运时间轴及关键年份标注。</p>`;
  html += `<table><thead><tr><th>大运</th><th>年龄</th><th>评分</th><th>系统一致性</th><th>概要</th></tr></thead><tbody>`;
  html += dayuns
    .map(
      (dy: { dayunName?: string; startAge?: number; endAge?: number; dayunScore?: number; crossValidation?: { agreement?: number }; dayunSummary?: string }) => `
      <tr>
        <td>${escapeHtml(dy.dayunName || "—")}</td>
        <td>${dy.startAge ?? "—"}-${dy.endAge ?? "—"}岁</td>
        <td>${dy.dayunScore?.toFixed(1) ?? "—"}</td>
        <td>${Math.round((dy.crossValidation?.agreement || 0) * 100)}%</td>
        <td>${escapeHtml(dy.dayunSummary || "—")}</td>
      </tr>
    `,
    )
    .join("");
  html += `</tbody></table>`;

  if (keyYears.length > 0) {
    html += `<h4 class="section-subtitle">关键年份标注</h4>`;
    html += `<table><thead><tr><th>年龄</th><th>类型</th><th>评分</th></tr></thead><tbody>`;
    html += keyYears
      .map(
        (y) => `
      <tr>
        <td>${y.age}岁</td>
        <td>${y.label}</td>
        <td>${y.score ? y.score.toFixed(1) : "—"}</td>
      </tr>
    `,
      )
      .join("");
    html += `</tbody></table>`;
  }

  return html;
}

function getCrossValidation(report: FullXMSYReport | null | undefined): string {
  const csr = report?.crossSystemReport;
  if (!csr) {
    return emptyNote("交叉验证报告未生成，请确保已完成完整分析。");
  }
  /**
   * B5324 —— 旧实现读的是 `overallConsistency` / `domainConsistency`，
   * 而真实类型是 `overallAgreement`（0–1）+ `domains: CrossSystemAnalysis[]`。
   * ⇒ 旧版预览恒显示「整体一致性评分：— / 100」，且各领域为空。
   */
  const overall = typeof csr.overallAgreement === 'number' ? csr.overallAgreement * 100 : null;
  const label: Record<string, string> = { strong: '强一致', moderate: '较一致', weak: '弱相关', conflict: '冲突' };
  const domains = Array.isArray(csr.domains) ? csr.domains : [];
  const rows = domains.map((d) => [
    escapeHtml(d.domain),
    label[d.agreement] ?? String(d.agreement ?? '—'),
    escapeHtml(d.consensus ?? '—'),
    d.confidence != null ? `${Math.round(d.confidence * 100)}%` : '—',
    escapeHtml((d.conflicts ?? []).join('；') || '—'),
  ]);
  return `
    <div class="info-box avoid-break">
      <strong>整体一致性评分：</strong>${overall != null ? overall.toFixed(1) : "—"} / 100
      ${csr.strongestDomain ? `<br/><strong>最强领域：</strong>${escapeHtml(csr.strongestDomain)}` : ''}
      ${csr.weakestDomain ? `　<strong>最弱领域：</strong>${escapeHtml(csr.weakestDomain)}` : ''}
    </div>
    ${csr.summary ? `<p class="content">${escapeHtml(csr.summary)}</p>` : ''}
    <h4 class="section-subtitle">各领域一致性</h4>
    ${rows.length ? `<table class="data-table"><thead><tr><th>领域</th><th>一致性</th><th>共识</th><th>置信</th><th>冲突项</th></tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : emptyNote('本次未产出领域一致性明细')}
    <h4 class="section-subtitle">多引擎对比摘要</h4>
    <p class="content">本报告综合八字、紫微、七政四余、皇极经世、铁板神数、邵子神数等引擎输出，一致性高的领域可作为主要参考，存在冲突之处建议结合现实事件进一步校验时辰。</p>
  `;
}

function getConclusion(report: FullXMSYReport | null | undefined): string {
  const synthesis = report?.synthesisJudgement;
  const domains = report?.domainReports || {};
  const domainRows = Object.entries(domains)
    .slice(0, 12)   // trunc-ok: 分域结论固定 8 个域（事业/财/婚/健康…），上限等于定义域，不会截断
    // B4496：无证据域 score 为 null ⇒ 导出写"证据不足"，不许写 0 或 60
    .map(([name, d]) => [name, d.level, d.score === null ? '证据不足' : d.score.toFixed(1), d.modernInterpretation]);
  let html = "";
  if (synthesis) {
    html += `
      <div class="info-box avoid-break">
        <strong>综合判定：</strong>${escapeHtml(synthesis.verdict || synthesis.question || "—")}<br/>
        <strong>等级：</strong>${synthesis.verdictGrade || "—"}<br/>
        <strong>置信度：</strong>${typeof synthesis.confidenceScore === "number" ? synthesis.confidenceScore.toFixed(1) : "—"}<br/>
        <strong>建议：</strong>${escapeHtml(synthesis.suggestedAction || "—")}
      </div>
    `;
  }
  if (domainRows.length > 0) {
    html += `<h4 class="section-subtitle">人生各维度评分</h4>`;
    html += `<table><thead><tr><th>领域</th><th>等级</th><th>评分</th><th>现代映射</th></tr></thead><tbody>`;
    html += domainRows
      .map(
        (r) => `
      <tr>
        <td>${escapeHtml(r[0])}</td>
        <td>${escapeHtml(r[1])}</td>
        <td>${escapeHtml(r[2])}</td>
        <td>${escapeHtml(r[3])}</td>
      </tr>
    `,
      )
      .join("");
    html += `</tbody></table>`;
  }
  html += `
    <h4 class="section-subtitle">建议与说明</h4>
    <p class="content">
      1. 命理推演结果受出生时间精度、历法转换、算法版本等多因素影响，建议作为学术参考而非唯一决策依据。<br/>
      2. 若现实经历与报告推断存在明显偏差，可通过"时辰校正"功能反推更精确的出生时间。<br/>
      3. 涉及健康、生育、法律、投资等重大事项，请务必咨询相关专业机构。
    </p>
  `;
  return html || emptyNote("综合结论数据暂缺");
}

/* ═══════════════════════════════════════════════════════════════
   Section 渲染路由
   ═══════════════════════════════════════════════════════════════ */
function renderSection(section: ExportSection, report: FullXMSYReport | null | undefined): string {
  switch (section) {
    case "bazi":
      return `
        <h4 class="section-subtitle">四柱排盘</h4>
        ${getBaziTable(report)}
        <h4 class="section-subtitle">五行力量</h4>
        ${getBaziWuxing(report)}
        <h4 class="section-subtitle">格局与用神</h4>
        <div class="info-box avoid-break">
          <strong>格局：</strong>${escapeHtml(report?.baziScoring?.geJuName || "—")}<br/>
          <strong>旺衰：</strong>${escapeHtml(report?.baziScoring?.wangshuaiLevel || "—")}<br/>
          <strong>喜用神：</strong>${(report?.baziScoring?.xiElements || []).join("、") || "—"}<br/>
          <strong>忌神：</strong>${(report?.baziScoring?.jiElements || []).join("、") || "—"}
        </div>
        <h4 class="section-subtitle">大运概要</h4>
        ${getBaziDayunSummary(report)}
        ${getSanyuanTable(report)}
      `;
    case "ziwei":
      return `
        ${getZiweiChartSVG(report)}
        <h4 class="section-subtitle">命盘概要</h4>
        ${getZiweiSummary(report)}
        ${getZiweiTransitTables(report)}
      `;
    case "qizheng":
      return getQizhengSummary(report);
    case "tieban":
      return getTiebanSummary(report);
    case "shaozi":
      return getShaoziSummary(report);
    case "huangji":
      return getHuangjiSummary(report);
    case "qimen":
      return getQimenSummary(report);
    case "liuyao":
      return getLiuyaoSummary(report);
    case "fengshui":
      return getFengshuiSummary(report);
    case "lifecycle":
      return getLifecycleSummary(report);
    case "crossValidation":
      return getCrossValidation(report);
    case "conclusion":
      return getConclusion(report);
    default:
      return emptyNote("未知章节");
  }
}

/* ═══════════════════════════════════════════════════════════════
   报告 HTML 拼装
   ═══════════════════════════════════════════════════════════════ */
function buildReportHTML(config: ExportConfig): string {
  const { title, userName, birthInfo, sections, theme, report } = config;
  const themeClass = theme === "ink" ? "theme-ink" : "theme-modern";
  const sortedSections = [...sections].sort(
    (a, b) => SECTION_ORDER.indexOf(a) - SECTION_ORDER.indexOf(b),
  );

  let html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${escapeHtml(title)}</title>`;
  html += buildInlineStyles();
  html += `</head><body class="${themeClass}">`;

  // 封面
  html += `<div class="report-cover">`;
  html += `<h1>${escapeHtml(title)}</h1>`;
  html += `<div class="cover-meta">`;
  html += `<div>命主：${escapeHtml(userName)}</div>`;
  html += `<div>出生信息：${escapeHtml(birthInfo)}</div>`;
  html += `<div>生成时间：${fmtDate()}</div>`;
  html += `</div>`;
  if (theme === "ink") {
    html += `<div class="cover-seal">星命易学平台</div>`;
  } else {
    html += `<div class="cover-badge">星命易学平台 · 专业命理分析报告</div>`;
  }
  html += `</div>`;

  // 目录
  html += `<div class="report-toc">`;
  html += `<h2 class="section-title">目 录</h2>`;
  html += `<ul class="toc-list">`;
  for (const sec of sortedSections) {
    html += `<li><span>${SECTION_LABELS[sec]}</span><span>—</span></li>`;
  }
  html += `</ul></div>`;

  // 各章节
  for (const sec of sortedSections) {
    html += `<div class="report-section">`;
    html += `<h2 class="section-title">${SECTION_LABELS[sec]}</h2>`;
    html += renderSection(sec, report);
    html += `</div>`;

  /**
   * B5604 —— **旧 PDF 链只有 13 个固定章**（`ExportSection`），没有 B5595 的 4 个覆盖章
   * （诊断·闸门·回测 / 紫微深化 / 八字古籍篇汇览 / 综合与运限）——
   * 实测同一份报告：导出链 126KB、旧 PDF 17KB，用户点不同按钮拿到的"完整性"不同。
   * 这里在既有章节后**追加**这 4 章（内容走 `buildSectionBlocks`，与导出同源）。
   */
  if (report) {
    const COVERAGE_IDS = ['ml_diagnosis', 'ml_ziwei_deep', 'ml_bazi_classics', 'ml_synthesis'];
    try {
      const coverage = buildSectionBlocks({
        sections: getSectionsByCategory('mingli'),
        mingli: { report },
        // 命理覆盖章不读风水 ctx（给 null 以满足入参）
        yang: { data: null },
        yin: { data: null },
      }).filter((b) => COVERAGE_IDS.includes(String(b.id)) && String(b.bodyHtml ?? '').trim().length > 0);
      for (const b of coverage) {
        html += `<div class="report-section">`;
        html += `<h2 class="section-title">${escapeHtml(String(b.title ?? ''))}</h2>`;
        html += String(b.bodyHtml ?? '');
        html += `</div>`;
      }
    } catch { /* 覆盖章失败不影响既有 PDF 内容 */ }
  }
  }

  html += `<div class="page-footer"></div>`;
  html += `</body></html>`;
  return html;
}

/* ═══════════════════════════════════════════════════════════════
   公共 API
   ═══════════════════════════════════════════════════════════════ */

/** 生成可打印的 HTML 字符串 */
export function generatePrintableReport(config: ExportConfig): string {
  return buildReportHTML(config);
}

/** 在新窗口预览报告 */
export function previewReport(config: ExportConfig): Window | null {
  const html = buildReportHTML(config);
  const win = window.open("", "_blank", "width=900,height=700");
  if (win) {
    win.document.write(html);
    win.document.close();
    // B5608：标题 = 打印另存为 PDF 的默认文件名
    try { win.document.title = `${config.title} · ${reportDocId(config.title)}`; } catch { /* 忽略 */ }
  }
  return win;
}

/** 触发浏览器打印 PDF */
export function triggerPDFExport(config: ExportConfig): void {
  const html = buildReportHTML(config);
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 2000);
    }, 500);
  }
}
