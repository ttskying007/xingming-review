/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ReportLayout — 单页滚动长报告主布局
 * 顶部固定信息摘要 + 锚点导航 + 6个Section + 底部验证条
 */

import React, { useRef, useMemo } from "react";
import { User, Calendar, MapPin, ToggleLeft, ToggleRight } from "lucide-react";
import type { FullXMSYReport, KinshipInput, SavedLifeEvent } from "../../engine/types.ts";
import AnchorNav, { REPORT_SECTIONS } from "./shared/AnchorNav.tsx";
import VerificationBar from "./shared/VerificationBar.tsx";
import ScoreDisplay from "./shared/ScoreDisplay.tsx";

// ── Section Components ────────────────────────────────────────────────────────
import BaziSection from "./sections/BaziSection.tsx";
import ZiweiQizhengSection from "./sections/ZiweiQizhengSection.tsx";
import NumerologySection from "./sections/NumerologySection.tsx";
import DayunSection from "./sections/DayunSection.tsx";
import CrossValidationSection from "./sections/CrossValidationSection.tsx";
import ConclusionSection from "./sections/ConclusionSection.tsx";
import { EXTRA_SUMMARY_SECTIONS } from "../panels/summary_report_extra_sections.tsx";   // B5314：报告模式补大定/奇门六爻/六亲神煞/完整性
import { formatMansionSystem, formatSiyuAlgorithm } from '../../utils/display_labels';   // B5342

/**
 * B5314 —— 报告模式（ReportLayout）此前只有 6 节：八字/紫微七政/神数/大运/交叉/结论。
 * 综合报告（SummaryReportPanel）已经有的大定、奇门六爻、六亲神煞、完整性，报告模式看不到。
 * 这里复用同一份渲染体（`EXTRA_SUMMARY_SECTIONS`），保证两处口径一致。
 */
const EXTRA_LAYOUT_SECTIONS = ['dading', 'qimen', 'kinship', 'completeness'] as const;

// ── Props ────────────────────────────────────────────────────────────────────

