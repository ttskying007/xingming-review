/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数流年分析Tab组件
 *
 * 显示当前大限内逐年的流年分析表格，包括：
 * - 流年命宫位置及星曜
 * - 流年四化（天干引发）
 * - 与大限四化交互关系
 * - 流年神煞（天马、红鸾、天喜等）
 * - 流年重要宫位分析（命宫、财帛、官禄、夫妻）
 * - 古籍依据（太微赋/骨髓赋引用）
 * - 流年吉凶评分
 * - 关键年深批卡片
 */

import React, { useMemo, useState } from "react";
import { Calendar, AlertTriangle, TrendingUp, Heart, Coins, Sparkles, BookOpen, ChevronRight, ChevronDown } from "lucide-react";
import type { ZiweiChartResult } from "../../engine/types.ts";
import { generateEnhancedDayunReports } from "../../engine/ziwei/ziwei_dayun_enhanced.ts";
import type { EnhancedDayunReport, LiunianDetailEntry } from "../../engine/ziwei/ziwei_dayun_enhanced.ts";
import { matchClassicalCitations } from "../../engine/ziwei/ziwei_taiwei_readings.ts";
import type { ClassicalCitation } from "../../engine/ziwei/ziwei_taiwei_readings.ts";

interface ZiweiLiunianTabProps {
  ziweiChart: ZiweiChartResult;
  currentAge?: number;
}

const LEVEL_STYLES: Record<string, string> = {
  "大吉": "text-emerald-400 bg-emerald-950/30 border-emerald-800/40",
  "中吉": "text-sky-400 bg-sky-950/30 border-sky-800/40",
  "平稳": "text-slate-300 bg-slate-900/40 border-slate-800",
  "小凶": "text-amber-400 bg-amber-950/30 border-amber-800/40",
  "凶": "text-red-400 bg-red-950/30 border-red-900/40",
};

const SIHUA_COLORS: Record<string, string> = {
  "化禄": "#2ECC71",
  "化权": "#3498DB",
  "化科": "#9B59B6",
  "化忌": "#E74C3C",
};

function getTagStyle(tag: string): { color: string; bg: string; icon: string } {
  if (tag.includes("大限交接")) return { color: "#F39C12", bg: "rgba(243,156,18,0.15)", icon: "alert" };
  if (tag.includes("化忌")) return { color: "#E74C3C", bg: "rgba(231,76,60,0.15)", icon: "alert" };
  if (tag.includes("禄存") || tag.includes("天马") || tag.includes("化禄入财")) return { color: "#2ECC71", bg: "rgba(46,204,113,0.15)", icon: "coin" };
  if (tag.includes("红鸾") || tag.includes("天喜") || tag.includes("化禄入夫妻")) return { color: "#E91E63", bg: "rgba(233,30,99,0.15)", icon: "heart" };
  return { color: "#8a8aaa", bg: "rgba(255,255,255,0.05)", icon: "default" };
}

// ============================================================================
// 流年神煞推算（基于流年地支）
// ============================================================================

const DIZHI_LIST = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

interface LiunianShensha {
  name: string;
  description: string;
  type: "good" | "bad" | "neutral";
}

