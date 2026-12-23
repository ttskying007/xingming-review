/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 六爻排盘面板
 * - 起卦方式选择（铜钱/数字/时间）
 * - 六爻可视化（六神|六亲|地支|爻象|动变）
 * - 卦名/卦辞/世应/空亡/月破/日冲标注
 */

import React, { useState, useCallback, useMemo } from "react";
import { Coins, Hash, Clock, RotateCcw, ChevronRight, Target } from "lucide-react";
import {
  castByCoin,
  castByNumber,
  castByTime,
  type LiuyaoChart,
  type YaoLine,
} from "../../engine/liuyao/index.ts";
import { evaluateLiuyaoClassics } from "../../engine/liuyao/liuyao_classic_link.ts";
import {
  analyzeWangshuai,
  getBranchElement,
  type WangshuaiAnalysis,
} from "../../engine/liuyao/liuyao_wangshuai.ts";
import ClassicEvidenceSection from "../common/ClassicEvidenceSection.tsx";

// ═══════════════════════════════════════════
// 五行颜色
// ═══════════════════════════════════════════

const EL_COLOR: Record<string, string> = {
  木: "#66bb6a", 火: "#ef5350", 土: "#d4a056", 金: "#ffd54f", 水: "#42a5f5",
};

/** 旺衰等级颜色（旺相休囚死） */
const LEVEL_COLOR: Record<string, string> = {
  旺: "#51cf66", 相: "#ffd43b", 休: "#ffa94d", 囚: "#ff8787", 死: "#c92a2a",
};

const BRANCH_ELEMENT: Record<string, string> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火",
  午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};

function elColor(el: string): string { return EL_COLOR[el] || "#aaa"; }

// ═══════════════════════════════════════════
// 爻象符号
// ═══════════════════════════════════════════

function YaoSymbol({ yin, dong }: { yin: boolean; dong: boolean }) {
  const color = dong ? "#f59e0b" : "#c8c8d8";
  const w = 48;
  const h = 14;
  const gap = 6;

  if (yin) {
    // 阴爻：两段横线
    const segW = (w - gap) / 2;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <rect x={0} y={4} width={segW} height={6} rx={2} fill={color} />
        <rect x={segW + gap} y={4} width={segW} height={6} rx={2} fill={color} />
        {dong && <circle cx={w / 2} cy={7} r={2.5} fill="#f59e0b" />}
      </svg>
    );
  }
  // 阳爻：一整条横线
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <rect x={0} y={4} width={w} height={6} rx={2} fill={color} />
      {dong && <circle cx={w / 2} cy={7} r={2.5} fill="#f59e0b" />}
    </svg>
  );
}

// ═══════════════════════════════════════════
// 单爻行
// ═══════════════════════════════════════════

