/**
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余大运流年面板 — 可视化增强组件集
 *
 * 包含5个增强可视化：
 * 1. TransitMatrixSVG    — 流曜过宫矩阵（12宫×7星 SVG网格）
 * 2. LimitTimelineBar     — 限内逐年概览时间线（色块条）
 * 3. DualRingMiniChart    — 星曜宫位对比小图（双环 SVG）
 * 4. EventTimeline        — 事件预测时间轴（按领域分组）
 * 5. ShenshaStrip         — 神煞变化标注横条（可滚动badge条）
 */

import React from "react";
import type { QizhengLiunianYear } from "../../engine/qizheng/qizheng_liunian_engine.ts";

// ── 共享常量 ──

const BRANCH_ORDER = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const SEVEN_STARS = ["太阳", "太阴", "木星", "火星", "土星", "金星", "水星"];

const STAR_ABBR: Record<string, string> = {
  "太阳": "日", "太阴": "月", "木星": "木", "火星": "火",
  "土星": "土", "金星": "金", "水星": "水",
  "罗睺": "罗", "计都": "计", "紫气": "气", "月孛": "孛",
};

const ROLE_SVG_COLORS: Record<string, string> = {
  "恩": "#10b981",
  "用": "#06b6d4",
  "仇": "#f59e0b",
  "难": "#ef4444",
  "体": "#6366f1",
  "平": "#64748b",
};

const HOUSE_ORDER = [
  "命宫", "财帛", "兄弟", "田宅", "男女", "奴仆",
  "迁移", "疾厄", "官禄", "相貌", "福德", "夫妻",
];

const DIRECTION_LABEL: Record<string, string> = {
  "吉": "吉",
  "凶": "凶",
  "平": "平",
  "动而不稳": "动",
};

// ── 1. 流曜过宫矩阵 SVG ──