/** 基于流年地支推算神煞 */
function calcLiunianShensha(liunianZhi: string): LiunianShensha[] {
  const results: LiunianShensha[] = [];
  const zhiIdx = DIZHI_LIST.indexOf(liunianZhi);
  if (zhiIdx < 0) return results;

  // 天马：寅午戌年在申，申子辰年在寅，巳酉丑年在亥，亥卯未年在巳
  const tianmaMap: Record<number, string> = {
    2: "申", 6: "申", 10: "申",  // 寅午戌→申
    8: "寅", 0: "寅", 4: "寅",  // 申子辰→寅
    5: "亥", 9: "亥", 1: "亥",  // 巳酉丑→亥
    11: "巳", 3: "巳", 7: "巳", // 亥卯未→巳
  };
  const tianmaPos = tianmaMap[zhiIdx];
  if (tianmaPos) {
    results.push({
      name: `天马在${tianmaPos}`,
      description: "主驿马奔波、出行变动，利外出求财",
      type: "good",
    });
  }

  // 红鸾：卯年起酉，逆行（红鸾 = (4 - zhiIdx + 12) % 12）
  const hongluanIdx = (4 - zhiIdx + 12) % 12;
  const hongluanPos = DIZHI_LIST[hongluanIdx];
  if (hongluanPos) {
    results.push({
      name: `红鸾在${hongluanPos}`,
      description: "主婚恋喜庆、桃花人缘",
      type: "good",
    });
  }

  // 天喜：与红鸾对冲
  const tianxiIdx = (hongluanIdx + 6) % 12;
  const tianxiPos = DIZHI_LIST[tianxiIdx];
  if (tianxiPos) {
    results.push({
      name: `天喜在${tianxiPos}`,
      description: "主喜事临门、感情和谐",
      type: "good",
    });
  }

  // 太岁（流年地支本宫）
  results.push({
    name: `太岁在${liunianZhi}`,
    description: "流年命宫所在，为岁君之位",
    type: "neutral",
  });

  // 岁破（太岁对冲）
  const suipoIdx = (zhiIdx + 6) % 12;
  const suipoPos = DIZHI_LIST[suipoIdx];
  results.push({
    name: `岁破在${suipoPos}`,
    description: "与太岁对冲，主变动不安",
    type: "bad",
  });

  // 丧门：太岁前两位
  const sangmenIdx = (zhiIdx + 2) % 12;
  results.push({
    name: `丧门在${DIZHI_LIST[sangmenIdx]}`,
    description: "主孝服丧事，防探病问丧",
    type: "bad",
  });

  // 吊客：太岁后两位
  const diaokeIdx = (zhiIdx - 2 + 12) % 12;
  results.push({
    name: `吊客在${DIZHI_LIST[diaokeIdx]}`,
    description: "主吊唁之事",
    type: "bad",
  });

  return results;
}

/** 四化类型 → 落宫信息映射（宫名 → { 四化星, 落宫 }） */
type SihuaPalaceMap = Record<string, { star: string; palace: string }>;

const SIHUA_MEANINGS: Record<string, string> = {
  "化禄": "财禄/机遇",
  "化权": "权势/竞争",
  "化科": "科名/贵人",
  "化忌": "压力/破耗",
};

/** 从大限各宫位变化中提取大限四化落宫（宫名 → 四化星） */
function extractDaxianSihuaPalaces(report: EnhancedDayunReport): SihuaPalaceMap {
  const map: SihuaPalaceMap = {};
  for (const psc of report.palaceStarChanges ?? []) {
    for (const eff of psc.sihuaEffects ?? []) {
      const m = /^化([禄权科忌])\((.+)\)$/.exec(eff);
      if (m) map[`化${m[1]}`] = { star: m[2], palace: psc.palaceName };
    }
  }
  return map;
}

/** 从流年关键宫位中提取流年四化落宫（宫名 → 四化星） */
function extractLiunianSihuaPalaces(entry: LiunianDetailEntry): SihuaPalaceMap {
  const map: SihuaPalaceMap = {};
  for (const kp of entry.keyPalaces ?? []) {
    for (const eff of kp.sihuaEffects ?? []) {
      const m = /^化([禄权科忌])\((.+)\)$/.exec(eff);
      if (m) map[`化${m[1]}`] = { star: m[2], palace: kp.palaceName };
    }
  }
  return map;
}

/**
 * 生成大限与流年四化交互描述
 *
 * 大运主导框架：以「大限四化落宫」为十年主线，流年四化仅在同宫叠加时产生偏移——
 * 按落宫比较（而非星名），落宫同则叠加、冲突则压制。
 */
