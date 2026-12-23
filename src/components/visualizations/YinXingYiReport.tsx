/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 姓名音形义深度报告（G7.3c）
 * - 逐字信息卡：拼音/声调、部首五行、字形结构、字义标签
 * - 音律：声调阶梯折线 + 平仄序列 + 三通道评分条
 * - 字形：结构分布条形统计
 * - 义蕴：字义标签云
 */

import React from "react";
import { ChevronRight } from "lucide-react";
import type { YinXingYiResult } from "../../engine/name/yinxingyi.ts";
import { ELEMENT_COLORS } from "../../engine/name/sancai.ts";

const STRUCTURE_COLOR: Record<string, string> = {
  左右: "#4a90d9", 上下: "#2ecc71", 独体: "#e8872a", 半包围: "#9b59b6",
  左中右: "#e74c3c", 上中下: "#f39c12", 全包围: "#1abc9c", 品字: "#3498db",
  未知: "#666",
};

function ToneLadder({ tones }: { tones: number[] }) {
  // 声调阶梯：y = 高度（1 声最高 → 4 声最低）
  const w = 160;
  const h = 80;
  const pad = 14;
  const stepX = (w - pad * 2) / Math.max(1, tones.length - 1);
  const yOf = (t: number) => pad + ((5 - t) / 4) * (h - pad * 2);
  const pts = tones.map((t, i) => `${pad + i * stepX},${yOf(t)}`).join(" ");
  return (
    <svg width={w} height={h} className="shrink-0">
      {/* 四条声调参考线 */}
      {[1, 2, 3, 4].map((t) => (
        <line key={t} x1={pad} y1={yOf(t)} x2={w - pad} y2={yOf(t)} stroke="#1e2a44" strokeWidth="0.5" strokeDasharray="2,3" />
      ))}
      <polyline points={pts} fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinejoin="round" />
      {tones.map((t, i) => (
        <g key={i}>
          <circle cx={pad + i * stepX} cy={yOf(t)} r="3" fill="#38bdf8" />
          <text x={pad + i * stepX} y={yOf(t) - 8} textAnchor="middle" fontSize="9" fill="#94a3b8">
            {t}声
          </text>
        </g>
      ))}
    </svg>
  );
}

function ScoreBar({ label, score, color }: { label: string; score: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-slate-500 w-8 shrink-0">{label}</span>
      <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, backgroundColor: color }} />
      </div>
      <span className="text-[10px] font-mono w-7 text-right" style={{ color }}>{score}</span>
    </div>
  );
}

