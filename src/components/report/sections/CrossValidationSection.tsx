/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * §5 交叉验证对比 — CrossValidationSection
 *
 * 5.1 四领域并排对比表（领域 × 系统矩阵）
 * 5.2 矛盾点详析
 * 5.3 系统间评分对比
 */

import React, { useState } from "react";
import { ChevronDown, ChevronRight, ShieldCheck, AlertTriangle } from "lucide-react";
import ScoreDisplay from "../shared/ScoreDisplay.tsx";
import type { FullXMSYReport } from "../../../engine/types.ts";
import type {
  FullCrossSystemReport,
  CrossSystemAnalysis,
} from "../../../engine/cross_system_integration.ts";

// ============================================================
// Props
// ============================================================

export interface CrossValidationSectionProps {
  crossValidation?: FullCrossSystemReport;
  report?: FullXMSYReport;
  // B5101：`kinship` 已移除 —— 本节只用 `crossValidation` / `report`，传进来的 kinship 从未读取
}

// ============================================================
// 一致性星级
// ============================================================

function agreementStars(agreement: CrossSystemAnalysis["agreement"]): string {
  switch (agreement) {
    case "strong": return "★★★";
    case "moderate": return "★★☆";
    case "weak": return "★☆☆";
    case "conflict": return "⚠冲突";
  }
}

function agreementColor(agreement: CrossSystemAnalysis["agreement"]): string {
  switch (agreement) {
    case "strong": return "#51cf66";
    case "moderate": return "#ffd43b";
    case "weak": return "#fb923c";
    case "conflict": return "#ff6b6b";
  }
}

function scoreStarStr(score: number): string {
  if (score >= 80) return "★★★★";
  if (score >= 65) return "★★★☆";
  if (score >= 45) return "★★☆☆";
  return "★☆☆☆";
}

// ============================================================
// 5.1 四领域矩阵表
// ============================================================

const DOMAIN_ICONS: Record<string, string> = {
  "事业": "🏆",
  "姻缘": "💍",
  "财运": "💰",
  "健康": "🏥",
};