function YaoRow({ yao, index }: { yao: YaoLine; index: number }) {
  const isYin = yao.yinYang === "yin";
  const dizhiEl = BRANCH_ELEMENT[yao.diZhi] || "土";

  // 状态标签
  const badges: { text: string; color: string; bg: string }[] = [];
  if (yao.isShiYao) badges.push({ text: "世", color: "#fbbf24", bg: "rgba(251,191,36,0.15)" });
  if (yao.isYingYao) badges.push({ text: "应", color: "#60a5fa", bg: "rgba(96,165,250,0.15)" });
  if (yao.isKongWang) badges.push({ text: "空", color: "#94a3b8", bg: "rgba(148,163,184,0.12)" });
  if (yao.isYuePo) badges.push({ text: "破", color: "#f87171", bg: "rgba(248,113,113,0.12)" });
  if (yao.isRiChong) badges.push({ text: "冲", color: "#fb923c", bg: "rgba(251,146,60,0.12)" });
  if (yao.isDong) badges.push({ text: "动", color: "#f59e0b", bg: "rgba(245,158,11,0.15)" });

  // 变爻信息
  let bianInfo = "";
  if (yao.isDong && yao.bianYinYang) {
    bianInfo = yao.bianYinYang === "yang" ? "→ 阳" : "→ 阴";
  }

  const posLabels = ["初", "二", "三", "四", "五", "上"];

  return (
    <div
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors ${
        yao.isShiYao
          ? "bg-amber-950/20 border border-amber-700/30"
          : yao.isYingYao
          ? "bg-blue-950/15 border border-blue-800/25"
          : "bg-[#0d0d1a] border border-[#1a1a2e]"
      }`}
    >
      {/* 爻位 */}
      <span className="text-[10px] text-slate-600 w-4 text-center font-mono shrink-0">
        {posLabels[index]}
      </span>

      {/* 六神 */}
      <span className="text-[11px] w-10 text-center shrink-0" style={{ color: "#b0b0c0" }}>
        {yao.liuShen}
      </span>

      {/* 六亲 */}
      <span className="text-[11px] w-8 text-center shrink-0 font-sans font-medium text-slate-300">
        {yao.liuQin}
      </span>

      {/* 地支 */}
      <span
        className="text-base font-bold font-serif w-6 text-center shrink-0"
        style={{ color: elColor(dizhiEl) }}
      >
        {yao.diZhi}
      </span>

      {/* 爻象 */}
      <div className="shrink-0">
        <YaoSymbol yin={isYin} dong={yao.isDong} />
      </div>

      {/* 变爻 */}
      {bianInfo && (
        <span className="text-[10px] text-amber-400 font-mono shrink-0">{bianInfo}</span>
      )}

      {/* 状态标签 */}
      <div className="flex gap-1 ml-auto shrink-0">
        {badges.map((b, i) => (
          <span
            key={i}
            className="text-[11px] px-1.5 py-0.5 rounded font-bold"
            style={{ color: b.color, backgroundColor: b.bg }}
          >
            {b.text}
          </span>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// 铜钱掷币动画
// ═══════════════════════════════════════════

function CoinThrower({ onResult }: { onResult: (results: number[][]) => void }) {
  const [currentYao, setCurrentYao] = useState(0);
  const [results, setResults] = useState<number[][]>([]);
  const [animating, setAnimating] = useState(false);
  const [coinDisplay, setCoinDisplay] = useState<number[]>([]);

  const throwCoin = useCallback(() => {
    if (animating || currentYao >= 6) return;
    setAnimating(true);

    // 模拟3枚铜钱
    const coins = [Math.random() > 0.5 ? 1 : 0, Math.random() > 0.5 ? 1 : 0, Math.random() > 0.5 ? 1 : 0];
    setCoinDisplay(coins);

    setTimeout(() => {
      setAnimating(false);
      const newResults = [...results, coins];
      setResults(newResults);
      setCurrentYao(prev => prev + 1);

      if (newResults.length === 6) {
        onResult(newResults);
      }
    }, 600);
  }, [animating, currentYao, results, onResult]);

  const reset = useCallback(() => {
    setCurrentYao(0);
    setResults([]);
    setCoinDisplay([]);
  }, []);

  const yaoLabels = ["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"];

  return (
    <div className="flex flex-col items-center gap-3 p-4 rounded-xl border border-[#2a2a4e] bg-[#0a0a18]">
      <div className="text-xs text-slate-400 font-sans">
        {currentYao < 6 ? `请掷第 ${currentYao + 1} 爻（${yaoLabels[currentYao]}）` : "六爻已掷完"}
      </div>

      {/* 铜钱显示 */}
      <div className="flex gap-3">
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-sm font-bold transition-all duration-300 ${
              animating
                ? "border-amber-400 bg-amber-950/40 animate-pulse"
                : coinDisplay.length > 0
                ? coinDisplay[i] === 1
                  ? "border-amber-500 bg-amber-900/30 text-amber-300"
                  : "border-slate-600 bg-slate-900/30 text-slate-500"
                : "border-slate-700 bg-slate-900/20 text-slate-700"
            }`}
          >
            {animating ? "?" : coinDisplay.length > 0 ? (coinDisplay[i] === 1 ? "字" : "花") : "·"}
          </div>
        ))}
      </div>

      {/* 结果说明 */}
      {coinDisplay.length > 0 && !animating && (
        <div className="text-[10px] text-slate-500 font-mono">
          {(() => {
            const sum = coinDisplay.reduce((a, b) => a + b, 0);
            if (sum === 3) return "三正 → 老阴（动）";
            if (sum === 2) return "二正一反 → 少阳（静）";
            if (sum === 1) return "一正二反 → 少阴（静）";
            return "三反 → 老阳（动）";
          })()}
        </div>
      )}

      <div className="flex gap-2">
        {currentYao < 6 && (
          <button
            onClick={throwCoin}
            disabled={animating}
            className="px-4 py-1.5 rounded-lg bg-amber-700/30 border border-amber-600/40 text-amber-300 text-xs font-bold hover:bg-amber-700/40 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 inline mr-1" />
            掷铜钱
          </button>
        )}
        {currentYao > 0 && (
          <button
            onClick={reset}
            className="px-3 py-1.5 rounded-lg bg-slate-800/50 border border-slate-700/40 text-slate-400 text-xs hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 inline mr-1" />
            重掷
          </button>
        )}
      </div>

      {/* 历史记录 */}
      {results.length > 0 && (
        <div className="flex gap-1.5">
          {results.map((r, i) => {
            const sum = r.reduce((a, b) => a + b, 0);
            const label = sum === 3 ? "阴×" : sum === 2 ? "阳" : sum === 1 ? "阴" : "阳×";
            return (
              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-[#1a1a2e] text-slate-400 font-mono">
                {label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// 旺衰曲线（G7.3a：月建日辰入卦定旺衰）
// ═══════════════════════════════════════════

function WangshuaiCurveCard({ analysis }: { analysis: WangshuaiAnalysis }) {
  const posLabels = ["初", "二", "三", "四", "五", "上"];
  return (
    <div className="glass-card glow-border rounded-xl p-4">
      <div className="flex items-center gap-1.5 mb-3">
        <ChevronRight className="w-3.5 h-3.5 text-green-500" />
        <span className="text-[11px] text-slate-400 font-sans">旺衰曲线（月建 50% + 日辰 35% + 状态修正）</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {analysis.yaoList.map((y) => {
          const levelColor = LEVEL_COLOR[y.level] || "#888";
          const el = getBranchElement(y.diZhi);
          return (
            <div key={y.position} className="flex items-center gap-2" title={y.reasons.join("；")}>
              {/* 标签列 */}
              <div className="flex items-center gap-1 w-[92px] shrink-0">
                <span className="text-[10px] text-slate-600 w-3 text-center font-mono">{posLabels[y.position]}</span>
                <span className="text-[10px] text-slate-400 w-6 text-center">{y.liuQin}</span>
                <span className="text-xs font-bold font-serif w-4 text-center" style={{ color: elColor(el) }}>
                  {y.diZhi}
                </span>
              </div>
              {/* 柱状条 */}
              <div className="flex-1 h-3.5 rounded-full bg-[#0d0d1a] border border-[#1a1a2e] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${y.score}%`,
                    backgroundColor: levelColor,
                    opacity: 0.85,
                  }}
                />
              </div>
              {/* 分数 + 等级 */}
              <div className="flex items-center gap-1.5 w-[74px] shrink-0 justify-end">
                <span className="text-[10px] font-mono text-slate-400">{y.score}</span>
                <span
                  className="text-[11px] px-1.5 py-0.5 rounded font-bold"
                  style={{ color: levelColor, backgroundColor: `${levelColor}22` }}
                >
                  {y.level}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {/* 等级图例 */}
      <div className="flex items-center gap-2.5 mt-3 pt-2 border-t border-[#1a1a2e] text-[11px] text-slate-600">
        <span className="text-slate-500">图例：</span>
        {["旺", "相", "休", "囚", "死"].map((lv) => (
          <span key={lv} className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: LEVEL_COLOR[lv] }} />
            {lv}
          </span>
        ))}
        <span className="ml-auto text-slate-700">悬停柱条查看分项依据</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// 应期分析（G7.3a：动爻逢值/逢冲/逢合）
// ═══════════════════════════════════════════

function YingqiCard({ analysis }: { analysis: WangshuaiAnalysis }) {
  const posLabels = ["初", "二", "三", "四", "五", "上"];
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const typeColor: Record<string, string> = { 逢值: "#51cf66", 逢冲: "#ff8787", 逢合: "#ffd43b" };

  return (
    <div className="glass-card glow-border rounded-xl p-4">
      <div className="flex items-center gap-1.5 mb-3">
        <ChevronRight className="w-3.5 h-3.5 text-sky-500" />
        <span className="text-[11px] text-slate-400 font-sans">应期分析（动爻逢值·逢冲·逢合，近 60 日）</span>
      </div>

      {analysis.yingqi.length === 0 ? (
        <p className="text-[11px] text-slate-500 leading-relaxed">{analysis.summary}</p>
      ) : (
        <>
          {/* 时间轴 */}
          <div className="relative pl-4 mb-3">
            <div className="absolute left-[5px] top-1 bottom-1 w-px bg-[#2a2a4e]" />
            {analysis.yingqi.map((p, i) => (
              <div key={i} className="relative flex items-center gap-2 py-1">
                <span
                  className="absolute -left-4 top-1/2 -translate-y-1/2 w-[9px] h-[9px] rounded-full border-2"
                  style={{ borderColor: typeColor[p.type] || "#888", backgroundColor: "#0d0d1a" }}
                />
                <span className="text-[10px] text-slate-500 w-12 font-mono">{fmt(p.date)}</span>
                <span className="text-[10px] text-slate-400 w-14">
                  {posLabels[p.yaoPosition]}爻{p.diZhi}
                </span>
                <span
                  className="text-[11px] px-1.5 py-0.5 rounded font-bold"
                  style={{ color: typeColor[p.type] || "#888", backgroundColor: `${typeColor[p.type] || "#888"}22` }}
                >
                  {p.type}
                </span>
                <span className="text-[11px] text-slate-600">约 {p.days} 日后</span>
              </div>
            ))}
          </div>
          {/* B2578 锚：旺衰曲线出口（WangshuaiAnalysis.curve 引擎产 UI 零消费） */}
          {analysis.curve && analysis.curve.length > 0 && (
            <div className="flex items-end gap-[3px] h-6 mb-1.5">
              {analysis.curve.map((v, vi) => (
                <div key={vi} title={`第${vi + 1}爻 旺衰 ${v}`}
                  className="w-[9px] rounded-t bg-gradient-to-t from-amber-700 to-amber-300"
                  style={{ height: `${Math.max(3, (v / 100) * 24)}px` }} />
              ))}
            </div>
          )}
          {/* B2578 锚：旺衰古籍证据链出口（classicAdjustment 黄金策/增删卜易） */}
          {analysis.classicAdjustment && analysis.classicAdjustment.evidences.length > 0 && (
            <div className="border-t border-[#1a1a2e] pt-1.5 mt-1.5">
              <ClassicEvidenceSection
                evidences={analysis.classicAdjustment.evidences}
                netAdjustment={analysis.classicAdjustment.netAdjustment}
              />
            </div>
          )}
          <p className="text-[10px] text-slate-500 leading-relaxed border-t border-[#1a1a2e] pt-2">{analysis.summary}</p>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// 主面板
// ═══════════════════════════════════════════

export default function LiuyaoPanel({ reportLiuyaoChart }: { reportLiuyaoChart?: LiuyaoChart }) {
  const [chart, setChart] = useState<LiuyaoChart | null>(null);
  const [method, setMethod] = useState<"coin" | "number" | "time">("time");
  const [question, setQuestion] = useState("");
  const [num1, setNum1] = useState(5);
  const [num2, setNum2] = useState(8);

  const handleTimeCast = useCallback(() => {
    const c = castByTime(new Date(), { question: question || undefined });
    setChart(c);
  }, [question]);

  // P2-3：综合报告出生时刻自动起卦（processor 主流程产出）
  const handleReportChart = useCallback(() => {
    if (reportLiuyaoChart) setChart(reportLiuyaoChart);
  }, [reportLiuyaoChart]);

  const handleNumberCast = useCallback(() => {
    const c = castByNumber(num1, num2, { question: question || undefined });
    setChart(c);
  }, [num1, num2, question]);

  const handleCoinResult = useCallback((results: number[][]) => {
    const c = castByCoin(results, { question: question || undefined });
    setChart(c);
  }, [question]);

  // 古籍依据：《卜筮正宗·黄金策》/《增删卜易》条文触发（W5.2）
  const classicResult = useMemo(() => chart ? evaluateLiuyaoClassics(chart) : null, [chart]);

  // 旺衰曲线 + 应期分析（G7.3a：月建/日辰入卦定旺衰，动爻逢值/逢冲/逢合断应期）
  const wangshuai = useMemo(() => (chart ? analyzeWangshuai(chart) : null), [chart]);

  return (
    <div className="flex flex-col gap-4">
      {/* 标题 */}
      <div className="flex items-center gap-2">
        <div className="w-1 h-5 rounded-full bg-amber-500" />
        <h2 className="text-sm font-bold text-slate-200 font-sans tracking-wide">六爻纳甲排盘</h2>
      </div>

      {/* 起卦区域 */}
      <div className="glass-card glow-border rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[11px] text-slate-400 font-sans">起卦方式</span>
          <div className="flex gap-1">
            {([
              { key: "time" as const, label: "时间起卦", icon: <Clock className="w-3 h-3" /> },
              { key: "number" as const, label: "数字起卦", icon: <Hash className="w-3 h-3" /> },
              { key: "coin" as const, label: "铜钱起卦", icon: <Coins className="w-3 h-3" /> },
            ]).map(m => (
              <button
                key={m.key}
                onClick={() => setMethod(m.key)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] transition-all cursor-pointer ${
                  method === m.key
                    ? "bg-amber-700/30 border border-amber-600/40 text-amber-300"
                    : "bg-[#1a1a2e] border border-[#222244] text-slate-500 hover:text-slate-300"
                }`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* P2-3：综合报告出生时刻自动起卦（processor 主流程产出） */}
        {reportLiuyaoChart && (
          <div className="mb-3">
            <button
              onClick={handleReportChart}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] border border-emerald-700/40 text-emerald-300 bg-emerald-950/20 hover:bg-emerald-950/40 transition-colors cursor-pointer"
            >
              <Clock className="w-3 h-3" />
              使用综合报告出生时刻盘（命主自动起卦）
            </button>
          </div>
        )}

        {/* 所占之事 */}
        <div className="mb-3">
          <input
            type="text"
            placeholder="所占之事（可选）"
            value={question}
            onChange={e => setQuestion(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg bg-[#0d0d1a] border border-[#222244] text-slate-300 text-xs placeholder:text-slate-700 focus:border-amber-600/50 focus:outline-none"
          />
        </div>

        {/* 起卦操作 */}
        {method === "time" && (
          <button
            onClick={handleTimeCast}
            className="w-full py-2 rounded-lg bg-gradient-to-r from-amber-700/30 to-amber-600/20 border border-amber-600/40 text-amber-300 text-xs font-bold hover:from-amber-700/40 transition-colors cursor-pointer"
          >
            <Clock className="w-4 h-4 inline mr-1.5" />
            以当前时间起卦
          </button>
        )}

        {method === "number" && (
          <div className="flex flex-col gap-2">
            <div className="flex gap-2 items-center">
              <input
                type="number"
                min={1}
                value={num1}
                onChange={e => setNum1(Number(e.target.value) || 1)}
                className="w-20 px-2 py-1.5 rounded-lg bg-[#0d0d1a] border border-[#222244] text-slate-300 text-xs text-center focus:border-amber-600/50 focus:outline-none"
              />
              <span className="text-slate-600 text-xs">+</span>
              <input
                type="number"
                min={1}
                value={num2}
                onChange={e => setNum2(Number(e.target.value) || 1)}
                className="w-20 px-2 py-1.5 rounded-lg bg-[#0d0d1a] border border-[#222244] text-slate-300 text-xs text-center focus:border-amber-600/50 focus:outline-none"
              />
              <button
                onClick={handleNumberCast}
                className="flex-1 py-1.5 rounded-lg bg-gradient-to-r from-amber-700/30 to-amber-600/20 border border-amber-600/40 text-amber-300 text-xs font-bold hover:from-amber-700/40 transition-colors cursor-pointer"
              >
                <Hash className="w-3.5 h-3.5 inline mr-1" />
                数字起卦
              </button>
            </div>
            <div className="text-[11px] text-slate-600 font-mono">
              上卦={num1}÷8余{num1 % 8 || 8} | 下卦={num2}÷8余{num2 % 8 || 8} | 动爻=({num1}+{num2})÷6余{(num1 + num2) % 6 || 6}
            </div>
          </div>
        )}

        {method === "coin" && (
          <CoinThrower onResult={handleCoinResult} />
        )}
      </div>

      {/* 排盘结果 */}
      {chart && (
        <>
          {/* 卦象信息 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-amber-300 font-serif">
                  {chart.hexagram.name}
                </h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1a1a2e] text-slate-400">
                    {chart.guaGong}
                  </span>
                  {/* B934 显示补建：卦身（guaShen）此前算了不显示 */}
                  {chart.guaShen && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/40 text-amber-400 border border-amber-900/40">
                      卦身 {chart.guaShen}
                    </span>
                  )}
                  <span className="text-[10px] text-slate-600">
                    {chart.upperTrigram.symbol}{chart.upperTrigram.name}上 {chart.lowerTrigram.symbol}{chart.lowerTrigram.name}下
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500 font-mono">
                  {chart.dayGan}{chart.dayBranch}日 {chart.monthBranch}月
                </div>
                {/* B934 显示补建：起卦时间（castTime）此前算了不显示 */}
                {chart.castTime && (
                  <div className="text-[11px] text-slate-600 font-mono">
                    起卦 {new Date(chart.castTime).toLocaleString('zh-CN', { hour12: false })}
                  </div>
                )}
                {chart.bianHexagram && (
                  <div className="text-[10px] text-amber-500/80 mt-0.5">
                    变卦：{chart.bianHexagram.name}
                  </div>
                )}
              </div>
            </div>

            {/* 卦辞 */}
            <div className="text-[11px] text-slate-400 leading-relaxed mb-1 border-l-2 border-amber-700/30 pl-2.5">
              <span className="text-amber-600/80 font-sans">卦辞：</span>
              {chart.hexagram.judgment}
            </div>
            <div className="text-[11px] text-slate-500 leading-relaxed border-l-2 border-indigo-700/30 pl-2.5">
              <span className="text-indigo-500/80 font-sans">大象：</span>
              {chart.hexagram.xiang}
            </div>
          </div>

          {/* 六爻排盘 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-2">
              <ChevronRight className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] text-slate-400 font-sans">六爻排盘</span>
              <span className="text-[11px] text-slate-700 font-mono ml-auto">
                世={chart.shiYao + 1}爻 应={chart.yingYao + 1}爻
              </span>
            </div>

            {/* 表头 */}
            <div className="flex items-center gap-2 px-3 py-1 text-[11px] text-slate-600 font-mono">
              <span className="w-4 text-center">位</span>
              <span className="w-10 text-center">六神</span>
              <span className="w-8 text-center">六亲</span>
              <span className="w-6 text-center">地支</span>
              <span className="w-12 text-center">爻象</span>
              <span className="w-8 text-center">变</span>
              <span className="ml-auto">状态</span>
            </div>

            {/* 六爻（从上到下显示，符合传统排盘习惯） */}
            <div className="flex flex-col gap-1">
              {[5, 4, 3, 2, 1, 0].map(pos => {
                const yao = chart.yaoLines[pos];
                if (!yao) return null;
                return (
                  <React.Fragment key={pos}>
                    <YaoRow yao={yao} index={pos} />
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* 旺衰曲线（G7.3a） */}
          {wangshuai && <WangshuaiCurveCard analysis={wangshuai} />}

          {/* 归类断事：按事项取用神六亲，断旺衰/空破/动变（分类占卜） */}
          {wangshuai && chart && <LiuyaoCategorizedDivination chart={chart} wangshuai={wangshuai} />}

          {/* 应期分析（G7.3a） */}
          {wangshuai && <YingqiCard analysis={wangshuai} />}

          {/* 简要解读 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-2">
              <ChevronRight className="w-3.5 h-3.5 text-indigo-500" />
              <span className="text-[11px] text-slate-400 font-sans">排盘摘要</span>
            </div>
            <pre className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-wrap font-sans">
              {chart.summary}
            </pre>
          </div>

          {/* 古籍依据 */}
          {classicResult && classicResult.evidences.length > 0 && (
            <div className="glass-card glow-border rounded-xl p-4">
              {/* B2578 锚：盘面格局特征出口（LiuyaoClassicResult.features 引擎产 UI 零消费） */}
              {classicResult.features.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  {classicResult.features.map((ft, fi) => (
                    <span key={fi}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-[#1a2436] border border-[#2a3e5e] text-sky-300/80">
                      {ft}
                    </span>
                  ))}
                </div>
              )}
              <ClassicEvidenceSection
                evidences={classicResult.evidences}
                netAdjustment={classicResult.netAdjustment}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// 归类断事（分类占卜）：按事项取用神六亲
// ═══════════════════════════════════════════

/** 事项 → 用神六亲 映射（纳甲六亲取用神定式） */
const LIUYAO_CATEGORIES: { cat: string; qin: string; desc: string }[] = [
  { cat: "婚姻", qin: "妻财", desc: "男占妻取妻财为用神" },
  { cat: "事业", qin: "官鬼", desc: "功名官职以官鬼为用神" },
  { cat: "财运", qin: "妻财", desc: "求财以妻财为用神" },
  { cat: "考试", qin: "父母", desc: "文书考试以父母为用神" },
  { cat: "疾病", qin: "官鬼", desc: "占病以官鬼为病神，子孙为医药" },
  { cat: "官司", qin: "官鬼", desc: "官讼以官鬼为用神，子孙解灾" },
  { cat: "出行", qin: "世爻", desc: "出行以世爻为自身，应爻为地头" },
  { cat: "失物", qin: "妻财", desc: "失物以妻财为用神，应爻为方位" },
  { cat: "子女", qin: "子孙", desc: "占子女以子孙为用神" },
  { cat: "合伙", qin: "兄弟", desc: "合伙竞争以兄弟为用神" },
];

function LiuyaoCategorizedDivination({
  chart,
  wangshuai,
}: {
  chart: LiuyaoChart;
  wangshuai: WangshuaiAnalysis;
}) {
  const [cat, setCat] = useState("财运");
  const meta = LIUYAO_CATEGORIES.find(c => c.cat === cat) ?? LIUYAO_CATEGORIES[2];
  const isShiYao = meta.qin === "世爻";
  const useYao = isShiYao
    ? wangshuai.yaoList.find(y => y.position === chart.shiYao)
    : wangshuai.yaoList.find(y => y.liuQin === meta.qin) ?? wangshuai.yaoList[0];
  const rawYao = chart.yaoLines[useYao?.position ?? 0];
  const shiYaoWs = wangshuai.yaoList.find(y => y.position === chart.shiYao);
  const yingYaoWs = wangshuai.yaoList.find(y => y.position === chart.yingYao);

  // 旺衰评价
  const score = useYao?.score ?? 0;
  const wangLevel = score >= 70 ? "旺相" : score >= 55 ? "中平" : score >= 40 ? "偏弱" : "休囚";

  // 用神与世爻生克（吉凶主断）
  let relation = "";
  let verdict: "吉" | "凶" | "平" = "平";
  const shiScore = shiYaoWs?.score ?? 0;
  if (useYao && shiYaoWs) {
    if (score >= 65 && shiScore >= 50) { relation = "用神旺相且世爻有力，所问之事有利可图"; verdict = "吉"; }
    else if (score < 45 && shiScore < 45) { relation = "用神休囚世爻无力，所问之事阻力大、难成"; verdict = "凶"; }
    else if (score >= 65) { relation = "用神旺相，世爻平平，谋事可为但需费周折"; verdict = "吉"; }
    else if (score < 45) { relation = "用神休囚，所问之事根基不牢，宜缓图"; verdict = "凶"; }
    else { relation = "用神中平，吉凶参半，须待时机"; verdict = "平"; }
  }
  if (rawYao?.isKongWang) { relation += "；用神空亡，主事虚不实、应期延迟"; verdict = verdict === "吉" ? "平" : verdict; }
  if (rawYao?.isYuePo) { relation += "；用神月破，当月难成"; verdict = verdict === "吉" ? "平" : "凶"; }
  if (rawYao?.isDong) { relation += "；用神发动，事态有变，看变爻生克"; }
  if (rawYao?.isShiYao) { relation += "；用神持世，我自为之，成败在我"; }

  const verdictColor = verdict === "吉" ? "text-emerald-400" : verdict === "凶" ? "text-rose-400" : "text-amber-400";

  return (
    <div className="glass-card glow-border rounded-xl p-4">
      <div className="flex items-center gap-1.5 mb-2">
        <Target className="w-4 h-4 text-indigo-400" />
        <span className="text-[11px] text-slate-400 font-sans">归类断事（分类占卜）</span>
        <span className="text-[11px] text-slate-600">按事项取用神六亲 · 断旺衰/空破/动变</span>
      </div>

      {/* 全类别速览 */}
      <div className="flex flex-wrap gap-1 mb-2.5">
        {LIUYAO_CATEGORIES.map(c => {
          const ya = c.qin === "世爻"
            ? wangshuai.yaoList.find(y => y.position === chart.shiYao)
            : wangshuai.yaoList.find(y => y.liuQin === c.qin) ?? wangshuai.yaoList[0];
          const s = ya?.score ?? 0;
          const v = s >= 65 ? "吉" : s < 45 ? "凶" : "平";
          return (
            <span
              key={c.cat}
              onClick={() => setCat(c.cat)}
              title={`${c.cat}（用神${c.qin}）· 旺衰 ${s} 分`}
              className={`px-1.5 py-0.5 rounded text-[11px] border cursor-pointer transition-colors ${
                v === "吉" ? "bg-emerald-950/40 border-emerald-700/40 text-emerald-300"
                : v === "凶" ? "bg-rose-950/40 border-rose-700/40 text-rose-300"
                : "bg-slate-800/50 border-slate-700 text-slate-400"
              } ${cat === c.cat ? "ring-1 ring-indigo-400/70" : ""}`}
            >
              {c.cat}·{v}
            </span>
          );
        })}
      </div>

      {/* 详断 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px]">
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">事项 / 用神</div>
          <div className="text-indigo-300 font-bold">{cat} · {meta.qin}</div>
          <div className="text-[11px] text-slate-600">{meta.desc}</div>
        </div>
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">用神爻位</div>
          <div className="text-slate-200 font-bold">
            {["初爻", "二爻", "三爻", "四爻", "五爻", "上爻"][useYao?.position ?? 0]}（{rawYao?.diZhi} · {rawYao?.liuQin}）
          </div>
        </div>
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">用神旺衰</div>
          <div className={`font-bold ${score >= 65 ? "text-emerald-400" : score < 45 ? "text-rose-400" : "text-amber-400"}`}>
            {score} 分 · {wangLevel}
          </div>
        </div>
        <div className="p-2 rounded bg-slate-900/50 border border-slate-800">
          <div className="text-slate-500 text-[11px] mb-0.5">世应</div>
          <div className="text-slate-200">
            世{chart.shiYao + 1}爻 {shiYaoWs?.score ?? "—"} 分
            <span className="mx-1 text-slate-600">/</span>
            应{chart.yingYao + 1}爻 {yingYaoWs?.score ?? "—"} 分
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-300">{relation || "暂无可断"}</p>
      <p className={`mt-1 text-xs font-bold ${verdictColor}`}>断：{cat}事宜{verdict === "吉" ? "积极进取" : verdict === "凶" ? "谨慎守成" : "审时度势"}</p>
    </div>
  );
}