interface ReportLayoutProps {
  report: FullXMSYReport | null;
  birthData: {
    birthDate: string;
    birthTime: string;
    gender: string;
    birthPlace?: string;
  };
  kinship?: KinshipInput;
  lifeEvents?: SavedLifeEvent[];
  loading: boolean;
  viewMode: "report" | "panel";
  onViewModeChange: (mode: "report" | "panel") => void;
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function ReportLayout({
  report,
  birthData,
  kinship,
  lifeEvents = [],
  loading,
  viewMode,
  onViewModeChange,
}: ReportLayoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // ── 综合评分 ────────────────────────────────────────────────────────────────
  const overallScore = useMemo(() => {
    if (!report) return 0;
    if (report.synthesisScore !== undefined) return report.synthesisScore;
    return report.rawScoreSummary?.finalScore ?? 0;
  }, [report]);

  const confidencePct = useMemo(() => {
    if (!report?.synthesisJudgement) return 0;
    return report.synthesisJudgement.confidenceScore;
  }, [report]);

  // ── 年龄 ────────────────────────────────────────────────────────────────────
  const currentAge = useMemo(() => {
    if (!birthData.birthDate) return null;
    const by = new Date(birthData.birthDate).getFullYear();
    if (isNaN(by)) return null;
    return new Date().getFullYear() - by;
  }, [birthData.birthDate]);

  // ── Loading / No data ───────────────────────────────────────────────────────
  const hasBirthData = Boolean(birthData?.birthDate && birthData?.birthTime);

  if (loading && !report) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-slate-400 gap-4">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-slate-300">正在生成完整报告…</p>
      </div>
    );
  }

  if (!report) {
    // 已有出生数据但尚未生成报告（分析排队中或等待启动）
    if (hasBirthData) {
      return (
        <div className="flex flex-col items-center justify-center py-32 text-slate-400 gap-4">
          <div className="w-10 h-10 border-2 border-amber-500/40 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-slate-400">正在准备分析，请点击“开始分析”启动计算…</p>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center py-32 text-slate-500 gap-3">
        <User className="w-8 h-8 opacity-30" />
        <p className="text-xs">请填写出生信息并启动分析</p>
      </div>
    );
  }

  // ── Extracted data ──────────────────────────────────────────────────────────
  const birthDT = report.inputData?.birthDateTime ?? birthData.birthDate;
  const baziScoring = report.baziScoring;
  const ziweiChart = report.ziweiChart;
  const tiebanResult = report.tiebanResult;
  const shaoziResult = report.shaoziResult;
  const huangjiResult = report.huangjiResult;
  const crossSystem = report.crossSystemReport;

  // ── 封面元信息（报告编号 = 出生时间+性别的稳定短 hash） ─────────────────────────
  const coverTime = useMemo(() => {
    if (!report.meta?.generatedTime) return '';
    try { return new Date(report.meta.generatedTime).toLocaleString('zh-CN', { hour12: false }); } catch { return ''; }
  }, [report]);
  const reportId = useMemo(() => {
    const src = `${birthDT}|${birthData.birthTime}|${birthData.gender}`;
    let h = 0;
    for (let i = 0; i < src.length; i++) h = ((h << 5) - h + src.charCodeAt(i)) | 0;
    return `XMSY-${Math.abs(h).toString(36).toUpperCase().padStart(6, '0')}`;
  }, [birthDT, birthData.birthTime, birthData.gender]);

  return (
    <div ref={containerRef} className="report-layout min-h-screen bg-slate-950 text-slate-200">
      {/* ══════════ 顶部固定区 ══════════ */}
      <header className="no-print sticky top-0 z-50 bg-slate-900/95 backdrop-blur border-b border-slate-800">
        {/* 命主信息行 */}
        <div className="flex items-center justify-between px-4 py-2 max-w-[1400px] mx-auto">
          <div className="flex items-center gap-4">
            {/* 命主标识 */}
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-amber-900/40 border border-amber-700/50 flex items-center justify-center">
                <User className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-200 leading-tight">
                  {birthData.gender || "命主"}
                </p>
                <p className="text-[10px] text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-2.5 h-2.5" />
                  {birthDT ? new Date(birthDT).toLocaleDateString("zh-CN") : birthData.birthDate}
                  {" "}
                  {birthData.birthTime}
                </p>
              </div>
            </div>

            {/* 出生地 */}
            {birthData.birthPlace && (
              <span className="hidden md:flex items-center gap-1 text-[10px] text-slate-500">
                <MapPin className="w-2.5 h-2.5" />
                {birthData.birthPlace}
              </span>
            )}

            {/* 年龄 */}
            {currentAge !== null && (
              <span className="hidden md:block text-[10px] text-slate-500">
                现年 {currentAge} 岁
              </span>
            )}
          </div>

          {/* 综合评分 + 模式切换 */}
          <div className="flex items-center gap-3">
            {/* 综合评分 */}
            <div className="flex items-center gap-2 bg-slate-800/60 rounded-lg px-3 py-1.5 border border-slate-700/50">
              <span className="text-[10px] text-slate-500">综合评分</span>
              <ScoreDisplay score={overallScore} mode="color" size="sm" showValue={true} />
              {confidencePct != null && confidencePct > 0 && (
                <span className="text-[10px] text-slate-600 border-l border-slate-700 pl-2 ml-1">
                  置信 {confidencePct}%
                </span>
              )}
            </div>

            {/* 模式切换 */}
            <button
              onClick={() => onViewModeChange(viewMode === "report" ? "panel" : "report")}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-700/50 hover:border-amber-600/50 hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer text-[11px]"
              title={viewMode === "report" ? "切换到面板模式" : "切换到报告模式"}
            >
              {viewMode === "report" ? (
                <>
                  <ToggleRight className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">报告模式</span>
                </>
              ) : (
                <>
                  <ToggleLeft className="w-4 h-4 text-slate-400" />
                  <span className="hidden sm:inline">面板模式</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 锚点导航 */}
        <div className="max-w-[1400px] mx-auto">
          <AnchorNav sections={REPORT_SECTIONS} containerRef={containerRef} />
        </div>
      </header>

      {/* ══════════ 主内容区 ══════════ */}
      <main className="max-w-[1400px] mx-auto px-4 py-4 pb-20 flex flex-col gap-6">

        {/* ══════════ 封面区 ══════════ */}
        <div className="relative overflow-hidden rounded-xl border border-amber-900/30 bg-gradient-to-br from-slate-900 via-slate-950 to-amber-950/40 px-6 py-10 lg:px-12 lg:py-14">
          <div className="absolute inset-0 opacity-[0.05] select-none pointer-events-none text-[220px] leading-none font-serif text-amber-400 flex items-center justify-center">命</div>
          <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.35em] text-amber-600/80 font-mono mb-3">Xingming Yixue Platform · Destiny Report</p>
              <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-slate-100 font-serif">星命易学平台 · 传世终身命书</h1>
              <p className="text-xs text-slate-500 mt-2 max-w-xl leading-relaxed">
                {report.meta?.sourceEditionText ?? '七政四余《星命易学》四库本 · 多系统融合推演'}
                {/* B962 修复：原为「版本前缀 + systemVersion 对象」直接插值（对象插值 →
                    渲染成 v[object Object]，打印/PDF 同样受影响）。改为**如实标注本次推算
                    所用口径**，使导出件可追溯（宿表/四余算法/闰月策略/昼夜判据）。 */}
                {report.meta?.systemVersion && (() => {
                  const sv = report.meta.systemVersion;
                  // 闰月策略记录于**紫微盘**（B960：ZiweiChart.leapMonthStrategy = 本次排盘实际生效策略）
                  const lms = report.ziweiChart?.leapMonthStrategy;
                  const leap = lms === 'next' ? '整月归下月'
                    : lms === 'split' ? '15日界·中州'
                    : lms === 'solar_term' ? '15日界·飞星' : '';
                  // B964：限法取自**盘上记录**（report.astrometricData.limitMode）
                  const lm = report.astrometricData?.limitMode;
                  const limitTxt = lm === 'DONGWEI_PALACE' ? '百六宫分限' : lm === 'DONGWEI_DEGREE' ? '一岁一度限' : '';
                  return ` · 宿表 ${formatMansionSystem(sv.mansionSystem)} · 四余 ${formatSiyuAlgorithm(sv.siyuAlgorithm)}`
                    + (leap ? ` · 闰月 ${leap}` : '')
                    + ` · 昼夜 ${sv.dayNightPrecision === false ? '传统钟点' : '天文地平'}`
                    + (limitTxt ? ` · 大限 ${limitTxt}` : '');
                })()}
              </p>
              <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-3 py-2">
                  <p className="text-[11px] text-slate-600 uppercase tracking-widest">命主</p>
                  <p className="text-xs font-bold text-slate-200 mt-0.5">{birthData.gender || '—'}</p>
                </div>
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-3 py-2">
                  <p className="text-[11px] text-slate-600 uppercase tracking-widest">出生</p>
                  <p className="text-xs font-bold text-slate-200 mt-0.5">{birthDT ? new Date(birthDT).toLocaleDateString('zh-CN') : '—'}</p>
                </div>
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-3 py-2">
                  <p className="text-[11px] text-slate-600 uppercase tracking-widest">时辰</p>
                  <p className="text-xs font-bold text-slate-200 mt-0.5">{birthData.birthTime || '—'}</p>
                </div>
                <div className="rounded-lg bg-slate-900/60 border border-slate-800 px-3 py-2">
                  <p className="text-[11px] text-slate-600 uppercase tracking-widest">现年</p>
                  <p className="text-xs font-bold text-slate-200 mt-0.5">{currentAge !== null ? `${currentAge} 岁` : '—'}</p>
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] font-mono text-slate-600">报告编号</p>
              <p className="text-[12px] font-mono text-amber-500/90 tracking-wider">{reportId}</p>
              <p className="text-[10px] font-mono text-slate-600 mt-3">生成时间</p>
              <p className="text-[11px] font-mono text-slate-400">{coverTime || '—'}</p>
            </div>
          </div>
        </div>

        {/* § 1 八字排盘与核心分析 */}
        <section id="bazi" className="report-print-section flex flex-col gap-3 scroll-mt-24">
          <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
            <span className="text-amber-400 text-lg leading-none">☰</span>
            <div>
              <h2 className="text-sm font-bold text-slate-200">§1 八字排盘与核心分析</h2>
              <p className="text-[10px] text-slate-600 mt-0.5">本命四柱·十神格局·旺衰评分</p>
            </div>
          </div>
          {report.baziChart && baziScoring ? (
            <BaziSection
              bazi={report.baziChart}
              baziScoring={baziScoring}
              comprehensiveReport={report.comprehensiveBaziReport}
              dayunDetails={baziScoring.dayunDetails}
              numingResult={report.numingResult}
              hourSensitivity={report.hourSensitivity}
            />
          ) : (
            <div className="glass-card rounded-lg p-4 border border-slate-800 text-center text-slate-500 text-xs">
              等待排盘计算...
            </div>
          )}
        </section>

        {/* § 2 紫微斗数与七政四余 */}
        <section id="ziwei-qizheng" className="report-print-section flex flex-col gap-3 scroll-mt-24">
          <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
            <span className="text-amber-400 text-lg leading-none">☆</span>
            <div>
              <h2 className="text-sm font-bold text-slate-200">§2 紫微斗数与七政四余</h2>
              <p className="text-[10px] text-slate-600 mt-0.5">紫微命盘十二宫·七政星曜分野</p>
            </div>
          </div>
          {ziweiChart || report.astrometricData ? (
            <ZiweiQizhengSection
              ziweiChart={ziweiChart}
              astroChart={report.astrometricData}
              report={report}
            />
          ) : (
            <div className="glass-card rounded-lg p-4 border border-slate-800 text-center text-slate-500 text-xs">
              紫微/七政数据暂缺
            </div>
          )}
        </section>

        {/* § 3 铁板·邵子·皇极 */}
        <section id="numerology" className="report-print-section flex flex-col gap-3 scroll-mt-24">
          <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
            <span className="text-amber-400 text-lg leading-none">☷</span>
            <div>
              <h2 className="text-sm font-bold text-slate-200">§3 铁板·邵子·皇极</h2>
              <p className="text-[10px] text-slate-600 mt-0.5">多系统数理推演对照</p>
            </div>
          </div>
          {tiebanResult || shaoziResult || huangjiResult ? (
            <NumerologySection
              tiebanResult={tiebanResult}
              shaoziResult={shaoziResult}
              huangjiResult={huangjiResult}
              kinship={kinship}
            />
          ) : (
            <div className="glass-card rounded-lg p-4 border border-slate-800 text-center text-slate-500 text-xs">
              神数推演数据暂缺
            </div>
          )}
        </section>

        {/* § 3b 大定数 / 奇门·六爻（B5314） */}
        {EXTRA_LAYOUT_SECTIONS.slice(0, 2).map((key) => {
          const sec = EXTRA_SUMMARY_SECTIONS.find((x) => x.key === key);
          if (!sec) return null;
          return (
            <section key={key} id={key} className="report-print-section flex flex-col gap-3 scroll-mt-24">
              <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
                <span className="text-amber-400 text-lg leading-none">{sec.icon}</span>
                <h2 className="text-sm font-bold text-slate-200">{sec.title}</h2>
              </div>
              {sec.render(report)}
            </section>
          );
        })}

        {/* § 4 百年大运流年详批 */}
        <section id="dayun" className="report-print-section flex flex-col gap-3 scroll-mt-24">
          <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
            <span className="text-amber-400 text-lg leading-none">⟳</span>
            <div>
              <h2 className="text-sm font-bold text-slate-200">§4 百年大运流年详批</h2>
              <p className="text-[10px] text-slate-600 mt-0.5">大限·小限·流年吉凶趋势</p>
            </div>
          </div>
          <DayunSection
            dayunDetails={baziScoring?.dayunDetails}
            lifecycleReport={report.lifecycleReport}
            currentAge={currentAge ?? undefined}
          />
        </section>

        {/* § 5 多系统交叉验证 */}
        <section id="validation" className="report-print-section flex flex-col gap-3 scroll-mt-24">
          <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
            <span className="text-amber-400 text-lg leading-none">⚖</span>
            <div>
              <h2 className="text-sm font-bold text-slate-200">§5 多系统交叉验证</h2>
              <p className="text-[10px] text-slate-600 mt-0.5">八字×紫微×七政×神数一致性校验</p>
            </div>
          </div>
          {crossSystem ? (
            <CrossValidationSection
              crossValidation={crossSystem}
              report={report}
            />
          ) : (
            <div className="glass-card rounded-lg p-4 border border-slate-800 text-center text-slate-500 text-xs">
              交叉验证数据暂缺
            </div>
          )}
        </section>

        {/* § 5b 六亲·神煞·格局 / 完整性·口径（B5314） */}
        {EXTRA_LAYOUT_SECTIONS.slice(2).map((key) => {
          const sec = EXTRA_SUMMARY_SECTIONS.find((x) => x.key === key);
          if (!sec) return null;
          return (
            <section key={key} id={key} className="report-print-section flex flex-col gap-3 scroll-mt-24">
              <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
                <span className="text-amber-400 text-lg leading-none">{sec.icon}</span>
                <h2 className="text-sm font-bold text-slate-200">{sec.title}</h2>
              </div>
              {sec.render(report)}
            </section>
          );
        })}

        {/* § 6 综合结论 */}
        <section id="conclusion" className="report-print-section flex flex-col gap-3 scroll-mt-24">
          <div className="flex items-center gap-2 py-2 mb-2 border-b border-slate-800">
            <span className="text-amber-400 text-lg leading-none">★</span>
            <div>
              <h2 className="text-sm font-bold text-slate-200">§6 综合结论</h2>
              <p className="text-[10px] text-slate-600 mt-0.5">多系统融合论断·置信评级·建议</p>
            </div>
          </div>
          <ConclusionSection
            report={report}
            comprehensiveReport={report.comprehensiveBaziReport}
            crossValidation={report.crossSystemReport}
          />
        </section>

        {/* 安全声明 */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 text-[10px] text-slate-600 flex items-start gap-2">
          <span className="text-amber-600 shrink-0">⚠</span>
          <p className="leading-relaxed">
            {report.meta?.securityDisclaimer ?? "本报告基于《星命易学》古典命理算法生成，仅供学术研究参考，切勿迷信。个人重大决策请结合现实理性判断。"}
          </p>
        </div>
      </main>

      {/* ══════════ 底部常驻验证条 ══════════ */}
      <VerificationBar
        report={report}
        lifeEvents={lifeEvents}
        kinship={kinship}
      />
    </div>
  );
}