function DomainMatrixTable({ domains }: { domains: CrossSystemAnalysis[] }) {
  return (
    <div className="overflow-x-auto custom-scrollbar">
      <table className="w-full text-[11px] border-collapse">
        <thead>
          <tr className="border-b border-slate-800/50">
            <th className="text-left py-2 px-2 text-slate-500 font-bold">领域</th>
            <th className="text-center py-2 px-2 text-amber-400/80 font-bold">七政四余</th>
            <th className="text-center py-2 px-2 text-red-400/80 font-bold">八字</th>
            <th className="text-center py-2 px-2 text-indigo-400/80 font-bold">紫微</th>
            <th className="text-center py-2 px-2 text-emerald-400/80 font-bold">铁板</th>
            <th className="text-center py-2 px-2 text-cyan-400/80 font-bold">邵子</th>
            <th className="text-center py-2 px-2 text-slate-400 font-bold">一致性</th>
          </tr>
        </thead>
        <tbody>
          {domains.map((d, i) => {
            const icon = DOMAIN_ICONS[d.domain] || "📊";
            const validScores = [d.qizheng.score, d.bazi.score, d.ziwei.score, d.tieban.score, d.shaozi.score].filter(s => s > 0);
            const avgScore = validScores.length > 0 ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length) : 0;
            const aColor = agreementColor(d.agreement);

            return (
              <tr key={i} className="border-b border-slate-800/30 hover:bg-white/2 transition-colors">
                {/* 领域 */}
                <td className="py-3 px-2">
                  <div className="flex items-center gap-1.5">
                    <span>{icon}</span>
                    <span className="font-bold text-slate-200">{d.domain}</span>
                  </div>
                </td>

                {/* 七政四余 */}
                <td className="py-3 px-2 text-center">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-slate-400 text-[10px]">{d.qizheng.rulingStar}</span>
                    <span className="text-amber-400 text-[10px]">{scoreStarStr(d.qizheng.score)}</span>
                    <ScoreDisplay score={d.qizheng.score} mode="bar" size="sm" showValue={false} />
                  </div>
                </td>

                {/* 八字 */}
                <td className="py-3 px-2 text-center">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-slate-400 text-[10px]">{d.bazi.shishen}</span>
                    <span className="text-red-400 text-[10px]">{scoreStarStr(d.bazi.score)}</span>
                    <ScoreDisplay score={d.bazi.score} mode="bar" size="sm" showValue={false} />
                  </div>
                </td>

                {/* 紫微 */}
                <td className="py-3 px-2 text-center">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-slate-400 text-[10px]">{d.ziwei.mainStar}</span>
                    <span className="text-indigo-400 text-[10px]">{scoreStarStr(d.ziwei.score)}</span>
                    <ScoreDisplay score={d.ziwei.score} mode="bar" size="sm" showValue={false} />
                  </div>
                </td>

                {/* 铁板 */}
                <td className="py-3 px-2 text-center">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-slate-400 text-[10px]">{d.tieban.xiantianGua || "-"}</span>
                    <span className="text-emerald-400 text-[10px]">{scoreStarStr(d.tieban.score)}</span>
                    <ScoreDisplay score={d.tieban.score} mode="bar" size="sm" showValue={false} />
                  </div>
                </td>

                {/* 邵子 */}
                <td className="py-3 px-2 text-center">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-slate-400 text-[10px]">{d.shaozi.xiantianMingGua?.upper || "-"}/{d.shaozi.xiantianMingGua?.lower || "-"}</span>
                    <span className="text-cyan-400 text-[10px]">{scoreStarStr(d.shaozi.score)}</span>
                    <ScoreDisplay score={d.shaozi.score} mode="bar" size="sm" showValue={false} />
                  </div>
                </td>

                {/* 一致性 */}
                <td className="py-3 px-2 text-center">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="font-bold" style={{ color: aColor }}>
                      {agreementStars(d.agreement)}
                    </span>
                    {d.agreement === "conflict" && (
                      <span className="text-[11px] text-red-400">⚠</span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ============================================================
// 5.2 矛盾点详析
// ============================================================

function ConflictDetail({ domain }: { domain: CrossSystemAnalysis; key?: React.Key }) {
  if (domain.agreement === "strong" && domain.conflicts.length === 0) return null;

  const isConflict = domain.agreement === "conflict" || domain.agreement === "weak";

  return (
    <div
      className="rounded-lg border p-3"
      style={{
        backgroundColor: isConflict ? "rgba(239,68,68,0.04)" : "rgba(255,212,59,0.04)",
        borderColor: isConflict ? "rgba(239,68,68,0.2)" : "rgba(255,212,59,0.15)",
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <AlertTriangle
          className="w-3.5 h-3.5"
          style={{ color: isConflict ? "#ff6b6b" : "#ffd43b" }}
        />
        <span className="text-[11px] font-bold text-slate-200">
          {domain.domain}领域{isConflict ? "系统矛盾" : "分歧提示"}
        </span>
      </div>

      {/* 各系统判定 */}
      <div className="flex flex-col gap-1.5 mb-2">
        <div className="text-[10px] text-amber-400/80">
          <span className="font-bold">七政四余：</span>
          {domain.qizheng.verdict}
          <span className="ml-1 text-amber-400">({scoreStarStr(domain.qizheng.score)})</span>
        </div>
        <div className="text-[10px] text-red-400/80">
          <span className="font-bold">八字：</span>
          {domain.bazi.verdict}
          <span className="ml-1 text-red-400">({scoreStarStr(domain.bazi.score)})</span>
        </div>
        <div className="text-[10px] text-indigo-400/80">
          <span className="font-bold">紫微：</span>
          {domain.ziwei.verdict}
          <span className="ml-1 text-indigo-400">({scoreStarStr(domain.ziwei.score)})</span>
        </div>
        <div className="text-[10px] text-emerald-400/80">
          <span className="font-bold">铁板：</span>
          {domain.tieban.verdict}
          <span className="ml-1 text-emerald-400">({scoreStarStr(domain.tieban.score)})</span>
        </div>
        <div className="text-[10px] text-cyan-400/80">
          <span className="font-bold">邵子：</span>
          {domain.shaozi.verdict}
          <span className="ml-1 text-cyan-400">({scoreStarStr(domain.shaozi.score)})</span>
        </div>
      </div>

      {/* 冲突说明 */}
      {domain.conflicts.length > 0 && (
        <div className="flex flex-col gap-1">
          {domain.conflicts.map((c, i) => (
            <div key={i} className="text-[10px] text-slate-400 flex items-start gap-1">
              <span className="text-red-400 mt-0.5">•</span>
              <span>{c}</span>
            </div>
          ))}
        </div>
      )}

      {/* 共识 */}
      <div className="mt-2 pt-2 border-t border-white/5">
        <span className="text-[10px] text-slate-500 font-bold">系统共识：</span>
        <span className="text-[10px] text-slate-400">{domain.consensus}</span>
      </div>
    </div>
  );
}

// ============================================================
// 5.3 铁板 vs 邵子条文对比
// ============================================================

function TiebanShaoziComparison({ report }: { report?: FullXMSYReport }) {
  const tieban = report?.tiebanResult;
  const shaozi = report?.shaoziResult;

  if (!tieban && !shaozi) return null;

  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-slate-800/50 bg-slate-950/30 overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors text-left"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-200">铁板 vs 邵子 六亲条文对比</span>
          {tieban && (
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-950/30 border border-amber-800/30 text-amber-400">
              铁板数：{tieban.taixuanTotal}
            </span>
          )}
          {shaozi && (
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-indigo-950/30 border border-indigo-800/30 text-indigo-400">
              邵子数：{shaozi.factSum}
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 border-t border-white/5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
            {/* 铁板 */}
            <div className="rounded-lg border border-amber-900/20 bg-amber-950/5 p-3">
              <div className="text-[10px] text-amber-400 font-bold mb-2">铁板神数</div>
              {tieban ? (
                <div className="flex flex-col gap-1 text-[10px] text-slate-400">
                  <div>太玄总数：<span className="text-amber-300 font-mono">{tieban.taixuanTotal}</span></div>
                  <div>先天卦：<span className="text-slate-300">{tieban.xiantianGua}</span></div>
                  <div>后天卦：<span className="text-slate-300">{tieban.houtianGua}</span></div>
                  <div>变爻：<span className="text-slate-300">{tieban.bianYao}</span></div>
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">暂无铁板数据</p>
              )}
            </div>

            {/* 邵子 */}
            <div className="rounded-lg border border-indigo-900/20 bg-indigo-950/5 p-3">
              <div className="text-[10px] text-indigo-400 font-bold mb-2">邵子神数</div>
              {shaozi ? (
                <div className="flex flex-col gap-1 text-[10px] text-slate-400">
                  <div>数合：<span className="text-indigo-300 font-mono">{shaozi.factSum}</span></div>
                  <div>
                    先天命卦：<span className="text-slate-300">{shaozi.xiantianMingGua ? `${shaozi.xiantianMingGua.upper}/${shaozi.xiantianMingGua.lower}` : "—"}</span>
                  </div>
                  <div>
                    三命数：<span className="text-slate-300">{shaozi.sanMingShu ? `${shaozi.sanMingShu.tianmingShu}/${shaozi.sanMingShu.dimingShu}/${shaozi.sanMingShu.renmingShu}` : "—"}</span>
                  </div>
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">暂无邵子数据</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// 交叉验证统计
// ============================================================

function CrossValidationStats({ cv }: { cv: FullCrossSystemReport }) {
  const domains = Array.isArray(cv.domains) ? cv.domains : [];
  const strongCount = domains.filter((d) => d.agreement === "strong").length;
  const moderateCount = domains.filter((d) => d.agreement === "moderate").length;
  const weakCount = domains.filter((d) => d.agreement === "weak").length;
  const conflictCount = domains.filter((d) => d.agreement === "conflict").length;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {[
        { label: "强一致", count: strongCount, color: "#51cf66", desc: "三系统同方向" },
        { label: "中等一致", count: moderateCount, color: "#ffd43b", desc: "多数同方向" },
        { label: "弱一致", count: weakCount, color: "#fb923c", desc: "系统分歧" },
        { label: "矛盾", count: conflictCount, color: "#ff6b6b", desc: "方向相反" },
      ].map((item, i) => (
        <div
          key={i}
          className="rounded-lg border p-3 text-center"
          style={{ borderColor: `${item.color}33`, backgroundColor: `${item.color}08` }}
        >
          <div className="text-lg font-bold font-mono" style={{ color: item.color }}>
            {item.count}
          </div>
          <div className="text-[10px] font-bold" style={{ color: item.color }}>
            {item.label}
          </div>
          <div className="text-[11px] text-slate-500">{item.desc}</div>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// 主组件
// ============================================================

export default function CrossValidationSection({
  crossValidation,
  report,
  // B5101：`kinship` 已移除 —— 本节只用 `crossValidation` / `report`，传进来的 kinship 从未读取
}: CrossValidationSectionProps) {
  const [showAllConflicts, setShowAllConflicts] = useState(false);

  if (!crossValidation) {
    return (
      <div className="p-4 rounded-xl border border-slate-800/50 bg-slate-950/30 text-center">
        <ShieldCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
        <p className="text-sm text-slate-500">暂无交叉验证数据</p>
      </div>
    );
  }

  /**
   * B5358 —— 与 B5357 同族：`crossValidation` 存在但 `domains/overallAgreement` 缺失时，
   * 本节 `.filter` 直接抛 TypeError、分数 `NaN%`（报告模式另一节）。
   */
  const domains = Array.isArray(crossValidation.domains) ? crossValidation.domains : [];
  const { strongestDomain, weakestDomain, summary } = crossValidation;
  const agreementScore = typeof crossValidation.overallAgreement === 'number' && Number.isFinite(crossValidation.overallAgreement)
    ? Math.round(crossValidation.overallAgreement * 100)
    : null;

  // 找出有矛盾的领域
  const conflictDomains = domains.filter(
    (d) => d.agreement === "conflict" || d.agreement === "weak" || d.conflicts.length > 0
  );
  const displayConflicts = showAllConflicts ? conflictDomains : conflictDomains.slice(0, 2);

  return (
    <div className="flex flex-col gap-4">
      {/* 标题 */}
      <div className="flex items-center gap-2 border-b border-[#1a1a3e] pb-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400" />
        <h2 className="text-base font-bold text-slate-100">§5 交叉验证对比</h2>
      </div>

      {/* 整体一致性概览 */}
      <div className="rounded-xl border border-slate-800/50 bg-slate-950/30 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10px] text-slate-500 font-bold">整体一致性</span>
          {agreementScore == null
            ? <span className="text-[10px] text-slate-500 italic">未测（缺整体一致性）</span>
            : <ScoreDisplay score={agreementScore} mode="color" size="sm" />}
        </div>
        <CrossValidationStats cv={crossValidation} />
        <div className="flex items-center gap-4 mt-3 text-[10px] text-slate-400">
          <span>
            <span className="text-emerald-400 font-bold">最强：</span>{strongestDomain}
          </span>
          <span>
            <span className="text-red-400 font-bold">最弱：</span>{weakestDomain}
          </span>
        </div>
      </div>

      {/* 5.1 四领域矩阵表 */}
      <div className="rounded-xl border border-slate-800/50 bg-slate-950/30 p-4">
        <div className="text-[10px] text-slate-500 font-bold mb-2">领域 × 系统矩阵</div>
        <DomainMatrixTable domains={domains} />
      </div>

      {/* 5.2 矛盾点详析 */}
      {conflictDomains.length > 0 && (
        <div className="rounded-xl border border-slate-800/50 bg-slate-950/30 p-4">
          <div className="text-[10px] text-slate-500 font-bold mb-3">矛盾点详析</div>
          <div className="flex flex-col gap-3">
            {displayConflicts.map((d, i) => (
              <ConflictDetail key={i} domain={d} />
            ))}
          </div>
          {conflictDomains.length > 2 && (
            <button
              className="mt-3 text-[10px] text-slate-500 hover:text-slate-300 transition-colors flex items-center gap-1"
              onClick={() => setShowAllConflicts(!showAllConflicts)}
            >
              {showAllConflicts ? "收起" : `展开全部 (${conflictDomains.length})`}
              {showAllConflicts ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      )}

      {/* 5.3 铁板 vs 邵子 */}
      <TiebanShaoziComparison report={report} />

      {/* 综合总结 */}
      <div className="rounded-lg border border-emerald-900/20 bg-emerald-950/5 p-4">
        <div className="text-[10px] text-emerald-400 font-bold mb-2">交叉验证综合结论</div>
        <p className="text-[11px] text-slate-400 leading-relaxed">{summary}</p>
      </div>
    </div>
  );
}
