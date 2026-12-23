/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * §6 综合结论 — ConclusionSection
 *
 * 综合分析报告：命格总评、核心优势/风险、关键年份、系统置信度
 */

import React from "react";
import { FileText, TrendingUp, AlertTriangle, Star, Shield } from "lucide-react";
import ScoreDisplay from "../shared/ScoreDisplay.tsx";
import type { FullXMSYReport } from "../../../engine/types.ts";
import type { FullCrossSystemReport } from "../../../engine/cross_system_integration.ts";
import type { ComprehensiveBaziReport } from "../../../engine/bazi/bazi_comprehensive_report.ts";

// ============================================================
// Props
// ============================================================

export interface ConclusionSectionProps {
  report?: FullXMSYReport;
  comprehensiveReport?: ComprehensiveBaziReport;
  crossValidation?: FullCrossSystemReport;
}

// ============================================================
// 辅助
// ============================================================

// ============================================================

function MinggeOverview({
  comprehensiveReport,
  report,
}: {
  comprehensiveReport?: ComprehensiveBaziReport;
  report?: FullXMSYReport;
}) {
  const geju = comprehensiveReport?.yongshenAnalysis?.geju;
  const dayMaster = comprehensiveReport?.dayMaster;
  const baziScoring = report?.baziScoring;

  // 从 baziScoring 获取格局名称
  const gejuName = geju?.patternName || baziScoring?.geJuName || "未定格局";
  const wangshuaiLevel = baziScoring?.wangshuaiLevel || "中和";
  const totalScore = baziScoring?.pillarSum || 0;

  // 系统间一致性
  const cv = report?.crossSystemReport;
  /**
   * B5357 —— B5356 只修了下方「系统置信度」，这行 `cvAgreement` 是同一字段的第二个副本：
   * 缺 `overallAgreement` 时同样 `NaN%`。统一只在有限数字时显示分数，否则写「未测」。
   */
  const cvAgreementRaw = cv?.overallAgreement;
  const cvAgreement = typeof cvAgreementRaw === 'number' && Number.isFinite(cvAgreementRaw)
    ? Math.round(cvAgreementRaw * 100)
    : null;

  return (
    <div className="rounded-xl border border-amber-900/20 bg-amber-950/5 p-4">
      <div className="text-[10px] text-amber-400 font-bold mb-3">命格总评</div>
      <div className="flex items-center gap-4 flex-wrap mb-3">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-500">日主</span>
          <span className="text-lg font-bold text-amber-300 font-serif">
            {dayMaster?.stem || "—"}
          </span>
          <span className="text-xs text-slate-400">
            ({dayMaster?.polarity}{dayMaster?.element})
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-500">格局</span>
          <span className="text-sm font-bold text-amber-500/80">{gejuName}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-500">旺衰</span>
          <span className="text-sm font-bold text-slate-300">{wangshuaiLevel}</span>
        </div>
        <ScoreDisplay score={totalScore} mode="color" size="sm" label="总分" />
      </div>

      {/* 格局描述 */}
      {geju?.implications && (
        <p className="text-[11px] text-slate-400 leading-relaxed">{geju.implications}</p>
      )}

      {/* 系统间一致性 */}
      {cv && (
        <div className="mt-3 pt-2 border-t border-white/5 flex items-center gap-3">
          <span className="text-[10px] text-slate-500">系统一致性</span>
          {cvAgreement == null
            ? <span className="text-[10px] text-slate-500 italic">未测（缺整体一致性）</span>
            : <ScoreDisplay score={cvAgreement} mode="bar" size="sm" />}
          {cv.strongestDomain && (
            <span className="text-[10px] text-emerald-400">强项：{cv.strongestDomain}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================
// 核心优势 & 核心风险
// ============================================================

function StrengthsRisks({
  report,
  comprehensiveReport,
}: {
  report?: FullXMSYReport;
  comprehensiveReport?: ComprehensiveBaziReport;
}) {
  const strengths: string[] = [];
  const risks: string[] = [];
  /**
   * B4487 —— **旁证不占"核心风险"的位置**。
   *
   * 现场（B4475/B4480/B4486 叠加后）：旁证最多 6 条 + 相左说明 + 时序旁证 2 条，全部塞进 `risks`，
   * 而"核心风险"卡只渲染 `risks.slice(0, 5)` ⇒ **真正的风险（八字弱点/系统矛盾/大运为忌）被挤出屏幕**。
   * 现分两栏：`risks`（真风险）与 `sideNotes`（旁证/时序旁证，单独一块、标明不计分）。
   */
  const sideNotes: string[] = [];

  // 从八字综合报告获取
  if (comprehensiveReport) {
    const dayMaster = comprehensiveReport.dayMaster;
    if (dayMaster.strengths.length > 0) {
      strengths.push(...dayMaster.strengths.slice(0, 3));
    }
    if (dayMaster.weaknesses.length > 0) {
      risks.push(...dayMaster.weaknesses.slice(0, 3));
    }
  }

  // 从交叉验证获取
  const cv = report?.crossSystemReport;
  if (cv) {
    /** B5357：`domains` 可能缺失（部分/旧报告）；缺时不能 `.filter` 崩掉整个报告模式 */
    const cvDomains = Array.isArray(cv.domains) ? cv.domains : [];
    if (cv.strongestDomain) {
      strengths.push(`${cv.strongestDomain}领域三系统一致看好`);
    }
    if (cv.weakestDomain) {
      risks.push(`${cv.weakestDomain}领域需重点关注`);
    }
    const conflictDomains = cvDomains.filter((d) => d.agreement === "conflict");
    if (conflictDomains.length > 0) {
      risks.push(`${conflictDomains.map((d) => d.domain).join("、")}领域系统矛盾，需谨慎判断`);
    }
    /**
     * B4475 —— **九系旁证**（大定九域 / 奇门用神）要能看见。
     * 只作旁证（`scoring:'not-scored'`）：说明"另外两系对这一域怎么说"，不参与上面的矛盾/一致性判断。
     */
    const secondary = cvDomains
      .flatMap((d) => (d.secondaryEvidence ?? []).map((e) => ({ domain: d.domain, ...e })))
      .slice(0, 6);
    for (const e of secondary) {
      const lv = e.level === 'good' ? '吉' : e.level === 'bad' ? '凶' : e.level === 'mid' ? '平' : '';
      const first = (e.basis ?? [])[0] ? String((e.basis ?? [])[0]).slice(0, 46) : '';
      sideNotes.push(`旁证·${e.system}「${e.sourceDomain}」${lv ? `（${lv}）` : ''}${first ? `：${first}` : ''}（${e.domain}域；不计分）`);
    }
    /**
     * B4480 —— 旁证**是否与五系同向**要单独说（只降不升、不改分）。
     * 这是"九系论证"从"陈列"变成"可比较"的最小一步。
     */
    for (const d of cvDomains) {
      const a = d.advisoryConsensus;
      if (!a || a.relation === 'aligned') continue;
      sideNotes.push(`${d.domain}域：${a.note}`);
    }
    /**
     * B4486 —— **时序旁证**（六爻/皇极）：只作整体参考，**不对应具体领域**（两系无域级原生口径）。
     * 单独一行写明范围，避免读者把它当成某一域的依据。
     */
    for (const t of (cv.temporalEvidence ?? []).slice(0, 2)) {
      const first = (t.basis ?? [])[0] ? `（${String((t.basis ?? [])[0]).slice(0, 40)}）` : '';
      sideNotes.push(`时序旁证·${t.system}：${t.verdict}${first}`);
    }
  }

  // 从大运获取当前运势
  const dayunDetails = report?.baziScoring?.dayunDetails;
  if (dayunDetails && dayunDetails.length > 0) {
    const lastDayun = dayunDetails[dayunDetails.length - 1];
    if (lastDayun.yongshenMatch === "喜") {
      strengths.push(`当前${lastDayun.dayunGanZhi}大运为喜用，总体吉利`);
    } else if (lastDayun.yongshenMatch === "忌") {
      risks.push(`当前${lastDayun.dayunGanZhi}大运为忌，多有阻碍`);
    }
  }

  /**
   * B4477 —— **论证依据（可核对）**：每个域列出已命中条文的 ID 与原文片段。
   * 只在真有条文时渲染（该盘没条文就不写，避免"看起来查过"）。
   */
  const refRows = (cv?.domains ?? [])
    .flatMap((d) => (d.evidenceRefs ?? []).map((r) => ({ domain: d.domain, ...r })))
    .slice(0, 6);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {/* 核心优势 */}
      <div className="rounded-lg border border-emerald-900/20 bg-emerald-950/5 p-3">
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[10px] text-emerald-400 font-bold">核心优势</span>
        </div>
        {strengths.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {strengths.slice(0, 5).map((s, i) => (
              <div key={i} className="text-[10px] text-slate-400 flex items-start gap-1">
                <span className="text-emerald-400 mt-0.5">•</span>
                <span>{s}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[10px] text-slate-500">待分析</p>
        )}
      </div>

      {/* 核心风险 */}
      <div className="rounded-lg border border-red-900/20 bg-red-950/5 p-3">
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
          <span className="text-[10px] text-red-400 font-bold">核心风险</span>
        </div>
        {risks.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {risks.slice(0, 5).map((r, i) => (
              <div key={i} className="text-[10px] text-slate-400 flex items-start gap-1">
                <span className="text-red-400 mt-0.5">•</span>
                <span>{r}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[10px] text-slate-500">待分析</p>
        )}
      </div>

      {/* B4487：旁证/时序旁证**单独一块**（不占核心风险的位置；明示不计分、不对应领域） */}
      {sideNotes.length > 0 && (
        <div className="md:col-span-2 rounded-lg border border-slate-800/60 bg-slate-900/20 p-3" data-testid="side_evidence">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] text-slate-400 font-bold">旁证（大定九域 / 奇门用神 / 时序：皇极·六爻 — 不计分）</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {sideNotes.slice(0, 8).map((n, i) => (
              <div key={i} className="text-[10px] text-slate-400 flex items-start gap-1">
                <span className="text-slate-500 mt-0.5">·</span>
                <span>{n}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* B4477：论证依据（引文锚，可核对） */}
      {refRows.length > 0 && (
        <div className="md:col-span-2 rounded-lg border border-slate-800/60 bg-slate-900/20 p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] text-slate-400 font-bold">论证依据（条文 ID 可核对）</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {refRows.map((r, i) => (
              <div key={`${r.system}-${r.clauseId}-${i}`} className="text-[10px] text-slate-400 flex items-start gap-1">
                <span className="text-slate-500 shrink-0">{r.domain}·{r.system}#{r.clauseId}</span>
                <span className="truncate">{r.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// 关键年份
// ============================================================

function KeyYears({ report }: { report?: FullXMSYReport }) {
  const lifecycle = report?.lifecycleReport;
  if (!lifecycle) return null;

  /** B5359：部分/旧报告的 lifecycle 可能缺 peakYears/troughYears */
  const peakYears = (Array.isArray(lifecycle.peakYears) ? lifecycle.peakYears : []).slice(0, 3);
  const troughYears = (Array.isArray(lifecycle.troughYears) ? lifecycle.troughYears : []).slice(0, 3);

  if (peakYears.length === 0 && troughYears.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-800/50 bg-slate-950/30 p-3">
      <div className="flex items-center gap-2 mb-2">
        <Star className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-[10px] text-amber-400 font-bold">关键年份</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {/* 高峰年 */}
        {peakYears.map((y, i) => (
          <div key={`peak-${i}`} className="flex items-center gap-2 text-[10px]">
            <span className="text-amber-400">★</span>
            <span className="font-mono text-slate-500">{y.year}</span>
            <span className="text-amber-300 font-serif">{y.baziLiunian}</span>
            <span className="text-slate-400">{y.age}岁</span>
            <ScoreDisplay score={y.overallScore} mode="color" size="sm" />
            <span className="text-emerald-400 text-[11px]">高峰</span>
          </div>
        ))}
        {/* 低谷年 */}
        {troughYears.map((y, i) => (
          <div key={`trough-${i}`} className="flex items-center gap-2 text-[10px]">
            <span className="text-red-400">⚠</span>
            <span className="font-mono text-slate-500">{y.year}</span>
            <span className="text-amber-300 font-serif">{y.baziLiunian}</span>
            <span className="text-slate-400">{y.age}岁</span>
            <ScoreDisplay score={y.overallScore} mode="color" size="sm" />
            <span className="text-red-400 text-[11px]">低谷</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// 系统置信度
// ============================================================

function ConfidenceBar({
  report,
  crossValidation,
}: {
  report?: FullXMSYReport;
  crossValidation?: FullCrossSystemReport;
}) {
  const diagnosis = report?.diagnosis;
  // B4495：诊断分 0–100 或 null（未测）——null 不许显示成 0（那是"最差"，不是"未知"）
  const birthTimeConfidence = diagnosis?.scores?.birth_time_confidence ?? null;
  /**
   * B5356 —— 与 B5341 同族：`crossValidation` 存在但 `overallAgreement` 缺失时
   * `Math.round(undefined*100)` ⇒ 报告模式显示 `NaN%`。
   * 只接受有限数字，否则回落算法置信度/「未测」。
   */
  const agreement = crossValidation?.overallAgreement;
  const systemConfidence = typeof agreement === 'number' && Number.isFinite(agreement)
    ? Math.round(agreement * 100)
    : diagnosis?.scores?.algorithm_confidence ?? null;

  return (
    <div className="rounded-lg border border-indigo-900/20 bg-indigo-950/5 p-3">
      <div className="flex items-center gap-2 mb-3">
        <Shield className="w-3.5 h-3.5 text-indigo-400" />
        <span className="text-[10px] text-indigo-400 font-bold">系统置信度</span>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          {systemConfidence === null ? (
            <div className="text-[10px] text-slate-500 italic" data-testid="system_confidence_unmeasured">
              系统置信度：未测（未接入算法置信度评估）
            </div>
          ) : (
          <ScoreDisplay
            score={systemConfidence}
            mode="bar"
            size="md"
            label="系统置信度"
          />
          )}
          <p className="text-[11px] text-slate-500 mt-1">
            基于{crossValidation ? "三系统交叉验证" : "算法评估"}
          </p>
        </div>
        <div>
          {birthTimeConfidence === null ? (
            <div className="text-[10px] text-slate-500 italic" data-testid="birth_time_confidence_unmeasured">
              时辰可信度：未测（本次未做边界敏感度评估）
            </div>
          ) : (
          <ScoreDisplay
            score={birthTimeConfidence}
            mode="bar"
            size="md"
            label="时辰可信度"
          />
          )}
          <p className="text-[11px] text-slate-500 mt-1">
            {diagnosis?.status === "HIGH_MATCH"
              ? "时辰高度匹配"
              : diagnosis?.status === "PARTIAL_MATCH"
              ? "时辰部分匹配"
              : "时辰待验证"}
          </p>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 主组件
// ============================================================

export default function ConclusionSection({
  report,
  comprehensiveReport,
  crossValidation,
}: ConclusionSectionProps) {
  if (!report && !comprehensiveReport) {
    return (
      <div className="p-4 rounded-xl border border-slate-800/50 bg-slate-950/30 text-center">
        <FileText className="w-8 h-8 text-slate-600 mx-auto mb-2" />
        <p className="text-sm text-slate-500">暂无综合报告数据</p>
      </div>
    );
  }

  // 优先使用 report 中的交叉验证
  const cv = crossValidation || report?.crossSystemReport;

  return (
    <div className="flex flex-col gap-4">
      {/* 标题 */}
      <div className="flex items-center gap-2 border-b border-[#1a1a3e] pb-3">
        <FileText className="w-5 h-5 text-amber-400" />
        <h2 className="text-base font-bold text-slate-100">§6 综合结论</h2>
      </div>

      {/* 命格总评 */}
      <MinggeOverview comprehensiveReport={comprehensiveReport} report={report} />

      {/* 核心优势 & 核心风险 */}
      <StrengthsRisks report={report} comprehensiveReport={comprehensiveReport} />

      {/* 关键年份 */}
      <KeyYears report={report} />

      {/* 系统置信度 */}
      <ConfidenceBar report={report} crossValidation={cv} />

      {/* 最终结论 */}
      <div className="rounded-xl border border-amber-900/20 bg-amber-950/5 p-4">
        <div className="text-[10px] text-amber-400 font-bold mb-2">综合分析报告</div>

        {/* 系统总结 */}
        {cv?.summary && (
          <p className="text-[11px] text-slate-400 leading-relaxed mb-2">{cv.summary}</p>
        )}

        {/* 格局描述 */}
        {comprehensiveReport?.yongshenAnalysis?.geju?.implications && (
          <p className="text-[11px] text-slate-400 leading-relaxed mb-2">
            {comprehensiveReport.yongshenAnalysis.geju.implications}
          </p>
        )}

        {/* 用神喜忌 */}
        {comprehensiveReport?.yongshenAnalysis && (
          <div className="flex items-center gap-4 flex-wrap mt-3 pt-2 border-t border-white/5">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">用神</span>
              <span className="text-sm font-bold text-amber-300">
                {comprehensiveReport.yongshenAnalysis.yongshen}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">喜神</span>
              <span className="text-sm font-bold text-emerald-400">
                {comprehensiveReport.yongshenAnalysis.xishen}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500">忌神</span>
              <span className="text-sm font-bold text-red-400">
                {comprehensiveReport.yongshenAnalysis.jishen}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
