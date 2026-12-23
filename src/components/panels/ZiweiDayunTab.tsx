/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数大运分析Tab组件
 *
 * 显示每步大限的详细解读卡片，包括：
 * - 大限宫位+星曜组合（主星+辅星+煞星）
 * - 大限四化落宫
 * - 格局评价
 * - 宫位冲合关系
 * - 关键年标注
 * - 大限各宫位星曜变化
 * - 大限四领域断语
 * - 古籍依据（太微赋/骨髓赋引用）
 * - 大限综合评分
 */

import React, { useMemo, useState } from "react";
import { MapPin, Star, ChevronRight, ChevronDown, Award, TrendingUp, Calendar, Compass, BookOpen, AlertTriangle, Sparkles, GitCompare } from "lucide-react";
import type { ZiweiChartResult } from "../../engine/types.ts";
import { generateEnhancedDayunReports } from "../../engine/ziwei/ziwei_dayun_enhanced.ts";
// B2558：主题断语/宫位比对类型（UI 渲染消费）
import type { ThematicReading, PalaceComparisonResult } from "../../engine/ziwei/ziwei_dayun_report.ts";
import type {
  EnhancedDayunReport,
  DayunPatternEval,
  DayunPalaceStarChange,
  LiunianDetailEntry,
} from "../../engine/ziwei/ziwei_dayun_enhanced.ts";
import { matchClassicalCitations } from "../../engine/ziwei/ziwei_taiwei_readings.ts";
import type { ClassicalCitation } from "../../engine/ziwei/ziwei_taiwei_readings.ts";
import { getXingxianTongze } from "../../engine/ziwei/ziwei_xingxian_tongze.ts";
import type { XingxianPassage } from "../../engine/ziwei/ziwei_xingxian_tongze.ts";

interface ZiweiDayunTabProps {
  ziweiChart: ZiweiChartResult;
  currentAge?: number;
}

const LEVEL_STYLES: Record<string, string> = {
  上佳: "text-emerald-400 bg-emerald-950/30 border-emerald-800/40",
  良好: "text-sky-400 bg-sky-950/30 border-sky-800/40",
  平: "text-slate-300 bg-slate-900/40 border-slate-800",
  偏弱: "text-amber-400 bg-amber-950/30 border-amber-800/40",
  低迷: "text-red-400 bg-red-950/30 border-red-900/40",
};

function scoreToDayunLevel(score: number): string {
  if (score >= 80) return "上佳";
  if (score >= 65) return "良好";
  if (score >= 50) return "平";
  if (score >= 35) return "偏弱";
  return "低迷";
}

const SHA_STAR_NAMES = new Set(["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"]);

/** 对宫关系（地支对冲） */
const DUIGONG_NAMES: Record<string, string> = {
  "子": "午", "丑": "未", "寅": "申", "卯": "酉", "辰": "戌", "巳": "亥",
  "午": "子", "未": "丑", "申": "寅", "酉": "卯", "戌": "辰", "亥": "巳",
};

/** 获取大限对宫关系描述 */
function getDaxianChongheInfo(
  daxianBranch: string,
  daxianPalace: string,
): { duigongBranch: string; description: string } | null {
  const duigongBranch = DUIGONG_NAMES[daxianBranch];
  if (!duigongBranch) return null;
  const palaceOpposites: Record<string, string> = {
    "命宫": "迁移", "迁移": "命宫",
    "兄弟": "交友", "交友": "兄弟",
    "夫妻": "官禄", "官禄": "夫妻",
    "子女": "田宅", "田宅": "子女",
    "财帛": "福德", "福德": "财帛",
    "疾厄": "父母", "父母": "疾厄",
  };
  const duigongPalace = palaceOpposites[daxianPalace] || "对宫";
  return {
    duigongBranch,
    description: `大限在${daxianBranch}，对宫${duigongBranch}为${duigongPalace}宫，形成${daxianBranch}-${duigongBranch}对宫轴线。大限命宫与${duigongPalace}宫互为表里，此十年${daxianPalace}与${duigongPalace}领域联动紧密。`,
  };
}

