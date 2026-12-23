/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 报告导出面板（R7 管线）：
 *  - 三类报告 Tab（命理 / 阳宅 / 阴宅），章节树来自 REPORT_SECTION_REGISTRY
 *  - 章节勾选 + 预估页数（对照各类最低页数）
 *  - 盘图截图采集（data-report-capture 标记元素 → data: URI 嵌入）
 *  - 三格式导出：HTML（自包含）/ WORD(.doc) / PDF
 *  - 保留旧 window.print 快速打印通道作为兜底
 */

import React, { useMemo, useState } from "react";
import { useUiText } from "../../hooks/useUiTexts.ts";
import { FileText, Eye, Printer, Check, FileDown, FileCode, FileType } from "lucide-react";
import { Card, CardContent } from "../ui/card.tsx";
import type { FullXMSYReport } from "../../engine/types.ts";
import {
  previewReport,
  type ExportConfig,
} from "../../utils/pdf_export.ts";
import {
  getSectionsByCategory,
  estimateTotalPages,
  CATEGORY_LABELS,
  CATEGORY_PAGE_MINIMUMS,
  type ReportCategory,
  type ReportSectionDef,
} from "../report/v2/section_registry.ts";
import { exportReport, type ReportExportFormat } from "../../utils/report_export_v2.ts";
import { buildSectionBlocks, buildFengshuiSectionBlocks, __mlEventSections, needsAggregatorWarmup } from "../../utils/report_section_content.ts";
import { buildSelfContainedHtml, reportDocId } from "../../utils/report_html.ts";   // B5608：窗口标题带编号（打印另存为 PDF 的文件名）
import { captureCanvas, captureSvg, captureDom, compressImageDataUrl, toImageBlocks, type CapturedImage } from "../../utils/report_capture.ts";
import { getReportBridge } from "../../utils/report_data_bridge.ts";
import { getReportOverrides } from "../../utils/report_editor_overrides.ts";
import type { ReportImageBlock } from "../../utils/report_html.ts";

interface ExportPanelProps {
  report: FullXMSYReport | null;
  birthData: {
    birthDate: string;
    birthTime: string;
    gender: string;
    birthPlace: string;
  };
}

const DEFAULT_TITLE = "命盘分析报告";
const CATEGORY_ORDER: ReportCategory[] = ["mingli", "yang", "yin"];

function formatBirthInfo(birthData: ExportPanelProps["birthData"]): string {
  const parts: string[] = [];
  if (birthData.birthDate) parts.push(birthData.birthDate);
  if (birthData.birthTime) parts.push(birthData.birthTime);
  if (birthData.gender) parts.push(birthData.gender);
  if (birthData.birthPlace) parts.push(birthData.birthPlace);
  return parts.join(" · ");
}

/**
 * 采集页面上所有 data-report-capture 标记的元素为截图。
 * 属性值格式："sectionId" 或 "sectionId:图注"。
 * canvas → toDataURL；svg → 序列化；其余 → html2canvas。
 */
async function captureMarkedElements(): Promise<Record<string, ReportImageBlock[]>> {
  const out: Record<string, ReportImageBlock[]> = {};
  if (typeof document === "undefined") return out;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-report-capture]"));
  for (const el of nodes) {
    const attr = el.getAttribute("data-report-capture") || "";
    const [sectionId, caption] = attr.split(":");
    if (!sectionId) continue;
    let img: CapturedImage;
    if (el instanceof HTMLCanvasElement) {
      img = captureCanvas(el, caption);
    } else if (el instanceof SVGSVGElement) {
      img = await captureSvg(el as unknown as SVGSVGElement, caption);
    } else {
      img = await captureDom(el, caption);
    }
    // B3443：canvas / DOM / WebGL 截图统一转 JPEG（宽 ≤1600，q=0.85）——实测 PDF 29.8MB → 目标 ≤12MB
    if (img.ok && img.dataUrl.startsWith('data:image/png')) {
      img = { ...img, dataUrl: await compressImageDataUrl(img.dataUrl, { maxWidth: 1600, quality: 0.85 }) };
    }
    const blocks = toImageBlocks([img]);
    if (blocks.length) {
      (out[sectionId] ??= []).push(...blocks);
    }
  }
  return out;
}