export function TransitMatrixSVG({
  allStarPositions,
  starsInLimit,
}: {
  allStarPositions?: { star: string; palace: string; brightness: string }[];
  starsInLimit?: { star: string; role: string; brightness: string; power: number; note: string }[];
}) {
  if (!allStarPositions || allStarPositions.length === 0) return null;

  const roleMap = new Map<string, string>();
  if (starsInLimit) {
    for (const s of starsInLimit) roleMap.set(s.star, s.role);
  }

  // palace format: "命宫(子)" → extract branch
  const palaceMap = new Map<string, string>();
  for (const sp of allStarPositions) {
    const m = sp.palace.match(/\((.+?)\)/);
    const branch = m ? m[1] : sp.palace;
    palaceMap.set(sp.star, branch);
  }

  const cellW = 34;
  const cellH = 22;
  const headerW = 28;
  const headerH = 18;
  const svgW = headerW + cellW * BRANCH_ORDER.length + 2;
  const svgH = headerH + cellH * SEVEN_STARS.length + 2;

  return (
    <div className="overflow-x-auto">
      <svg width={svgW} height={svgH} style={{ minWidth: svgW }}>
        {/* Column headers — 12 palace branches */}
        {BRANCH_ORDER.map((br, ci) => (
          <text key={`col-${ci}`} x={headerW + ci * cellW + cellW / 2} y={headerH - 5}
            textAnchor="middle" fill="#94a3b8" fontSize={9}>{br}</text>
        ))}
        {/* Row headers — 7 star abbreviations */}
        {SEVEN_STARS.map((star, ri) => (
          <text key={`row-${ri}`} x={headerW - 4} y={headerH + ri * cellH + cellH / 2 + 3}
            textAnchor="end" fill="#cbd5e1" fontSize={9}>{STAR_ABBR[star] || star}</text>
        ))}
        {/* Grid cells */}
        {SEVEN_STARS.map((star, ri) =>
          BRANCH_ORDER.map((br, ci) => {
            const starBranch = palaceMap.get(star);
            const role = roleMap.get(star) || "平";
            const isHere = starBranch === br;
            const fill = isHere ? (ROLE_SVG_COLORS[role] || ROLE_SVG_COLORS["平"]) : "#1e293b";
            return (
              <g key={`cell-${ri}-${ci}`}>
                <rect x={headerW + ci * cellW + 1} y={headerH + ri * cellH + 1}
                  width={cellW - 2} height={cellH - 2} rx={3}
                  fill={fill} opacity={isHere ? 0.55 : 0.25}
                  stroke={isHere ? fill : "#334155"} strokeWidth={isHere ? 1 : 0.5} />
                {isHere && (
                  <text x={headerW + ci * cellW + cellW / 2} y={headerH + ri * cellH + cellH / 2 + 3}
                    textAnchor="middle" fill="#f1f5f9" fontSize={10} fontWeight="bold">
                    {STAR_ABBR[star] || star}
                  </text>
                )}
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}

// ── 2. 限内逐年概览时间线 ──

export function LimitTimelineBar({
  years,
  currentYear,
}: {
  years: QizhengLiunianYear[];
  currentYear?: number;
}) {
  if (years.length === 0) return null;
  return (
    <div className="flex items-center gap-0.5 overflow-x-auto py-1">
      {years.map((y) => {
        const isCurrent = currentYear && y.year === currentYear;
        const bgColor = y.score >= 70 ? "#10b981" : y.score >= 45 ? "#f59e0b" : "#ef4444";
        return (
          <div key={y.year} className="group relative shrink-0">
            <div
              className="w-5 h-5 rounded-sm flex items-center justify-center text-[11px] text-white font-mono transition-transform hover:scale-125"
              style={{
                backgroundColor: bgColor,
                opacity: isCurrent ? 1 : 0.7,
                border: isCurrent ? "2px solid #818cf8" : "none",
              }}
            >
              {String(y.age).slice(-1)}
            </div>
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block z-20 whitespace-nowrap rounded bg-slate-900 border border-slate-700 px-2 py-1 text-[11px] text-slate-300">
              {y.year}年 · {y.age}岁 · {y.ganZhi} · {y.score}分 · {DIRECTION_LABEL[y.direction] || y.direction}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── 3. 星曜宫位对比小图 — 双环 SVG ──

export function DualRingMiniChart({
  starComparison,
}: {
  starComparison?: { star: string; natalPalace: string; currentPalace: string; change: "升" | "降" | "平" }[];
}) {
  if (!starComparison || starComparison.length === 0) return null;
  const hasChanges = starComparison.some((sc) => sc.change !== "平");
  if (!hasChanges) return null;

  const size = 100;
  const center = size / 2;
  const innerR = 26;
  const outerR = 42;

  const getAngle = (palace: string): number | null => {
    const idx = HOUSE_ORDER.indexOf(palace);
    if (idx >= 0) return (idx * 30 - 90) * (Math.PI / 180);
    const idx2 = BRANCH_ORDER.indexOf(palace);
    if (idx2 >= 0) return (idx2 * 30 - 90) * (Math.PI / 180);
    return null;
  };

  const changeColor: Record<string, string> = {
    "升": "#10b981",
    "降": "#ef4444",
    "平": "#64748b",
  };

  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={center} cy={center} r={outerR + 5} fill="none" stroke="#1e293b" strokeWidth={0.5} />
      <circle cx={center} cy={center} r={innerR - 5} fill="none" stroke="#1e293b" strokeWidth={0.5} />
      {HOUSE_ORDER.map((h, i) => {
        const angle = (i * 30 - 90) * (Math.PI / 180);
        return (
          <line key={h}
            x1={center + (innerR - 7) * Math.cos(angle)} y1={center + (innerR - 7) * Math.sin(angle)}
            x2={center + (outerR + 7) * Math.cos(angle)} y2={center + (outerR + 7) * Math.sin(angle)}
            stroke="#334155" strokeWidth={0.3} />
        );
      })}
      {starComparison.map((sc, i) => {
        const angle = getAngle(sc.natalPalace);
        if (angle === null) return null;
        const x = center + innerR * Math.cos(angle);
        const y = center + innerR * Math.sin(angle);
        return (
          <circle key={`natal-${i}`} cx={x} cy={y} r={2.5} fill="#64748b" opacity={0.7}>
            <title>{sc.star} 本命{sc.natalPalace}</title>
          </circle>
        );
      })}
      {starComparison.map((sc, i) => {
        const angle = getAngle(sc.currentPalace);
        if (angle === null) return null;
        const x = center + outerR * Math.cos(angle);
        const y = center + outerR * Math.sin(angle);
        const color = changeColor[sc.change] || "#64748b";
        return (
          <circle key={`curr-${i}`} cx={x} cy={y} r={3} fill={color}>
            <title>{sc.star} 流年{sc.currentPalace} {sc.change}</title>
          </circle>
        );
      })}
      <text x={center} y={center + 2} textAnchor="middle" fill="#475569" fontSize={6}>
        本命/流年
      </text>
    </svg>
  );
}

// ── 4. 事件预测时间轴 ──

export function EventTimeline({
  predictions,
}: {
  predictions: { domain: string; probability: "高" | "中" | "低"; description: string }[];
}) {
  if (predictions.length === 0) return null;

  const probColor: Record<string, string> = {
    "高": "#ef4444",
    "中": "#f59e0b",
    "低": "#64748b",
  };

  const groups = new Map<string, typeof predictions>();
  for (const p of predictions) {
    if (!groups.has(p.domain)) groups.set(p.domain, []);
    groups.get(p.domain)!.push(p);
  }

  return (
    <div className="flex flex-col gap-1.5">
      {Array.from(groups.entries()).map(([domain, items]) => (
        <div key={domain}>
          <div className="text-[11px] text-indigo-400 font-semibold mb-0.5">{domain}</div>
          {items.map((p, i) => (
            <div key={i} className="flex items-center gap-1.5 ml-2 mb-0.5">
              <div className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: probColor[p.probability] || "#64748b" }} />
              <span className="text-[11px] text-slate-300 leading-relaxed flex-1">{p.description}</span>
              <span className="text-[11px] px-1 rounded shrink-0"
                style={{
                  backgroundColor: (probColor[p.probability] || "#64748b") + "20",
                  color: probColor[p.probability] || "#64748b",
                }}>
                {p.probability}
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── 5. 神煞变化标注横条 ──

/** B2783 流年注记浓缩点：从全部 {ge} 形态注记字段收集非空格名（列表条带侧浓缩展示——
 *  B2779 差距①消账：16+B2778/B2780 注记在列表行可见，详情侧保持全量展开） */
export function collectLiunianNoteGe(y: QizhengLiunianYear): string[] {
  const fields = [
    y.shaxingJudao, y.suijunGansha, y.keXianStars, y.luojiSige, y.lianzhuHebi,
    y.wenwuJunchen, y.shouyiJusan, y.siyuBianGe, y.tiandiQingning, y.qunbeiZhongnan,
    y.baguaGe, y.guiFuWuShang, y.sanyuanDouBing, y.jiaJiGongXiong, y.shiEJiXiong,
    y.shaHuiXiong, y.tiangouHuagai, y.shaZhongSijiao, y.fuRenGangLing, y.sihaoQinling,
    y.tianyuanZongshu, y.huoLuoJiBeiSiQiang, y.houduan6,
  ] as { ge?: string[]; note?: string }[] | undefined[];
  const out: string[] = [];
  for (const f of fields) {
    if (f && Array.isArray(f.ge)) out.push(...f.ge);
  }
  return out;
}

export function ShenshaStrip({ yearly }: { yearly: QizhengLiunianYear[] }) {
  return (
    <div className="overflow-x-auto custom-scrollbar">
      <div className="flex gap-1 pb-1" style={{ minWidth: "max-content" }}>
        {yearly.map((y) => (
          <div key={y.year} className="shrink-0 w-12 rounded border border-slate-800 bg-slate-900/30 p-1">
            <div className="text-[11px] text-slate-500 text-center mb-0.5 font-mono">{y.year}</div>
            <div className="flex flex-col gap-0.5 items-center">
              {y.shensha.length === 0 ? (
                <span className="text-[11px] text-slate-700">—</span>
              ) : (
                y.shensha.slice(0, 5).map((s) => (
                  <span key={s.name}
                    className={`text-[11px] px-0.5 rounded leading-tight ${
                      s.type === "auspicious"
                        ? "bg-emerald-950/50 text-emerald-400"
                        : s.type === "inauspicious"
                        ? "bg-rose-950/50 text-rose-400"
                        : "bg-slate-800 text-slate-400"
                    }`}
                    title={`${s.name}: ${s.description}`}>
                    {s.name}
                  </span>
                ))
              )}
              {y.shensha.length > 5 && <span className="text-[11px] text-slate-600">+{y.shensha.length - 5}</span>}
              {(() => {
                const ges = collectLiunianNoteGe(y);
                if (!ges.length) return null;
                const show = ges.slice(0, 3);
                return (
                  <div className="flex flex-wrap gap-0.5 justify-center pt-0.5 border-t border-slate-800/60 mt-0.5">
                    {show.map((g) => (
                      <span key={g}
                        className={`text-[11px] px-0.5 rounded leading-tight ${
                          /灾|凶|冲|破|损|战|蚀|刑|空陷|劫|杀|耗/.test(g)
                            ? "bg-rose-950/60 text-rose-300"
                            : /贵|吉|连珠|合壁|清宁|至贵|丽正|合格|四强|司禄|庆会|拱|朝/.test(g)
                            ? "bg-emerald-950/60 text-emerald-300"
                            : "bg-sky-950/60 text-sky-300"
                        }`}
                        title={g}>
                        {g.length > 5 ? `${g.slice(0, 5)}…` : g}
                      </span>
                    ))}
                    {ges.length > 3 && <span className="text-[11px] text-slate-600">+{ges.length - 3}</span>}
                  </div>
                );
              })()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