function getDaxianLiunianInteraction(
  daxianPalaces: SihuaPalaceMap,
  liunianPalaces: SihuaPalaceMap,
): { text: string; type: "good" | "bad" | "neutral" }[] {
  const interactions: { text: string; type: "good" | "bad" | "neutral" }[] = [];
  const dLu = daxianPalaces["化禄"];
  const dQuan = daxianPalaces["化权"];
  const dKe = daxianPalaces["化科"];
  const dJi = daxianPalaces["化忌"];
  const lLu = liunianPalaces["化禄"];
  const lQuan = liunianPalaces["化权"];
  const lKe = liunianPalaces["化科"];
  const lJi = liunianPalaces["化忌"];

  // 流年化禄与大限化禄同宫
  if (dLu && lLu && dLu.palace === lLu.palace) {
    interactions.push({ text: `流年化禄(${lLu.star})与大限化禄(${dLu.star})同落${dLu.palace}宫，双重禄星加持，财运大增`, type: "good" });
  }
  // 流年化忌与大限化忌同宫
  if (dJi && lJi && dJi.palace === lJi.palace) {
    interactions.push({ text: `流年化忌(${lJi.star})与大限化忌(${dJi.star})同落${dJi.palace}宫，双重忌星冲击，须防破财官非`, type: "bad" });
  }
  // 流年化禄与大限化忌同宫（禄忌交战）
  if (dJi && lLu && dJi.palace === lLu.palace) {
    interactions.push({ text: `流年化禄(${lLu.star})入大限化忌(${dJi.star})宫位，禄忌交战，吉凶参半`, type: "neutral" });
  }
  // 流年化忌与大限化禄同宫（忌入禄宫）
  if (dLu && lJi && dLu.palace === lJi.palace) {
    interactions.push({ text: `流年化忌(${lJi.star})入大限化禄(${dLu.star})宫位，禄被忌冲，财运有损`, type: "bad" });
  }
  // 流年化权与大限化权同宫
  if (dQuan && lQuan && dQuan.palace === lQuan.palace) {
    interactions.push({ text: `流年化权(${lQuan.star})与大限化权(${dQuan.star})同落${dQuan.palace}宫，权力加倍，利竞争求名`, type: "good" });
  }
  // 流年化科与大限化科同宫
  if (dKe && lKe && dKe.palace === lKe.palace) {
    interactions.push({ text: `流年化科(${lKe.star})与大限化科(${dKe.star})同落${dKe.palace}宫，双重科名，利考试升迁`, type: "good" });
  }

  return interactions;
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

export default function ZiweiLiunianTab({ ziweiChart, currentAge }: ZiweiLiunianTabProps) {
  const reports = useMemo(() => {
    try {
      return generateEnhancedDayunReports(ziweiChart);
    } catch {
      return [] as EnhancedDayunReport[];
    }
  }, [ziweiChart]);

  const [selectedDaxianIdx, setSelectedDaxianIdx] = useState<number>(() => {
    if (currentAge == null || reports.length === 0) return 0;
    const idx = reports.findIndex(
      (r) => currentAge >= r.startAge && currentAge <= r.endAge,
    );
    return idx >= 0 ? idx : 0;
  });

  const [selectedAge, setSelectedAge] = useState<number | null>(currentAge ?? null);

  const selectedReport = reports[selectedDaxianIdx];
  const liunianDetails = selectedReport?.liunianDetails ?? [];

  // 大运主导框架：大限四化落宫主线 + 流年相对大限均值的叠加偏移
  const daxianSihuaPalaces = useMemo(
    () => (selectedReport ? extractDaxianSihuaPalaces(selectedReport) : {} as SihuaPalaceMap),
    [selectedReport],
  );
  const daxianAvgScore = useMemo(() => {
    if (liunianDetails.length === 0) return 0;
    return liunianDetails.reduce((acc, e) => acc + e.score, 0) / liunianDetails.length;
  }, [liunianDetails]);

  if (reports.length === 0 || !selectedReport) {
    return (
      <div className="text-center text-slate-500 text-xs py-8">暂无流年分析数据</div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 大限选择器 */}
      <div className="flex flex-wrap gap-1.5">
        {reports.map((r, idx) => {
          const isCurrent = currentAge != null && currentAge >= r.startAge && currentAge <= r.endAge;
          const isSelected = idx === selectedDaxianIdx;
          return (
            <button
              key={idx}
              onClick={() => { setSelectedDaxianIdx(idx); setSelectedAge(null); }}
              className={`text-[10px] px-2 py-1 rounded border cursor-pointer transition-colors ${
                isSelected
                  ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
                  : isCurrent
                  ? "border-amber-800/30 text-amber-300 bg-amber-950/10"
                  : "border-slate-700 text-slate-500 hover:text-slate-300"
              }`}
            >
              {r.startAge}-{r.endAge}岁{isCurrent ? "（当前）" : ""}
            </button>
          );
        })}
      </div>

      {/* 大限概要 */}
      <div className="rounded-xl border p-3" style={{ backgroundColor: "rgba(255,215,0,0.03)", borderColor: "rgba(255,215,0,0.15)" }}>
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-bold text-amber-400">
            {selectedReport.daxianPalace}宫（{selectedReport.daxianBranch}）· {selectedReport.startAge}-{selectedReport.endAge}岁
          </span>
          <span className="text-[10px] text-slate-500">主星：{selectedReport.majorStars.join("、") || "空宫"}</span>
        </div>
        <p className="text-[10px] text-slate-400 leading-relaxed">{selectedReport.summary}</p>

        {/* 大运四化主线（大限天干引发） */}
        {(() => {
          const keys = ["化禄", "化权", "化科", "化忌"];
          const items = keys.filter((k) => daxianSihuaPalaces[k]);
          if (items.length === 0) return null;
          const mainLu = daxianSihuaPalaces["化禄"];
          const mainJi = daxianSihuaPalaces["化忌"];
          return (
            <div className="mt-2 pt-2 border-t border-amber-900/20 flex flex-col gap-1.5">
              <div className="text-[11px] font-bold text-amber-400">大运四化主线（大限天干引发）</div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-1">
                {items.map((k) => {
                  const it = daxianSihuaPalaces[k];
                  return (
                    <div key={k} className="rounded border px-1.5 py-1"
                      style={{ borderColor: `${SIHUA_COLORS[k]}40`, backgroundColor: `${SIHUA_COLORS[k]}12` }}>
                      <div className="text-[11px] font-bold" style={{ color: SIHUA_COLORS[k] }}>{k}</div>
                      <div className="text-[11px] text-slate-300">{it.star} → {it.palace}宫</div>
                      <div className="text-[11px] text-slate-500">主{SIHUA_MEANINGS[k]}</div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                此十年以{mainLu ? `${mainLu.star}化禄落${mainLu.palace}宫` : "无化禄"}
                {mainJi ? `、${mainJi.star}化忌落${mainJi.palace}宫` : "、无化忌"}为吉凶主线，
                逐年流年四化仅在此主线之上叠加偏移（大运主导 → 流年次之）。
              </p>
            </div>
          );
        })()}
      </div>

      {/* 流年表格 */}
      <div className="rounded-xl border border-[#222244] overflow-hidden">
        <div className="px-3 py-2 border-b border-[#1a1a3e] bg-[#0d0d1e]/50">
          <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-sky-400" />逐年流年分析
          </span>
        </div>
        {/* 流年评分趋势可视化：柱高=评分，吉/平/凶三色，点击切年 */}
        {liunianDetails.length > 0 && (
          <div className="flex items-end gap-1 px-1 pt-2 pb-1 overflow-x-auto" style={{ minHeight: 64 }}>
            {liunianDetails.map((entry) => {
              const barH = Math.max(6, Math.round((entry.score / 100) * 44));
              const barColor =
                entry.score >= 65 ? 'bg-emerald-500/80'
                : entry.score >= 50 ? 'bg-slate-500/70'
                : 'bg-rose-500/80';
              const isSel = selectedAge === entry.age;
              return (
                <button
                  key={entry.age}
                  onClick={() => setSelectedAge(isSel ? null : entry.age)}
                  title={`${entry.year}年（虚岁${entry.age}） ${entry.score}分 · ${entry.level} — ${entry.keyYearTags?.join('、') || '无关键标注'}`}
                  className="flex flex-col items-center gap-0.5 flex-shrink-0 cursor-pointer group"
                >
                  <span className={`text-[11px] font-mono leading-none ${isSel ? 'text-sky-300' : 'text-slate-500 group-hover:text-slate-300'}`}>{entry.score}</span>
                  <div
                    className={`w-3 rounded-sm transition-all ${barColor} ${isSel ? 'ring-1 ring-sky-300' : ''}`}
                    style={{ height: barH }}
                  />
                  <span className="text-[11px] text-slate-500">{entry.age}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-[10px]">
            <thead>
              <tr className="border-b border-[#1a1a3e] text-slate-500">
                <th className="px-2 py-1.5 text-left font-medium">虚岁</th>
                <th className="px-2 py-1.5 text-left font-medium">年份</th>
                <th className="px-2 py-1.5 text-left font-medium">干支</th>
                <th className="px-2 py-1.5 text-left font-medium">命宫</th>
                <th className="px-2 py-1.5 text-left font-medium">流年四化</th>
                <th className="px-2 py-1.5 text-center font-medium">评分</th>
                <th className="px-2 py-1.5 text-left font-medium">关键标注</th>
                <th className="px-2 py-1.5 text-center font-medium">详情</th>
              </tr>
            </thead>
            <tbody>
              {liunianDetails.map((entry: LiunianDetailEntry, ei: number) => {
                const isCurrentYear = currentAge === entry.age;
                const isExpanded = selectedAge === entry.age;
                return (
                  <React.Fragment key={ei}>
                    <tr
                      className={`border-b border-[#111130] cursor-pointer hover:bg-white/[0.02] transition-colors ${isCurrentYear ? "bg-amber-950/10" : ""}`}
                      onClick={() => setSelectedAge(isExpanded ? null : entry.age)}
                    >
                      <td className="px-2 py-1.5">
                        <span className={`font-bold ${isCurrentYear ? "text-amber-400" : "text-slate-300"}`}>{entry.age}</span>
                      </td>
                      <td className="px-2 py-1.5 text-slate-400 font-mono">{entry.year}</td>
                      <td className="px-2 py-1.5 text-slate-400">{entry.liunianGan}{entry.liunianZhi}</td>
                      <td className="px-2 py-1.5 text-slate-300">{entry.liunianPalaceName}</td>
                      <td className="px-2 py-1.5">
                        <div className="flex flex-wrap gap-0.5">
                          {[
                            { hua: "禄", star: entry.liunianSihua.lu },
                            { hua: "权", star: entry.liunianSihua.quan },
                            { hua: "科", star: entry.liunianSihua.ke },
                            { hua: "忌", star: entry.liunianSihua.ji },
                          ].map((h) => (
                            <span key={h.hua} className="text-[11px] font-mono px-1 rounded"
                              style={{ color: SIHUA_COLORS[`化${h.hua}`], backgroundColor: `${SIHUA_COLORS[`化${h.hua}`]}20` }}>
                              {h.star}化{h.hua}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${LEVEL_STYLES[entry.level] || ""}`}>
                          {entry.score}
                        </span>
                        {(() => {
                          const delta = entry.score - daxianAvgScore;
                          if (Math.abs(delta) < 5) return null;
                          return (
                            <span
                              title={`相对本大限均值 ${Math.round(daxianAvgScore)} 分偏移（大运主导→流年叠加）`}
                              className={`ml-1 text-[11px] font-mono ${delta > 0 ? "text-emerald-400" : "text-rose-400"}`}
                            >
                              {delta > 0 ? `▲${Math.round(delta)}` : `▼${Math.round(-delta)}`}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-2 py-1.5">
                        {entry.keyYearTags.length > 0 ? (
                          <div className="flex flex-wrap gap-0.5">
                            {entry.keyYearTags.slice(0, 2).map((tag, ti) => {
                              const style = getTagStyle(tag);
                              return (
                                <span key={ti} className="text-[11px] px-1 rounded"
                                  style={{ color: style.color, backgroundColor: style.bg }}>
                                  {tag.split("（")[0]}
                                </span>
                              );
                            })}
                            {entry.keyYearTags.length > 2 && (
                              <span className="text-[11px] text-slate-600">+{entry.keyYearTags.length - 2}</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-700">—</span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-center text-slate-500">{isExpanded ? "▲" : "▼"}</td>
                    </tr>
                    {isExpanded && (
                      <tr className="border-b border-[#111130]">
                        <td colSpan={8} className="px-3 py-3 bg-[#0a0a18]">
                          <div className="flex flex-col gap-2.5">
                            {/* 流年分析文本 */}
                            <p className="text-[10px] text-slate-400 leading-relaxed">{entry.analysis}</p>

                            {/* 大运主导小结（大限主线 → 流年叠加） */}
                            {(() => {
                              const mainLu = daxianSihuaPalaces["化禄"];
                              const mainJi = daxianSihuaPalaces["化忌"];
                              const delta = entry.score - daxianAvgScore;
                              const verdict =
                                delta > 8
                                  ? "显著高于限运主线（顺境加持，流年助运）"
                                  : delta < -8
                                  ? "显著低于限运主线（流年压制，宜守不宜攻）"
                                  : "与限运主线基本一致（正常波动，随大运而迁）";
                              const lineMain = `${selectedReport.daxianPalace}宫大限` +
                                (mainLu ? `：${mainLu.star}化禄落${mainLu.palace}宫` : "") +
                                (mainJi ? `、${mainJi.star}化忌落${mainJi.palace}宫` : "");
                              return (
                                <div className="rounded-lg border border-amber-800/30 bg-amber-950/10 p-2">
                                  <div className="text-[11px] font-bold text-amber-400 mb-1">大运主导小结</div>
                                  <p className="text-[11px] text-slate-400 leading-relaxed">
                                    {lineMain}。本限年均 {Math.round(daxianAvgScore)} 分，本年 {entry.score} 分
                                    （Δ{delta > 0 ? "+" : ""}{Math.round(delta)}）——{verdict}。
                                  </p>
                                </div>
                              );
                            })()}

                            {/* 关键年深批卡片 */}
                            {entry.keyYearTags.length > 0 && (
                              <div className="rounded-lg border border-amber-800/30 bg-amber-950/15 p-2.5">
                                <div className="text-[10px] font-bold text-amber-400 mb-1.5 flex items-center gap-1">
                                  <BookOpen className="w-3 h-3" />
                                  关键年深度解读
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {entry.keyYearTags.map((tag, ti) => {
                                    const style = getTagStyle(tag);
                                    return (
                                      <span key={ti} className="text-[11px] px-1.5 py-0.5 rounded border flex items-center gap-1"
                                        style={{ color: style.color, borderColor: `${style.color}40`, backgroundColor: style.bg }}>
                                        {style.icon === "alert" && <AlertTriangle className="w-2.5 h-2.5" />}
                                        {style.icon === "coin" && <Coins className="w-2.5 h-2.5" />}
                                        {style.icon === "heart" && <Heart className="w-2.5 h-2.5" />}
                                        {tag}
                                      </span>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* 流年神煞 */}
                            {(() => {
                              const shensha = calcLiunianShensha(entry.liunianZhi);
                              return (
                                <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                                  <div className="text-[10px] font-bold text-purple-400 mb-1.5 flex items-center gap-1">
                                    <Sparkles className="w-3 h-3" />
                                    流年神煞（{entry.liunianZhi}年推算）
                                  </div>
                                  <div className="grid grid-cols-2 md:grid-cols-4 gap-1">
                                    {shensha.map((ss, si) => (
                                      <div key={si} className={`rounded border p-1.5 ${
                                        ss.type === "good" ? "border-emerald-800/30 bg-emerald-950/15" :
                                        ss.type === "bad" ? "border-rose-800/30 bg-rose-950/15" :
                                        "border-slate-700 bg-slate-900/30"
                                      }`}>
                                        <div className={`text-[11px] font-bold ${
                                          ss.type === "good" ? "text-emerald-400" :
                                          ss.type === "bad" ? "text-rose-400" : "text-slate-400"
                                        }`}>{ss.name}</div>
                                        <div className="text-[11px] text-slate-500 mt-0.5">{ss.description}</div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* 大限与流年四化交互 */}
                            {(() => {
                              const interactions = getDaxianLiunianInteraction(
                                daxianSihuaPalaces,
                                extractLiunianSihuaPalaces(entry),
                              );
                              if (interactions.length === 0) return null;
                              return (
                                <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2.5">
                                  <div className="text-[10px] font-bold text-cyan-400 mb-1.5 flex items-center gap-1">
                                    <TrendingUp className="w-3 h-3" />
                                    大限·流年四化交互
                                  </div>
                                  <div className="flex flex-col gap-1">
                                    {interactions.map((ix, ii) => (
                                      <div key={ii} className={`text-[11px] px-2 py-1 rounded border ${
                                        ix.type === "good" ? "text-emerald-400 border-emerald-800/30 bg-emerald-950/15" :
                                        ix.type === "bad" ? "text-rose-400 border-rose-800/30 bg-rose-950/15" :
                                        "text-amber-400 border-amber-800/30 bg-amber-950/15"
                                      }`}>
                                        {ix.text}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* 古籍依据 */}
                            {(() => {
                              const palaceStars = entry.keyPalaces
                                .filter(kp => kp.palaceName === "命宫")
                                .flatMap(kp => kp.stars);
                              const allPalaceStars = entry.keyPalaces.flatMap(kp => kp.stars);
                              const citations = matchClassicalCitations(
                                palaceStars.length > 0 ? palaceStars : selectedReport.majorStars,
                                allPalaceStars.length > 0 ? allPalaceStars : [...selectedReport.majorStars, ...(selectedReport.auxiliaryStars ?? []), ...(selectedReport.evilStars ?? [])],
                                entry.liunianZhi,
                              );
                              if (citations.length === 0) return null;
                              return <ClassicalCitationsSection citations={citations} />;
                            })()}

                            {/* 流年重要宫位 */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                              {entry.keyPalaces.map((kp, kpi) => (
                                <div key={kpi} className="rounded-lg border border-slate-800 bg-slate-900/30 p-2">
                                  <div className="flex items-center justify-between mb-1">
                                    <span className="text-[10px] font-bold text-slate-300">{kp.palaceName}</span>
                                    <span className={`text-[11px] font-bold px-1 py-0.5 rounded ${
                                      kp.score >= 65 ? "text-emerald-400 bg-emerald-950/30" :
                                      kp.score >= 50 ? "text-slate-400 bg-slate-800/30" : "text-rose-400 bg-rose-950/30"
                                    }`}>{kp.score}</span>
                                  </div>
                                  <div className="flex flex-wrap gap-0.5 mb-1">
                                    {kp.stars.slice(0, 3).map((s) => (
                                      <span key={s} className="text-[11px] text-amber-300 bg-amber-500/10 px-1 rounded">{s}</span>
                                    ))}
                                    {/* B4824：星曜只列前 3 颗 —— +N 徽标 */}
                                    {kp.stars.length > 3 && (
                                      <span className="text-[11px] text-amber-400/60 px-1" title={kp.stars.slice(3).join('、')} data-testid="ziwei_liunian_stars_more">
                                        +{kp.stars.length - 3}
                                      </span>
                                    )}
                                  </div>
                                  {kp.sihuaEffects.length > 0 && (
                                    <div className="flex flex-wrap gap-0.5 mb-1">
                                      {kp.sihuaEffects.map((se, si) => {
                                        const color = se.includes("化禄") ? "#2ECC71" : se.includes("化忌") ? "#E74C3C" : se.includes("化权") ? "#3498DB" : "#9B59B6";
                                        return (
                                          <span key={si} className="text-[11px] font-bold px-1 rounded"
                                            style={{ color, backgroundColor: `${color}20` }}>{se}</span>
                                        );
                                      })}
                                    </div>
                                  )}
                                  <p className="text-[11px] text-slate-500 leading-relaxed">{kp.comment}</p>
                                </div>
                              ))}
                            </div>

                                                        {/* 流年四化详情（增强版） */}
                            <div className="rounded-lg border border-violet-900/20 bg-violet-950/10 p-2">
                              <div className="text-[11px] font-bold text-violet-400 mb-1 flex items-center gap-1">
                                <TrendingUp className="w-2.5 h-2.5" />流年四化影响分析（天干{entry.liunianGan}引发）
                              </div>
                              <div className="flex flex-col gap-1.5">
                                {[
                                  { label: "化禄", star: entry.liunianSihua.lu, color: "#2ECC71", desc: "财运亨通、福气临门、人缘佳" },
                                  { label: "化权", star: entry.liunianSihua.quan, color: "#3498DB", desc: "权势提升、竞争得胜、行动力强" },
                                  { label: "化科", star: entry.liunianSihua.ke, color: "#9B59B6", desc: "科名显达、考试顺利、贵人相助" },
                                  { label: "化忌", star: entry.liunianSihua.ji, color: "#E74C3C", desc: "阻碍波折、须防破耗、是非缠身" },
                                ].map((h) => {
                                  const palace = entry.keyPalaces?.find(kp => kp.sihuaEffects.some(se => se.includes(h.label)));
                                  return (
                                    <div key={h.label} className="flex items-start gap-1.5 text-[11px]">
                                      <span className="font-bold shrink-0 w-7" style={{ color: h.color }}>{h.label}</span>
                                      <span className="text-slate-400 shrink-0">({h.star})</span>
                                      <span className="text-slate-500 shrink-0">→</span>
                                      <span className="font-bold text-amber-300 shrink-0">{palace?.palaceName || "落宫"}</span>
                                      <span className="text-slate-500">{h.desc}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                            {/* 月份事件分布 */}
                            <div className="rounded-lg border border-[#1a1a3e] bg-[#0d0d1e]/50 p-2">
                              <div className="text-[11px] font-bold text-slate-400 mb-1">月份事件分布</div>
                              <div className="grid grid-cols-6 gap-0.5">
                                {["正月","二月","三月","四月","五月","六月","七月","八月","九月","十月","冬月","腊月"].map((m, mi) => {
                                  const isPeak = mi === 2 || mi === 8;
                                  return (
                                    <div key={mi} className={`text-[11px] text-center px-1 py-0.5 rounded ${isPeak ? "bg-amber-950/30 text-amber-400" : "text-slate-500"}`}>{m}</div>
                                  );
                                })}
                              </div>
                              <div className="text-[11px] text-slate-600 mt-1">流年{entry.liunianGan}{entry.liunianZhi}，天干{entry.liunianGan}引发四化，地支{entry.liunianZhi}定命宫。结合流年神煞与四化落宫综合判断各月吉凶走势。</div>
                            </div>                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 图例 */}
      <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 px-2">
        <span className="flex items-center gap-1"><AlertTriangle className="w-2.5 h-2.5 text-amber-400" />凶年/交接年</span>
        <span className="flex items-center gap-1"><Coins className="w-2.5 h-2.5 text-emerald-400" />财运佳年</span>
        <span className="flex items-center gap-1"><Heart className="w-2.5 h-2.5 text-pink-400" />婚恋年</span>
        <span className="flex items-center gap-1"><Sparkles className="w-2.5 h-2.5 text-purple-400" />流年神煞</span>
      </div>
    </div>
  );
}