export default function ExportPanel({ report, birthData }: ExportPanelProps) {
  // B3006：面板打开即预热事件应期/交叉验证重段（aggregator+integration 动态加载）
  React.useEffect(() => { __mlEventSections.warmup(); }, []);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [theme, setTheme] = useState<"ink" | "modern">("ink");
  const [category, setCategory] = useState<ReportCategory>("mingli");
  const [userName, setUserName] = useState("");
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);
  // 每类的勾选集合（懒初始化为该类 defaultEnabled）
  const [checkedByCat, setCheckedByCat] = useState<Record<ReportCategory, string[]>>(() => ({
    mingli: getSectionsByCategory("mingli").filter((s) => s.defaultEnabled).map((s) => s.id),
    yang: getSectionsByCategory("yang").filter((s) => s.defaultEnabled).map((s) => s.id),
    yin: getSectionsByCategory("yin").filter((s) => s.defaultEnabled).map((s) => s.id),
  }));

  const birthInfo = useMemo(() => formatBirthInfo(birthData), [birthData]);
  const catSections = useMemo(() => getSectionsByCategory(category), [category]);
  const checked = checkedByCat[category];
  const selectedSections = useMemo(
    () => catSections.filter((s) => checked.includes(s.id)),
    [catSections, checked],
  );
  const estPages = useMemo(() => estimateTotalPages(selectedSections), [selectedSections]);
  const minPages = CATEGORY_PAGE_MINIMUMS[category];
  const allSelected = checked.length === catSections.length;

  const bridge = getReportBridge();
  const dataReady =
    category === "mingli" ? !!report : category === "yang" ? !!bridge.yangReport : !!bridge.yinReport;

  const toggleSection = (id: string) => {
    setCheckedByCat((prev) => ({
      ...prev,
      [category]: prev[category].includes(id)
        ? prev[category].filter((s) => s !== id)
        : [...prev[category], id],
    }));
  };

  const toggleAll = () => {
    setCheckedByCat((prev) => ({
      ...prev,
      [category]: allSelected ? [] : catSections.map((s) => s.id),
    }));
  };

  const buildBlocks = async (sections: ReportSectionDef[]) => {
    setStatus("正在采集盘图截图…");
    const imagesBySection = await captureMarkedElements();
    /**
     * B5282 —— 先把聚合模块（events / crossValidation）预热**等完**再构建。
     * 否则首次导出会在这两章写「正在加载聚合模块，请重新点击导出」，而导出是一次性动作。
     * B5283 —— 只在这两章被选中时才等（import 8.4s / events 本体 6.8s，不选就不该付这个钱）。
     */
    if (needsAggregatorWarmup(sections)) await __mlEventSections.warmupAsync();
    setStatus("正在生成章节内容…");
    /**
     * B5319 —— **风水导出与"风水快速打印"同源**：阳宅/阴宅走 `buildFengshuiSectionBlocks`，
     * 这样 HTML/WORD/PDF 都带静态图解（罗盘/九宫/户型/明堂/龙脉）与 X.2 概览，
     * 而不是只有 `yangBuilders/yinBuilders` 的字段摘录；`sections` 仍按用户勾选过滤。
     */
    if (category !== "mingli") {
      const bridge = getReportBridge();
      return buildFengshuiSectionBlocks({
        type: category,
        data: category === "yang" ? bridge.yangReport : bridge.yinReport,
        userName: userName || "命主",
        sections,
        imagesBySection,
      });
    }
    return buildSectionBlocks({
      sections,
      mingli: { report, userName: userName || "命主", birthInfo },
      yang: { data: getReportBridge().yangReport },
      yin: { data: getReportBridge().yinReport },
      imagesBySection,
    });
  };

  const handleExport = async (format: ReportExportFormat) => {
    if (selectedSections.length === 0) {
      alert("请至少选择一个导出章节。");
      return;
    }
    setBusy(true);
    try {
      const blocks = await buildBlocks(selectedSections);
      // D4：报告正文编辑覆盖注入（SummaryReportPanel 编辑模式 → overrides 桥，按 block.id 替换）
      const overrides = getReportOverrides();
      const finalBlocks = Object.keys(overrides).length > 0
        ? blocks.map((b) => (overrides[b.id] ? { ...b, bodyHtml: overrides[b.id] } : b))
        : blocks;
      setStatus(format === "pdf" ? "正在渲染 PDF（大报告可能需要十几秒）…" : "正在生成文件…");
      await exportReport(format, {
        title: title || DEFAULT_TITLE,
        subtitle: CATEGORY_LABELS[category],
        category,
        meta: [
          { label: "命主", value: userName || "命主" },
          ...(birthInfo ? [{ label: "出生信息", value: birthInfo }] : []),
        ],
        sections: finalBlocks,
        theme,
        generatedAt: new Date().toLocaleString("zh-CN"),
        disclaimer:
          "本报告由星命易学平台多引擎推演系统自动生成，内容基于传统命理/堪舆古籍算法复原，仅供文化研究与参考，不构成任何医疗、投资或重大决策建议。",
      });
      setStatus("导出完成 ✓");
    } catch (err) {
      console.error("[export] 导出失败:", err);
      setStatus(`导出失败：${(err as Error)?.message || "未知错误"}`);
    } finally {
      setBusy(false);
    }
  };

  /**
   * B5316 —— **矢量打印**（文字可选中、体积小），与「导出 PDF」（整章位图）并列。
   * 不改默认：位图 PDF 仍走原按钮；这里只是给"要小/要可检索"的用户一条路。
   * 复用 `buildSectionBlocks`（含盘图截图）+ `buildSelfContainedHtml`，与导出 HTML 同一份内容。
   */
  const handleVectorPrint = async () => {
    if (selectedSections.length === 0) { alert("请至少选择一个导出章节。"); return; }
    setBusy(true);
    try {
      const blocks = await buildBlocks(selectedSections);
      const html = buildSelfContainedHtml({
        title: title || DEFAULT_TITLE,
        subtitle: CATEGORY_LABELS[category],
        category,
        meta: [
          { label: "命主", value: userName || "命主" },
          ...(birthInfo ? [{ label: "出生信息", value: birthInfo }] : []),
        ],
        sections: blocks,
        theme,
        generatedAt: new Date().toLocaleString("zh-CN"),
        disclaimer:
          "本报告由星命易学平台多引擎推演系统自动生成，内容基于传统命理/堪舆古籍算法复原，仅供文化研究与参考，不构成任何医疗、投资或重大决策建议。",
      });
      const w = window.open("", "_blank");
      if (!w) { alert("打印窗口被浏览器拦截，请允许本站弹窗后重试。"); return; }
      w.document.write(html);
      w.document.close();
      /**
       * B5608 —— **窗口标题 = 打印另存为 PDF 的默认文件名**（Chrome/Edge 行为）。
       * 此前是空白窗口 ⇒ 用户"打印→另存为 PDF"得到 `无标题.pdf` / `about:blank.pdf`，无法归档；
       * 现在写入「标题 · 报告编号」，与封面/页眉同号（B5598）。
       */
      try { w.document.title = `${title || DEFAULT_TITLE} · ${reportDocId(title || DEFAULT_TITLE, report?.meta?.generatedTime)}`; } catch { /* 跨域窗口忽略 */ }
      // 等样式/图片就绪再唤起打印；矢量文字可选中，体积远小于位图 PDF
      w.setTimeout(() => { try { w.focus(); w.print(); } catch { /* 用户可手动打印 */ } }, 400);
      setStatus("已打开矢量打印窗口（文字可选中；位图版请用「导出 PDF」）");
    } catch (err) {
      console.error("[export] 矢量打印失败:", err);
      setStatus(`矢量打印失败：${(err as Error)?.message || "未知错误"}`);
    } finally {
      setBusy(false);
    }
  };

  // 旧版快速打印通道（window.print，仅命理）
  const handleLegacyPrint = () => {
    const cfg: ExportConfig = {
      title: title || DEFAULT_TITLE,
      userName: userName || "命主",
      birthInfo,
      sections: ["bazi", "ziwei", "qizheng", "tieban", "shaozi", "lifecycle", "crossValidation", "conclusion"],
      theme,
      report,
    };
    const win = previewReport(cfg);
    if (!win) alert("预览窗口被浏览器拦截，请允许弹窗后重试。");
  };

  // R9-2：风水快速打印（buildFengshuiSectionBlocks 全量章节 + 静态可视化图解）
  const handleFengshuiPrint = () => {
    const bridge = getReportBridge();
    const data = category === "yang" ? bridge.yangReport : bridge.yinReport;
    if (!data) {
      alert("请先在对应风水面板完成分析后再导出。");
      return;
    }
    const w = window.open("", "_blank");
    if (!w) {
      alert("打印窗口被浏览器拦截，请允许本站弹窗后重试。");
      return;
    }
    try {
      const blocks = buildFengshuiSectionBlocks({
        type: category === "yang" ? "yang" : "yin",
        data,
        userName: userName || "未署名",
      });
      const html = buildSelfContainedHtml({
        title: category === "yang" ? "阳宅风水分析报告" : "阴宅风水分析报告",
        subtitle: CATEGORY_LABELS[category],
        category,
        meta: [{ label: "宅主", value: userName || "未署名" }],
        sections: blocks,
        theme,
        generatedAt: new Date().toLocaleString("zh-CN"),
        disclaimer:
          "本报告由星命易学平台多引擎推演系统自动生成，内容基于传统命理/堪舆古籍算法复原，仅供文化研究与参考，不构成任何医疗、投资或重大决策建议。",
      });
      w.document.write(html);
      w.document.close();
      const fsTitle = category === "yang" ? "阳宅风水分析报告" : "阴宅风水分析报告";
      // B5608：同上——标题即 PDF 文件名；并等图片解码后再打印（与矢量通道同 400ms 口径）
      try { w.document.title = `${fsTitle} · ${reportDocId(fsTitle)}`; } catch { /* 忽略 */ }
      w.setTimeout(() => { try { w.focus(); w.print(); } catch { /* 用户可手动打印 */ } }, 400);
    } catch (err) {
      w.close();
      alert(`报告生成失败：${(err as Error)?.message || "未知错误"}`);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 标题 */}
      <div className="flex items-center gap-2 border-b border-[#1a1a3e] pb-3">
        <FileText className="w-5 h-5 text-amber-400" />
        <h2 className="text-base font-bold text-slate-100">{useUiText("export.title")}</h2>
      </div>

      {/* 三类报告 Tab */}
      <div className="flex items-center gap-2">
        {CATEGORY_ORDER.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-4 py-2 rounded-lg text-xs border transition-colors cursor-pointer ${
              category === cat
                ? "bg-amber-950/40 border-amber-600/50 text-amber-300 font-bold"
                : "bg-[#0f0f23] border-[#2a2a4e] text-slate-400 hover:border-slate-600"
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {!dataReady && (
        <div className="rounded-lg border border-amber-900/40 bg-amber-950/20 p-3 text-[11px] text-amber-300 flex items-start gap-2">
          <span>⚠</span>
          <span>
            {category === "mingli"
              ? "当前暂无命理分析结果，导出将仅含占位说明。请先完成命盘分析。"
              : category === "yang"
                ? "当前暂无阳宅分析结果。请先在「阳宅风水」面板完成分析（分析结果会自动接入本导出）。"
                : "当前暂无阴宅分析结果。请先在「阴宅风水」面板完成分析（分析结果会自动接入本导出）。"}
          </span>
        </div>
      )}

      {/* 配置区 */}
      <Card className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-4">
        <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
          报告配置
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-slate-500 font-bold">报告标题</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0f0f23] border border-[#2a2a4e] text-slate-200 text-xs focus:outline-none focus:border-amber-500/50"
              placeholder={DEFAULT_TITLE}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-slate-500 font-bold">命主/宅主姓名（选填）</label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0f0f23] border border-[#2a2a4e] text-slate-200 text-xs focus:outline-none focus:border-amber-500/50"
              placeholder="请输入姓名"
            />
          </div>
        </div>

        {category === "mingli" && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-slate-500 font-bold">出生信息</label>
            <input
              type="text"
              value={birthInfo}
              readOnly
              className="px-3 py-2 rounded-lg bg-[#0a0a18] border border-[#1a1a3e] text-slate-400 text-xs cursor-not-allowed"
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label className="text-[10px] text-slate-500 font-bold">报告主题</label>
          <div className="flex items-center gap-2">
            {(["ink", "modern"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                  theme === t
                    ? "bg-slate-800/60 border-amber-500/50 text-amber-300"
                    : "bg-[#0f0f23] border-[#2a2a4e] text-slate-400 hover:border-slate-600"
                }`}
              >
                {t === "ink" ? "水墨风" : "现代风"}
              </button>
            ))}
          </div>
        </div>
      </CardContent>
      </Card>

      {/* 章节选择 */}
      <Card className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            导出章节（{checked.length}/{catSections.length}）
          </h3>
          <div className="flex items-center gap-3">
            <span className={`text-[10px] ${estPages >= minPages ? "text-emerald-400" : "text-amber-400"}`}>
              {/* B5297：这是章节表的静态累加（≠渲染结果，实测 161 预估 vs 83 实际，见 docs/待裁定_报告页数承诺_20261129.md） */}
              章节预估 {estPages} 页{estPages < minPages ? `（低于建议 ${minPages} 页）` : ""}（实际以渲染为准）
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="text-[10px] text-sky-400 hover:text-sky-300 cursor-pointer"
            >
              {allSelected ? "取消全选" : "全选"}
            </button>
          </div>
        </div>

        {/*
          B5605 —— **"默认未勾选"必须说出来**（用户："所有内容都要导出"）。
          `ml_events`（事件应期）与 `ml_liuyue`（流月细断）默认不勾（事件要等 8.4s 聚合模块，B5283），
          但页面上此前没有任何提示 ⇒ 用户点"导出"时会以为已经导出了全部内容。
          这里只**如实告知 + 指向全选**，不改默认（默认值是产品/成本决定）。
        */}
        {(() => {
          const defaultOffUnselected = catSections.filter((s) => !s.defaultEnabled && !checked.includes(s.id));
          if (defaultOffUnselected.length === 0) return null;
          return (
            <p className="text-[10px] text-amber-300/80 leading-relaxed" data-testid="export_default_off_hint">
              默认未包含 {defaultOffUnselected.length} 章（
              {defaultOffUnselected.map((s) => s.title).join("、")}
              ）—— 点右上「全选」可导出完整内容（事件应期需加载聚合模块，约 8 秒）。
            </p>
          );
        })()}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {catSections.map((section) => {
            const isChecked = checked.includes(section.id);
            return (
              <label
                key={section.id}
                title={section.description}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors text-xs ${
                  isChecked
                    ? "bg-sky-950/20 border-sky-800/40 text-sky-200"
                    : "bg-[#0f0f23] border-[#2a2a4e] text-slate-400 hover:border-slate-600"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleSection(section.id)}
                  className="w-3.5 h-3.5 accent-sky-500 cursor-pointer"
                />
                <span className="flex-1">{section.title}</span>
                <span className="text-[11px] text-slate-500">≈{section.estimatedPages}页</span>
                {isChecked && <Check className="w-3 h-3 text-sky-400" />}
              </label>
            );
          })}
        </div>
      </CardContent>
      </Card>

      {/* 导出按钮：三格式 */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <button
          type="button"
          onClick={() => handleExport("html")}
          disabled={busy || selectedSections.length === 0}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#2a2a4e] bg-[#1a1a2e] text-slate-200 hover:bg-[#222244] transition-colors text-xs cursor-pointer disabled:opacity-40"
        >
          <FileCode className="w-4 h-4 text-emerald-400" />
          导出 HTML
        </button>
        <button
          type="button"
          onClick={() => handleExport("word")}
          disabled={busy || selectedSections.length === 0}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#2a2a4e] bg-[#1a1a2e] text-slate-200 hover:bg-[#222244] transition-colors text-xs cursor-pointer disabled:opacity-40"
        >
          <FileType className="w-4 h-4 text-sky-400" />
          导出 WORD
        </button>
        <button
          type="button"
          onClick={() => handleExport("pdf")}
          disabled={busy || selectedSections.length === 0}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-amber-600/50 bg-amber-950/40 text-amber-300 hover:bg-amber-900/50 transition-colors text-xs cursor-pointer disabled:opacity-40"
        >
          <FileDown className="w-4 h-4" />
          导出 PDF
        </button>
      </div>

      {/* B5316：矢量打印（仅命理；与位图 PDF 并列） */}
      {category === "mingli" && (
        <button
          type="button"
          onClick={handleVectorPrint}
          disabled={busy || selectedSections.length === 0}
          title="文字可选中、体积小；位图版（整章渲染）请用上面的「导出 PDF」"
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-emerald-800/50 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-950/30 transition-colors text-[11px] cursor-pointer disabled:opacity-40"
        >
          <Printer className="w-3.5 h-3.5" />
          打印（矢量·文字可选中）
        </button>
      )}

      {/* 旧版打印通道（仅命理） */}
      {category === "mingli" && (
        <button
          type="button"
          onClick={handleLegacyPrint}
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#2a2a4e] bg-[#0f0f23] text-slate-400 hover:text-slate-200 transition-colors text-[11px] cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <Eye className="w-3.5 h-3.5" />
          旧版打印预览（window.print 兜底）
        </button>
      )}

      {/* R9-2：风水快速打印（全量章节 + 可视化图解） */}
      {category !== "mingli" && (
        <button
          type="button"
          onClick={handleFengshuiPrint}
          className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#2a2a4e] bg-[#0f0f23] text-slate-400 hover:text-slate-200 transition-colors text-[11px] cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <Eye className="w-3.5 h-3.5" />
          风水快速打印（全量章节 + 可视化图解）
        </button>
      )}

      {/* 状态提示 */}
      {status && (
        <div
          className={`rounded-lg border p-3 text-[11px] flex items-center gap-2 ${
            status.includes("失败")
              ? "border-red-900/40 bg-red-950/20 text-red-400"
              : status.includes("完成")
                ? "border-emerald-900/40 bg-emerald-950/20 text-emerald-400"
                : "border-sky-900/40 bg-sky-950/20 text-sky-400"
          }`}
        >
          <span>{status}</span>
        </div>
      )}

      {/* 说明 */}
      <div className="text-[10px] text-slate-500 leading-relaxed">
        说明：HTML 为单文件自包含（**矢量图表内联**，可直接浏览器打开归档）；WORD 为 .doc（Word 可直接打开编辑）；PDF
        由浏览器端渲染生成。
        <br />
        B3446 更正：报告中的图表以**内联 SVG 矢量图**呈现；带「盘图标记」的组件（七政盘/人生K线/气场热力图/阴宅叠加）
        需**对应面板处于挂载状态**才能被自动截图，而本应用为单面板导航（导出时其它面板已卸载），因此当前导出**不含这些位图**。
        若需该盘图位图，请在对应面板内单独截图/导出后另行附入（离屏挂载方案待产品决策后另行实施）。
      </div>
    </div>
  );
}