export default function YinXingYiReport({ report }: { report: YinXingYiResult }) {
  const notes = (list: string[]) => (
    <ul className="flex flex-col gap-1 mt-2">
      {list.map((n, i) => (
        <li key={i} className="text-[10px] text-slate-500 leading-relaxed flex items-start gap-1.5">
          <span className="text-slate-700 shrink-0 mt-0.5">·</span>
          <span>{n}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="glass-card glow-border rounded-xl p-4">
      {/* 标题 + 总分 */}
      <div className="flex items-center gap-1.5 mb-3">
        <ChevronRight className="w-3.5 h-3.5 text-purple-500" />
        <span className="text-[11px] text-slate-400 font-sans">音形义深度报告</span>
        <span className="ml-auto flex items-center gap-2">
          <ScorePill label="音" score={report.yinScore} color="#38bdf8" />
          <ScorePill label="形" score={report.xingScore} color="#e8872a" />
          <ScorePill label="义" score={report.yiScore} color="#2ecc71" />
          <span className="text-lg font-bold font-mono text-amber-300">{report.overallScore}</span>
        </span>
      </div>

      {/* 逐字信息 */}
      <div className="flex flex-wrap gap-2 mb-3">
        {report.chars.map((c, i) => (
          <div key={i} className={`flex flex-col gap-1 px-2.5 py-2 rounded-lg border ${i < 0 ? "" : ""} ${c.known ? "bg-[#0d0d1a] border-[#1a1a2e]" : "bg-red-950/20 border-red-900/40"}`}>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-serif text-slate-100">{c.char}</span>
              {c.known ? (
                <span className="text-[11px] px-1 py-px rounded bg-sky-900/40 text-sky-300 font-mono">
                  {c.pinyin} {c.tone}声
                </span>
              ) : (
                <span className="text-[11px] px-1 py-px rounded bg-red-900/40 text-red-300">未收录</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <span style={{ color: ELEMENT_COLORS[c.wuxing] || "#888" }}>
                {ELEMENT_ICON[c.wuxing] || "·"}{c.wuxing}
              </span>
              <span style={{ color: STRUCTURE_COLOR[c.structure] || "#888" }}>{c.structure}</span>
              <span className="text-slate-700">{c.bushou}</span>
              {c.strokes > 0 && <span className="text-slate-700">{c.strokes}画</span>}
            </div>
            {c.meanings.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {c.meanings.slice(0, 3).map((m, j) => (
                  <span key={j} className="text-[11px] px-1 py-px rounded bg-amber-900/25 text-amber-500/90">
                    {m}
                  </span>
                ))}
                {/* B4823：单字含义只列前 3 条 —— +N 徽标 */}
                {c.meanings.length > 3 && (
                  <span className="text-[11px] text-amber-600/60 px-1" title={c.meanings.slice(3).join('、')} data-testid="xingyi_meanings_more">
                    +{c.meanings.length - 3}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 三通道 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {/* 音 */}
        <div className="rounded-lg bg-[#0d0d1a] border border-[#1a1a2e] p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-sky-400">音律 · {report.tonePattern}</span>
            <span className="flex gap-1">
              {report.pingze.split("-").map((p, i) => (
                <span key={i} className={`text-[11px] px-1 rounded ${p === "平" ? "bg-sky-900/40 text-sky-300" : "bg-rose-900/40 text-rose-300"}`}>
                  {p}
                </span>
              ))}
            </span>
          </div>
          <div className="flex items-center gap-2 mb-1">
            <ToneLadder tones={report.chars.map((c) => (c.tone > 0 ? c.tone : 4))} />
          </div>
          <ScoreBar label="音分" score={report.yinScore} color="#38bdf8" />
          {notes(report.yinNotes)}
        </div>

        {/* 形 */}
        <div className="rounded-lg bg-[#0d0d1a] border border-[#1a1a2e] p-2.5">
          <div className="text-[10px] font-bold text-orange-400 mb-1.5">字形结构</div>
          <div className="flex flex-col gap-1 mb-1">
            {Object.entries(report.structureCounts).map(([s, count]) => (
              <div key={s} className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 w-12 shrink-0">{s}</span>
                <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(count / report.chars.length) * 100}%`, backgroundColor: STRUCTURE_COLOR[s] || "#666" }}
                  />
                </div>
                <span className="text-[11px] font-mono text-slate-600 w-4 text-right">{count}</span>
              </div>
            ))}
          </div>
          <ScoreBar label="形分" score={report.xingScore} color="#e8872a" />
          {notes(report.xingNotes)}
        </div>

        {/* 义 */}
        <div className="rounded-lg bg-[#0d0d1a] border border-[#1a1a2e] p-2.5">
          <div className="text-[10px] font-bold text-green-400 mb-1.5">字义标签</div>
          <div className="flex flex-wrap gap-1 mb-1.5">
            {Object.entries(report.meaningTags)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 8)
              .map(([tag, count]) => (
                <span key={tag} className="text-[11px] px-1.5 py-0.5 rounded-full bg-green-900/25 text-green-400/90">
                  {tag}{count > 1 ? `×${count}` : ""}
                </span>
              ))}
            {/* B4823：字义标签只列前 8 个 —— 必须明说还有更多 */}
            {Object.keys(report.meaningTags).length > 8 && (
              <span className="text-[11px] text-green-600/50 px-1 py-0.5" data-testid="xingyi_tags_more">
                共 {Object.keys(report.meaningTags).length} 个标签，列前 8 个
              </span>
            )}
            {Object.keys(report.meaningTags).length === 0 && (
              <span className="text-[11px] text-slate-700">字义标签缺失（字未收录）</span>
            )}
          </div>
          <ScoreBar label="义分" score={report.yiScore} color="#2ecc71" />
          {notes(report.yiNotes)}
        </div>
      </div>

      {/* 建议 */}
      {report.suggestions.length > 0 && (
        <div className="mt-3 pt-2 border-t border-[#1a1a2e] flex flex-col gap-1.5">
          {report.suggestions.map((s, i) => (
            <div key={i} className="flex items-start gap-2 text-[10px] text-slate-400 leading-relaxed">
              <span className="text-amber-500 shrink-0 mt-0.5">▸</span>
              <span>{s}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** 分项小徽章 */
function ScorePill({ label, score, color }: { label: string; score: number; color: string }) {
  return (
    <span className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded font-bold" style={{ color, backgroundColor: `${color}1a` }}>
      {label}{score}
    </span>
  );
}

const ELEMENT_ICON: Record<string, string> = { 木: "🌳", 火: "🔥", 土: "⛰", 金: "⚙", 水: "💧", 杂: "·" };