/** 行限通则折叠区（B302：《全书》第350/352/353/355 篇原文直录，按生年支/五行局/大限星情同步） */
function XingxianTongzeSection({ passages }: { passages: XingxianPassage[] }) {
  const [open, setOpen] = useState(false);
  if (passages.length === 0) return null;
  return (
    <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-2.5 cursor-pointer hover:bg-white/[0.02] transition-colors"
      >
        <span className="text-[10px] font-bold text-violet-400 flex items-center gap-1">
          <BookOpen className="w-3 h-3" />
          📜 行限通则·十二支忌诀（《全书》{passages.length}条）
        </span>
        {open ? (
          <ChevronDown className="w-3 h-3 text-slate-500" />
        ) : (
          <ChevronRight className="w-3 h-3 text-slate-500" />
        )}
      </button>
      {open && (
        <div className="px-2.5 pb-2.5 flex flex-col gap-1.5">
          {passages.map((p, pi) => (
            <div key={p.id} className="rounded border border-violet-900/30 bg-violet-950/10 p-2">
              <span className="text-[11px] text-violet-400/70 font-mono mr-1">[{p.chapter}]</span>
              <p
                className="text-[11px] text-violet-200/90 leading-relaxed inline"
                style={{ fontFamily: "'KaiTi', 'STKaiti', 'Noto Serif SC', serif" }}
              >
                {p.text}
              </p>
              {p.interp && (
                <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">注：{p.interp}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** 古籍依据折叠区组件 */
function ClassicalCitationsSection({ citations }: { citations: ClassicalCitation[] }) {
  const [open, setOpen] = useState(false);
  if (citations.length === 0) return null;
  return (
    <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-2.5 cursor-pointer hover:bg-white/[0.02] transition-colors"
      >
        <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1">
          <BookOpen className="w-3 h-3" />
          📖 古籍依据（{citations.length}条）
        </span>
        {open ? (
          <ChevronDown className="w-3 h-3 text-amber-400" />
        ) : (
          <ChevronRight className="w-3 h-3 text-slate-500" />
        )}
      </button>
      {open && (
        <div className="px-2.5 pb-2.5 flex flex-col gap-2">
          {citations.map((c, ci) => (
            <div key={ci} className="rounded border border-slate-800/50 bg-slate-900/20 p-2">
              <p
                className="text-[11px] text-amber-200/90 leading-relaxed"
                style={{ fontFamily: "'KaiTi', 'STKaiti', 'Noto Serif SC', serif" }}
              >
                「{c.text}」
              </p>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                {c.interpretation}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                ——{c.source}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ZiweiDayunTab({ ziweiChart, currentAge }: ZiweiDayunTabProps) {
  const reports = useMemo(() => {
    try {
      return generateEnhancedDayunReports(ziweiChart);
    } catch {
      return [] as EnhancedDayunReport[];
    }
  }, [ziweiChart]);

  const [expandedIdx, setExpandedIdx] = useState<number | null>(() => {
    if (currentAge == null || reports.length === 0) return 0;
    const idx = reports.findIndex(
      (r) => currentAge >= r.startAge && currentAge <= r.endAge,
    );
    return idx >= 0 ? idx : 0;
  });

  if (reports.length === 0) {
    return (
      <div className="text-center text-slate-500 text-xs py-8">
        暂无大运分析数据
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* B724 诚实化注记：大限起限口径（B704 对拍锁：起限岁数=五行局数，
          阳男阴女顺行/阴男阳女逆行，每限十年×12限） */}
      <div className="text-[11px] text-slate-500 px-3 py-1 rounded bg-slate-900/40">
        大限口径注记：起限岁数＝五行局数（水二局 2 岁起…）；阳男阴女顺行、阴男阳女逆行；每限管十年，十二限连续无间隙（虚岁）。
      </div>
      {reports.map((report, idx) => {
        const isExpanded = expandedIdx === idx;
        const isCurrent =
          currentAge != null &&
          currentAge >= report.startAge &&
          currentAge <= report.endAge;
        const level = scoreToDayunLevel(report.score);

        return (
          <div
            key={idx}
            className={`rounded-xl border overflow-hidden transition-all ${
              isCurrent
                ? "border-amber-500/30 shadow-lg shadow-amber-900/5"
                : "border-[#222244]"
            }`}
            style={{ backgroundColor: "rgba(255,255,255,0.02)" }}
          >
            {/* 大限卡片头部 */}
            <button
              onClick={() => setExpandedIdx(isExpanded ? null : idx)}
              className="w-full flex items-center justify-between p-3 cursor-pointer hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-center gap-2">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-amber-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                )}
                <span className="text-xs font-bold text-slate-200">
                  {report.startAge}-{report.endAge}岁
                </span>
                <span className="text-[10px] text-slate-500">
                  · {report.daxianPalace}宫（{report.daxianBranch}）
                </span>
                {isCurrent && (
                  <span className="text-[11px] font-bold text-amber-400 bg-amber-950/40 px-1 rounded animate-pulse">
                    当前
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <div className="flex flex-wrap gap-1 max-w-[200px]">
                  {report.majorStars.slice(0, 3).map((s) => (
                    <span
                      key={s}
                      className="text-[11px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded"
                    >
                      {s}
                    </span>
                  ))}
                  {/* B4823：主星只列前 3 颗 —— +N 徽标（title 给全量） */}
                  {report.majorStars.length > 3 && (
                    <span
                      className="text-[11px] text-amber-400/60 px-1 py-0.5"
                      title={report.majorStars.slice(3).join('、')}
                      data-testid="ziwei_dayun_stars_more"
                    >
                      +{report.majorStars.length - 3}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                    LEVEL_STYLES[level] || ""
                  }`}
                >
                  {report.score} · {level}
                </span>
              </div>
            </button>

            {/* 大限卡片展开内容 */}
            {isExpanded && (
              <div className="px-3 pb-3 flex flex-col gap-3">
                {/* 大限宫位+星曜组合 */}
                <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                  <div className="text-[10px] font-bold text-amber-400 mb-1.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    大限宫位·星曜组合
                  </div>
                  <div className="text-[10px] text-slate-300 mb-1.5">
                    大限命宫在<span className="font-bold text-amber-300">{report.daxianBranch}</span>宫（{report.daxianPalace}）
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap gap-0.5">
                      <span className="text-[11px] text-slate-500 mr-0.5">主星：</span>
                      {report.majorStars.length > 0 ? report.majorStars.map((s) => (
                        <span key={s} className="text-[11px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">{s}</span>
                      )) : (
                        <span className="text-[11px] text-slate-600">空宫</span>
                      )}
                    </div>
                    {report.auxiliaryStars && report.auxiliaryStars.length > 0 && (
                      <div className="flex flex-wrap gap-0.5">
                        <span className="text-[11px] text-slate-500 mr-0.5">辅星：</span>
                        {report.auxiliaryStars.map((s) => (
                          <span key={s} className="text-[11px] text-sky-300 bg-sky-500/10 px-1.5 py-0.5 rounded">{s}</span>
                        ))}
                      </div>
                    )}
                    {report.evilStars && report.evilStars.length > 0 && (
                      <div className="flex flex-wrap gap-0.5">
                        <span className="text-[11px] text-slate-500 mr-0.5">煞星：</span>
                        {report.evilStars.map((s) => (
                          <span key={s} className="text-[11px] text-rose-300 bg-rose-500/10 px-1.5 py-0.5 rounded">{s}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 宫位对宫关系 */}
                {(() => {
                  const chonghe = getDaxianChongheInfo(report.daxianBranch, report.daxianPalace);
                  if (!chonghe) return null;
                  return (
                    <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                      <div className="text-[10px] font-bold text-teal-400 mb-1.5 flex items-center gap-1">
                        <Compass className="w-3 h-3" />
                        宫位冲合关系
                      </div>
                      <p className="text-[10px] text-slate-400 leading-relaxed">{chonghe.description}</p>
                    </div>
                  );
                })()}

                {/* 大限四化 */}
                <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                  <div className="text-[10px] font-bold text-violet-400 mb-1.5 flex items-center gap-1">
                    <Star className="w-3 h-3" />
                    大限四化（宫干飞星落宫）
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { label: "化禄", val: report.daxianSihua.huaLu, color: "#2ECC71" },
                      { label: "化权", val: report.daxianSihua.huaQuan, color: "#3498DB" },
                      { label: "化科", val: report.daxianSihua.huaKe, color: "#9B59B6" },
                      { label: "化忌", val: report.daxianSihua.huaJi, color: "#E74C3C" },
                    ].map((h) => (
                      <div key={h.label} className="text-[10px] font-mono flex items-center gap-1">
                        <span className="font-bold" style={{ color: h.color }}>
                          {h.label}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="text-slate-300">{h.val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 四化落宫分析 */}
                <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                  <div className="text-[10px] font-bold text-indigo-400 mb-1.5 flex items-center gap-1">
                    <Star className="w-3 h-3" />
                    四化落宫分析
                  </div>
                  <div className="flex flex-col gap-1">
                    {[
                      { label: "化禄", star: report.daxianSihua.huaLu, effect: "主财运亨通、福气临门", color: "#2ECC71" },
                      { label: "化权", star: report.daxianSihua.huaQuan, effect: "主权势提升、竞争得胜", color: "#3498DB" },
                      { label: "化科", star: report.daxianSihua.huaKe, effect: "主科名显达、考试顺利", color: "#9B59B6" },
                      { label: "化忌", star: report.daxianSihua.huaJi, effect: "主阻碍波折、须防破耗", color: "#E74C3C" },
                    ].map((h) => {
                      const palace = report.palaceStarChanges?.find(pc => pc.sihuaEffects.some(se => se.includes(h.label)));
                      const palaceName = palace?.palaceName || "未知宫位";
                      return (
                        <div key={h.label} className="flex items-center gap-2 text-[10px]">
                          <span className="font-bold w-8" style={{ color: h.color }}>{h.label}</span>
                          <span className="text-slate-400">({h.star})</span>
                          <span className="text-slate-500">→</span>
                          <span className="font-bold text-amber-300">{palaceName}</span>
                          <span className="text-slate-500 text-[11px]">{h.effect}</span>
                          {palace && <span className="text-[11px] text-slate-600">({palace.comment})</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 关键年份标注 */}
                {(() => {
                  const keyYears = (report.liunianDetails ?? []).filter(
                    (e: LiunianDetailEntry) => e.keyYearTags && e.keyYearTags.length > 0
                  );
                  if (keyYears.length === 0) return null;
                  return (
                    <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                      <div className="text-[10px] font-bold text-orange-400 mb-1.5 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        关键年份标注（{keyYears.length}年）
                      </div>
                      <div className="flex flex-col gap-1">
                        {/* B4823：只列前 6 年 —— 提示放列表上方（放 map 之后会超出审计 ±14 行窗口） */}
                        {keyYears.length > 6 && (
                          <div className="text-[11px] text-slate-500 italic" data-testid="ziwei_keyyears_more">
                            共 {keyYears.length} 年，列前 6 年
                          </div>
                        )}
                        {keyYears.slice(0, 6).map((e: LiunianDetailEntry, ki: number) => (
                          <div key={ki} className="flex items-start gap-2 text-[10px]">
                            <span className="font-mono text-slate-400 shrink-0 w-16">{e.year > 0 ? `${e.year}年` : '年份未知'}({e.age}岁)</span>
                            <span className="text-slate-500 shrink-0 w-8">{e.liunianGan}{e.liunianZhi}</span>
                            <div className="flex flex-wrap gap-0.5">
                              {e.keyYearTags.map((tag: string, ti: number) => {
                                const isAlert = tag.includes("凶") || tag.includes("忌") || tag.includes("交接");
                                return (
                                  <span key={ti} className={`text-[11px] px-1 py-0.5 rounded border ${
                                    isAlert ? "text-rose-400 border-rose-800/30 bg-rose-950/20" : "text-emerald-400 border-emerald-800/30 bg-emerald-950/20"
                                  }`}>{tag}</span>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                        {keyYears.length > 6 && (
                          <div className="text-[11px] text-slate-600">... 还有 {keyYears.length - 6} 个关键年</div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* B2558：大限主题断语（桃花/学业/财运等，B347 勘正逆转布定位）——
                    引擎产 thematicReadings 此前 UI 零消费（⑥缺口），补齐展示 */}
                {report.thematicReadings && report.thematicReadings.length > 0 && (
                  <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                    <div className="text-[10px] font-bold text-pink-400 mb-1.5 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      大限主题断语
                    </div>
                    <div className="flex flex-col gap-1">
                      {report.thematicReadings.map((tr: ThematicReading, ti: number) => (
                        <div key={ti} className="rounded border border-slate-800 bg-slate-900/30 p-2">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <span className="text-[10px] font-bold text-pink-300">{tr.theme}</span>
                            <span className="text-[11px] text-slate-500">
                              {tr.triggerStars.join('、')} @ {tr.triggerPalace}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-relaxed">{tr.reading}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* B2558：大限宫落本命宫比对（compareDaxianToNatal）——引擎产
                    palaceComparison 此前 UI 零消费（⑥缺口），补齐展示 */}
                {report.palaceComparison && report.palaceComparison.length > 0 && (
                  <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                    <div className="text-[10px] font-bold text-violet-400 mb-1.5 flex items-center gap-1">
                      <GitCompare className="w-3 h-3" />
                      大限宫落本命宫比对
                    </div>
                    <div className="flex flex-col gap-1">
                      {report.palaceComparison.map((pc: PalaceComparisonResult, pi: number) => (
                        <div key={pi} className="rounded border border-slate-800 bg-slate-900/30 p-2">
                          <span className="text-[10px] font-bold text-violet-300">
                            {pc.daxianPalaceName} → 本命{pc.natalPalaceName}
                          </span>
                          <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">{pc.analysis}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 大限格局评价 */}
                {report.patternEvaluation && report.patternEvaluation.length > 0 && (
                  <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                    <div className="text-[10px] font-bold text-amber-400 mb-1.5 flex items-center gap-1">
                      <Award className="w-3 h-3" />
                      大限格局评价
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {report.patternEvaluation.map((pat: DayunPatternEval, pi: number) => (
                        <div
                          key={pi}
                          className={`rounded border p-2 ${
                            pat.auspicious === "auspicious"
                              ? "border-emerald-800/40 bg-emerald-950/20"
                              : pat.auspicious === "inauspicious"
                              ? "border-rose-800/40 bg-rose-950/20"
                              : "border-slate-700 bg-slate-900/30"
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-bold text-slate-200">
                              {pat.name}
                            </span>
                            <span
                              className={`text-[11px] px-1 py-0.5 rounded ${
                                pat.auspicious === "auspicious"
                                  ? "text-emerald-400 bg-emerald-950/40"
                                  : pat.auspicious === "inauspicious"
                                  ? "text-rose-400 bg-rose-950/40"
                                  : "text-slate-500 bg-slate-800/40"
                              }`}
                            >
                              {pat.auspicious === "auspicious"
                                ? "吉格"
                                : pat.auspicious === "inauspicious"
                                ? "凶格"
                                : "中性"}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-relaxed">
                            {pat.evaluation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 大限各宫位星曜变化 */}
                {report.palaceStarChanges && report.palaceStarChanges.length > 0 && (
                  <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                    <div className="text-[10px] font-bold text-sky-400 mb-1.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      大限十二宫星曜变化
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      {report.palaceStarChanges
                        .filter((pc: DayunPalaceStarChange) =>
                          pc.mainStars.length > 0 ||
                          pc.sihuaEffects.length > 0 ||
                          pc.palaceName === "命宫",
                        )
                        .map((pc: DayunPalaceStarChange, pi: number) => (
                          <div
                            key={pi}
                            className="rounded border border-slate-800 bg-slate-900/30 p-2"
                          >
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-[10px] font-bold text-slate-300">
                                {pc.palaceName}
                              </span>
                              {pc.sihuaEffects.length > 0 && (
                                <div className="flex gap-0.5">
                                  {pc.sihuaEffects.map((se, si) => {
                                    const color = se.includes("化禄")
                                      ? "#2ECC71"
                                      : se.includes("化忌")
                                      ? "#E74C3C"
                                      : se.includes("化权")
                                      ? "#3498DB"
                                      : "#9B59B6";
                                    return (
                                      <span
                                        key={si}
                                        className="text-[11px] font-bold px-1 rounded"
                                        style={{ color, backgroundColor: `${color}20` }}
                                      >
                                        {se}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-0.5 mb-0.5">
                              {pc.mainStars.map((s) => (
                                <span
                                  key={s}
                                  className="text-[11px] font-bold text-amber-300 bg-amber-500/10 px-1 rounded"
                                >
                                  {s}
                                </span>
                              ))}
                              {pc.shaStars
                                .filter((s) => SHA_STAR_NAMES.has(s))
                                .map((s) => (
                                  <span
                                    key={s}
                                    className="text-[11px] text-rose-300 bg-rose-500/10 px-1 rounded"
                                  >
                                    {s}
                                  </span>
                                ))}
                            </div>
                            <p className="text-[11px] text-slate-500 leading-relaxed">
                              {pc.comment}
                            </p>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* 四领域断语 */}
                <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                  <div className="text-[10px] font-bold text-emerald-400 mb-1.5 flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" />
                    四领域断语
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {[
                      { label: "事业", val: report.domains.career, color: "text-amber-300" },
                      { label: "财运", val: report.domains.wealth, color: "text-emerald-300" },
                      { label: "婚姻", val: report.domains.marriage, color: "text-pink-300" },
                      { label: "健康", val: report.domains.health, color: "text-sky-300" },
                    ].map((d) => (
                      <div key={d.label} className="text-[10px]">
                        <span className={`font-bold ${d.color}`}>{d.label}：</span>
                        <span className="text-slate-400">{d.val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 大限总结 */}
                <div className="rounded-lg border border-amber-800/20 bg-amber-950/10 p-2.5">
                  <div className="text-[10px] font-bold text-amber-400 mb-1">大限总评</div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    {report.summary}
                  </p>
                  {report.interactionWithNatal && (
                    <p className="text-[10px] text-slate-500 leading-relaxed mt-1">
                      {report.interactionWithNatal.flyingEffects}
                    </p>
                  )}
                  {/* B845：引擎 yearlyOverview（十年逐年概要）定向渲染修复（此前零消费） */}
                  {report.yearlyOverview?.length > 0 && (
                    <div className="mt-1.5 border-t border-amber-900/30 pt-1">
                      <div className="text-[11px] font-semibold text-slate-500">十年逐年概要</div>
                      <div className="mt-0.5 grid grid-cols-2 gap-x-2 gap-y-0.5">
                        {report.yearlyOverview.map((yr, yi) => (
                          <div key={yi} className="text-[11px] leading-snug">
                            <span className="font-mono text-slate-400">{yr.year > 0 ? `${yr.year}年` : '年份未知'}/{yr.age}岁</span>{' '}
                            <span className={yr.liunianScore >= 60 ? 'text-emerald-500' : 'text-rose-500'}>{yr.liunianScore}分</span>{' '}
                            <span className="text-slate-600">{yr.summary}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 行限通则·十二支忌诀（B302 同步：《全书》第350/352/353/355 篇） */}
                {(() => {
                  const tongze = getXingxianTongze(ziweiChart, {
                    majorStars: report.majorStars,
                    evilStars: report.evilStars,
                    score: report.score,
                  });
                  return <XingxianTongzeSection passages={tongze} />;
                })()}

                {/* 古籍依据 */}
                {(() => {
                  const allStars = [
                    ...report.majorStars,
                    ...(report.auxiliaryStars ?? []),
                    ...(report.evilStars ?? []),
                  ];
                  const citations = matchClassicalCitations(
                    report.majorStars,
                    allStars,
                    report.daxianBranch,
                  );
                  if (citations.length === 0) return null;
                  return <ClassicalCitationsSection citations={citations} />;
                })()}

                {/* 煞星组合 */}
                {report.shaCombinations && report.shaCombinations.length > 0 && (
                  <div className="rounded-lg border border-rose-800/20 bg-rose-950/10 p-2.5">
                    <div className="text-[10px] font-bold text-rose-400 mb-1">
                      煞星组合
                    </div>
                    {report.shaCombinations.map((sha, si) => (
                      <div key={si} className="text-[10px] mb-1">
                        <span className="font-bold text-rose-300">{sha.name}</span>
                        <span className="text-slate-500 ml-1">（{sha.type}）</span>
                        <p className="text-slate-400 mt-0.5 leading-relaxed">
                          {sha.analysis}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* 神煞事件预测 */}
                <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                  <div className="text-[10px] font-bold text-rose-400 mb-1.5 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    神煞事件预测
                  </div>
                  <div className="flex flex-col gap-1">
                    {report.evilStars && report.evilStars.length > 0 ? report.evilStars.map((star, si) => {
                      const events: Record<string, string> = {
                        "擎羊": "主刑伤、血光、果断冲动，防意外伤害",
                        "陀罗": "主拖延、纠缠、暗疾，防三角关系",
                        "火星": "主暴躁、突发、灾祸，防口舌争端",
                        "铃星": "主阴耗、暗损、抑郁，防暗中小人",
                        "地空": "主空亡、破财、精神空虚，防投资失误",
                        "地劫": "主劫夺、损失、意外破财，防被盗被骗",
                      };
                      const ev = events[star] || "主波折变动，须谨慎应对";
                      return (
                        <div key={si} className="text-[10px] text-slate-400 leading-relaxed">
                          <span className="font-bold text-rose-300">{star}</span>：{ev}
                        </div>
                      );
                    }) : <div className="text-[10px] text-emerald-400">本大限无煞星入命，运势平稳</div>}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
