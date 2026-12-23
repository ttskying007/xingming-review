/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 姓名学分析面板
 * - 姓名输入（自动识别单/复姓）
 * - 性别选择
 * - 可选：关联八字用神
 * - 五格图示（SVG连线图）
 * - 数理/吉凶/含义展示
 * - 三才配置分析
 * - 五行平衡雷达图
 * - 总评分 + 用神匹配度
 */

import React, { useState, useCallback, useMemo } from "react";
import { ChevronRight, User, Mars, Venus } from "lucide-react";
import {
  analyzeName,
  type NameAnalysisInput,
  type NameAnalysisResult,
  type GeResult,
} from "../../engine/name/name_analysis_engine.ts";
import { isCompoundSurname } from "../../engine/name/kangxi_strokes.ts";
import { evaluateXingmingClassics } from "../../engine/name/xingming_classic_link.ts";
import { analyzeYinXingYi } from "../../engine/name/yinxingyi.ts";
import YinXingYiReport from "../visualizations/YinXingYiReport.tsx";
import ClassicEvidenceSection from "../common/ClassicEvidenceSection.tsx";
import NamingTab from "./name/NamingTab.tsx";
import { LUCK_LABELS, LUCK_COLORS, type LuckLevel } from "../../engine/name/math81.ts";
import { ELEMENT_COLORS, ELEMENT_ICONS } from "../../engine/name/sancai.ts";

// ═══════════════════════════════════════════
// 输入框样式（NamingTab 复用）
// ═══════════════════════════════════════════
const NAMING_INPUT_CLS =
  "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500 font-mono";
const NAMING_SELECT_CLS =
  "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500";

// ═══════════════════════════════════════════
// 五格图示 SVG
// ═══════════════════════════════════════════

function WuGeDiagram({ result }: { result: NameAnalysisResult }) {
  const { wuge } = result;
  const w = 360;
  const h = 280;
  const cx = w / 2;

  // 节点位置
  const nodes = [
    { ge: wuge.tianGe, label: "天格", x: cx, y: 40, desc: "长辈·天运" },
    { ge: wuge.renGe, label: "人格", x: cx, y: 110, desc: "自身·主运" },
    { ge: wuge.diGe, label: "地格", x: cx, y: 180, desc: "下属·前运" },
    { ge: wuge.zongGe, label: "总格", x: 70, y: 110, desc: "总体·后运" },
    { ge: wuge.waiGe, label: "外格", x: cx + 110, y: 110, desc: "外部·副运" },
  ];

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} className="max-w-[360px] mx-auto">
      {/* 连线 */}
      <line x1={nodes[0].x} y1={nodes[0].y + 20} x2={nodes[1].x} y2={nodes[1].y - 20} stroke="#2a2a4e" strokeWidth="1.5" strokeDasharray="3,3" />
      <line x1={nodes[1].x} y1={nodes[1].y + 20} x2={nodes[2].x} y2={nodes[2].y - 20} stroke="#2a2a4e" strokeWidth="1.5" strokeDasharray="3,3" />
      <line x1={nodes[1].x - 20} y1={nodes[1].y} x2={nodes[3].x + 25} y2={nodes[3].y} stroke="#2a2a4e" strokeWidth="1.5" strokeDasharray="3,3" />
      <line x1={nodes[1].x + 20} y1={nodes[1].y} x2={nodes[4].x - 25} y2={nodes[4].y} stroke="#2a2a4e" strokeWidth="1.5" strokeDasharray="3,3" />

      {nodes.map((node, i) => {
        const color = LUCK_COLORS[node.ge.luck] || "#888";
        const elColor = ELEMENT_COLORS[node.ge.element] || "#888";
        return (
          <g key={i}>
            {/* 外圆 - 五行色 */}
            <circle cx={node.x} cy={node.y} r={22} fill="none" stroke={elColor} strokeWidth="2" opacity="0.6" />
            {/* 内圆 - 吉凶色 */}
            <circle cx={node.x} cy={node.y} r={17} fill={color} fillOpacity="0.15" stroke={color} strokeWidth="1.5" />
            {/* 数理数字 */}
            <text x={node.x} y={node.y + 1} textAnchor="middle" dominantBaseline="middle" fontSize="13" fontWeight="bold" fill={color}>
              {node.ge.math}
            </text>
            {/* 标签 */}
            <text x={node.x} y={node.y - 30} textAnchor="middle" fontSize="11" fill="#c0c0d0" fontWeight="600">
              {node.label}
            </text>
            {/* 描述 */}
            <text x={node.x} y={node.y + 36} textAnchor="middle" fontSize="8" fill="#777">
              {node.desc}
            </text>
            {/* 五行标记 */}
            <text x={node.x} y={node.y + 48} textAnchor="middle" fontSize="9" fill={elColor} fontWeight="bold">
              {ELEMENT_ICONS[node.ge.element]} {node.ge.element}
            </text>
          </g>
        );
      })}

      {/* 三才标注 */}
      <text x={cx + 50} y={75} fontSize="8" fill="#555" textAnchor="middle">三才</text>
    </svg>
  );
}

// ═══════════════════════════════════════════
// 单格详情卡片
// ═══════════════════════════════════════════

function GeCard({ ge, label, desc }: { ge: GeResult; label: string; desc: string }) {
  const color = LUCK_COLORS[ge.luck] || "#888";
  const elColor = ELEMENT_COLORS[ge.element] || "#888";

  return (
    <div
      className="rounded-lg border p-2.5 transition-all"
      style={{
        borderColor: `${color}40`,
        backgroundColor: `${color}10`,
      }}
    >
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] font-bold text-slate-300 font-sans">{label}</span>
        <span className="text-[11px] text-slate-600">{desc}</span>
      </div>
      <div className="flex items-center gap-2 mb-1.5">
        <span
          className="text-base font-bold font-mono"
          style={{ color }}
        >
          {ge.math}
        </span>
        <span
          className="text-[10px] px-1.5 py-0.5 rounded font-bold"
          style={{ color, backgroundColor: `${color}20` }}
        >
          {ge.luckLabel}
        </span>
        <span className="text-[10px] font-bold" style={{ color: elColor }}>
          {ELEMENT_ICONS[ge.element]} {ge.element}
        </span>
        <span className="text-[11px] text-slate-500 ml-auto">
          {ge.strokes}画
        </span>
      </div>
      <div className="text-[10px] text-amber-400/70 font-sans mb-0.5">{ge.name}</div>
      <p className="text-[10px] text-slate-500 leading-relaxed">{ge.meaning}</p>
    </div>
  );
}

// ═══════════════════════════════════════════
// 五行平衡雷达图
// ═══════════════════════════════════════════

function WuxingRadar({ balance }: { balance: Record<string, number> }) {
  const elements = ['木', '火', '土', '金', '水'];
  const max = 5;
  const size = 160;
  const cx = size / 2;
  const cy = size / 2;
  const r = 55;

  // 计算各点坐标
  const points = elements.map((el, i) => {
    const angle = (i * 72 - 90) * Math.PI / 180;
    const val = balance[el] || 0;
    const dist = (val / max) * r;
    return {
      el,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      labelX: cx + Math.cos(angle) * (r + 15),
      labelY: cy + Math.sin(angle) * (r + 15),
    };
  });

  const polygonPoints = points.map(p => `${p.x},${p.y}`).join(' ');

  return (
    <svg width={size} height={size} className="mx-auto">
      {/* 背景网格 */}
      {[0.2, 0.4, 0.6, 0.8, 1.0].map((scale, i) => (
        <polygon
          key={i}
          points={elements.map((_, j) => {
            const angle = (j * 72 - 90) * Math.PI / 180;
            return `${cx + Math.cos(angle) * r * scale},${cy + Math.sin(angle) * r * scale}`;
          }).join(' ')}
          fill="none"
          stroke="#1a1a2e"
          strokeWidth="0.8"
        />
      ))}
      {/* 轴线 */}
      {elements.map((_, i) => {
        const angle = (i * 72 - 90) * Math.PI / 180;
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={cx + Math.cos(angle) * r}
            y2={cy + Math.sin(angle) * r}
            stroke="#1a1a2e"
            strokeWidth="0.8"
          />
        );
      })}
      {/* 数据多边形 */}
      <polygon
        points={polygonPoints}
        fill="rgba(245,158,11,0.15)"
        stroke="#f59e0b"
        strokeWidth="1.5"
      />
      {/* 数据点 */}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={ELEMENT_COLORS[p.el]} />
      ))}
      {/* 标签 */}
      {points.map((p, i) => (
        <g key={i}>
          <text
            x={p.labelX}
            y={p.labelY}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="11"
            fill={ELEMENT_COLORS[p.el]}
            fontWeight="bold"
          >
            {ELEMENT_ICONS[p.el]}
          </text>
          <text
            x={p.labelX}
            y={p.labelY + 12}
            textAnchor="middle"
            fontSize="9"
            fill="#888"
          >
            {p.el} {balance[p.el] || 0}
          </text>
        </g>
      ))}
    </svg>
  );
}

// ═══════════════════════════════════════════
// 主面板
// ═══════════════════════════════════════════

export default function NameAnalysisPanel() {
  const [tab, setTab] = useState<"wuge" | "naming">("wuge");
  const [surname, setSurname] = useState("");
  const [givenName, setGivenName] = useState("");
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [yongShenText, setYongShenText] = useState("");
  const [result, setResult] = useState<NameAnalysisResult | null>(null);

  // 古籍条文证据链（W5.2）：证据链展示；±5 调整已在 analyzeName 内折入 wuge.overallScore
  const classicResult = useMemo(() => (result ? evaluateXingmingClassics(result) : null), [result]);

  // 音形义深度报告（G7.3c：内置字典 + 音律/字形/字义三通道）
  const yxyReport = useMemo(
    () => (result ? analyzeYinXingYi(result.input.surname, result.input.givenName, result.input.gender) : null),
    [result],
  );

  const compound = useMemo(() => {
    if (surname.length >= 2) return isCompoundSurname(surname);
    return false;
  }, [surname]);

  const handleAnalyze = useCallback(() => {
    if (!surname.trim() || !givenName.trim()) return;
    const yongShen = yongShenText
      .trim()
      .split(/[，,、\s]+/)
      .filter(s => ['木', '火', '土', '金', '水'].includes(s));
    const input: NameAnalysisInput = {
      surname: surname.trim(),
      givenName: givenName.trim(),
      gender,
      baziYongShen: yongShen.length > 0 ? yongShen : undefined,
    };
    const r = analyzeName(input);
    setResult(r);
  }, [surname, givenName, gender, yongShenText]);

  return (
    <div className="flex flex-col gap-4">
      {/* Tab 切换：五格剖象 / 八字取名 */}
      <div className="flex gap-1 border-b border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setTab("wuge")}
          className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold transition-colors cursor-pointer ${tab === "wuge" ? "bg-amber-600/20 text-amber-300 border-b-2 border-amber-500" : "text-slate-500 hover:text-slate-300"}`}
        >
          五格剖象
        </button>
        <button
          type="button"
          onClick={() => setTab("naming")}
          className={`px-3 py-1.5 rounded-t-lg text-xs font-semibold transition-colors cursor-pointer ${tab === "naming" ? "bg-amber-600/20 text-amber-300 border-b-2 border-amber-500" : "text-slate-500 hover:text-slate-300"}`}
        >
          八字取名
        </button>
      </div>

      {/* 标题 */}
      <div className="flex items-center gap-2">
        <div className="w-1 h-5 rounded-full bg-amber-500" />
        <h2 className="text-sm font-bold text-slate-200 font-sans tracking-wide">姓名学分析 · 五格剖象</h2>
      </div>

      {/* 八字取名 Tab */}
      {tab === "naming" && <NamingTab inputCls={NAMING_INPUT_CLS} selectCls={NAMING_SELECT_CLS} />}

      {/* 五格剖象 Tab */}
      {tab === "wuge" && (<>

      {/* 输入区域 */}
      <div className="glass-card glow-border rounded-xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          {/* 姓 */}
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">
              姓氏
              {surname.length >= 2 && (
                <span className={`ml-1.5 text-[11px] px-1 py-0.5 rounded ${compound ? 'bg-amber-900/30 text-amber-400' : 'bg-slate-800 text-slate-500'}`}>
                  {compound ? '复姓' : '单姓(双字)'}
                </span>
              )}
            </label>
            <input
              type="text"
              placeholder="如：王 / 欧阳"
              value={surname}
              onChange={e => setSurname(e.target.value)}
              maxLength={2}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0d0d1a] border border-[#222244] text-slate-300 text-xs placeholder:text-slate-700 focus:border-amber-600/50 focus:outline-none"
            />
          </div>
          {/* 名 */}
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">名字</label>
            <input
              type="text"
              placeholder="如：小明 / 子涵"
              value={givenName}
              onChange={e => setGivenName(e.target.value)}
              maxLength={2}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0d0d1a] border border-[#222244] text-slate-300 text-xs placeholder:text-slate-700 focus:border-amber-600/50 focus:outline-none"
            />
          </div>
        </div>

        {/* 性别 + 用神 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">性别</label>
            <div className="flex gap-2">
              <button
                onClick={() => setGender('male')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                  gender === 'male'
                    ? 'bg-blue-900/30 border border-blue-700/40 text-blue-300'
                    : 'bg-[#1a1a2e] border border-[#222244] text-slate-500 hover:text-slate-300'
                }`}
              >
                <Mars className="w-3.5 h-3.5" /> 男
              </button>
              <button
                onClick={() => setGender('female')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                  gender === 'female'
                    ? 'bg-pink-900/30 border border-pink-700/40 text-pink-300'
                    : 'bg-[#1a1a2e] border border-[#222244] text-slate-500 hover:text-slate-300'
                }`}
              >
                <Venus className="w-3.5 h-3.5" /> 女
              </button>
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">
              八字用神 <span className="text-[11px] text-slate-600">(可选，用逗号分隔)</span>
            </label>
            <input
              type="text"
              placeholder="如：金,水"
              value={yongShenText}
              onChange={e => setYongShenText(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg bg-[#0d0d1a] border border-[#222244] text-slate-300 text-xs placeholder:text-slate-700 focus:border-amber-600/50 focus:outline-none"
            />
          </div>
        </div>

        {/* 分析按钮 */}
        <button
          onClick={handleAnalyze}
          disabled={!surname.trim() || !givenName.trim()}
          className="w-full py-2 rounded-lg bg-gradient-to-r from-amber-700/30 to-amber-600/20 border border-amber-600/40 text-amber-300 text-xs font-bold hover:from-amber-700/40 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <User className="w-4 h-4 inline mr-1.5" />
          开始姓名分析
        </button>
      </div>

      {/* 分析结果 */}
      {result && (
        <>
          {/* 总评分 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-[11px] text-slate-400 font-sans">综合评分</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[10px] text-slate-600">
                  {result.isCompoundSurname ? '复姓' : '单姓'} · {result.surnameChars.length + result.givenNameChars.length}字 · 共{result.totalStrokes}画
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative w-20 h-20 shrink-0">
                <svg width="80" height="80" viewBox="0 0 80 80">
                  <circle cx="40" cy="40" r="34" fill="none" stroke="#1a1a2e" strokeWidth="6" />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke={result.wuge.overallScore >= 70 ? '#51cf66' : result.wuge.overallScore >= 50 ? '#ffd43b' : '#ff6b6b'}
                    strokeWidth="6"
                    strokeDasharray={`${(result.wuge.overallScore / 100) * 213.6} 213.6`}
                    strokeLinecap="round"
                    transform="rotate(-90 40 40)"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xl font-bold text-slate-200 font-mono">{result.wuge.overallScore}</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="text-sm font-bold mb-1" style={{ color: result.wuge.overallScore >= 70 ? '#51cf66' : result.wuge.overallScore >= 50 ? '#ffd43b' : '#ff6b6b' }}>
                  {result.wuge.overallScore >= 80 ? '上吉之名' : result.wuge.overallScore >= 70 ? '吉名' : result.wuge.overallScore >= 50 ? '中平之名' : result.wuge.overallScore >= 30 ? '不吉之名' : '凶名'}
                </div>
                <div className="text-[10px] text-slate-500 leading-relaxed">
                  {result.input.surname}{result.input.givenName} · {result.input.gender === 'male' ? '男' : '女'}命
                </div>
                {result.wuge.yongShenMatch >= 0 && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="text-[10px] text-slate-500">用神匹配度</span>
                    <div className="flex-1 max-w-[120px] h-1.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${result.wuge.yongShenMatch}%`,
                          backgroundColor: result.wuge.yongShenMatch >= 60 ? '#51cf66' : result.wuge.yongShenMatch >= 40 ? '#ffd43b' : '#ff6b6b',
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-mono" style={{ color: result.wuge.yongShenMatch >= 60 ? '#51cf66' : result.wuge.yongShenMatch >= 40 ? '#ffd43b' : '#ff6b6b' }}>
                      {result.wuge.yongShenMatch}%
                    </span>
                  </div>
                )}
              </div>
            </div>
            {result.wuge.yongShenAnalysis && (
              <p className="text-[10px] text-slate-500 leading-relaxed mt-2 pt-2 border-t border-[#1a1a2e]">
                {result.wuge.yongShenAnalysis}
              </p>
            )}
          </div>

          {/* 五格图示 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-2">
              <ChevronRight className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] text-slate-400 font-sans">五格剖象图</span>
            </div>
            <WuGeDiagram result={result} />
          </div>

          {/* 五格详情 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-3">
              <ChevronRight className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] text-slate-400 font-sans">五格数理详解</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <GeCard ge={result.wuge.tianGe} label="天格" desc="长辈·祖业" />
              <GeCard ge={result.wuge.renGe} label="人格" desc="自身·主运" />
              <GeCard ge={result.wuge.diGe} label="地格" desc="前运·下属" />
              <GeCard ge={result.wuge.waiGe} label="外格" desc="外部·副运" />
              <div className="md:col-span-2">
                <GeCard ge={result.wuge.zongGe} label="总格" desc="总体·后运" />
              </div>
            </div>
          </div>

          {/* 三才配置 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-3">
              <ChevronRight className="w-3.5 h-3.5 text-indigo-500" />
              <span className="text-[11px] text-slate-400 font-sans">三才配置</span>
              <span
                className="ml-auto text-[10px] px-1.5 py-0.5 rounded font-bold"
                style={{
                  color: LUCK_COLORS[result.wuge.sanCai.luck],
                  backgroundColor: `${LUCK_COLORS[result.wuge.sanCai.luck]}20`,
                }}
              >
                {LUCK_LABELS[result.wuge.sanCai.luck]}
              </span>
            </div>
            <div className="flex items-center justify-center gap-3 mb-3">
              {['tian', 'ren', 'di'].map((key, i) => {
                const el = result.wuge.sanCai[key as 'tian' | 'ren' | 'di'];
                const labels = ['天格', '人格', '地格'];
                return (
                  <React.Fragment key={key}>
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[11px] text-slate-600">{labels[i]}</span>
                      <span className="text-2xl">{ELEMENT_ICONS[el]}</span>
                      <span className="text-xs font-bold" style={{ color: ELEMENT_COLORS[el] }}>{el}</span>
                    </div>
                    {i < 2 && <span className="text-slate-700 text-lg">→</span>}
                  </React.Fragment>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {result.wuge.sanCai.analysis}
            </p>
          </div>

          {/* 五行平衡 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-3">
              <ChevronRight className="w-3.5 h-3.5 text-green-500" />
              <span className="text-[11px] text-slate-400 font-sans">五行平衡分布</span>
            </div>
            <WuxingRadar balance={result.wuge.wuxingBalance} />
            <div className="flex justify-center gap-3 mt-2 flex-wrap">
              {Object.entries(result.wuge.wuxingBalance).map(([el, count]) => (
                <div key={el} className="flex items-center gap-1">
                  <span style={{ color: ELEMENT_COLORS[el] }}>{ELEMENT_ICONS[el]}</span>
                  <span className="text-[10px] text-slate-500">{el}</span>
                  <span className="text-[10px] font-mono font-bold" style={{ color: ELEMENT_COLORS[el] }}>{count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 逐字笔画 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-3">
              <ChevronRight className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] text-slate-400 font-sans">康熙笔画明细</span>
            </div>
            <div className="flex flex-wrap gap-2 justify-center">
              {result.surnameChars.map((c, i) => (
                <div key={`s${i}`} className="flex flex-col items-center gap-1 px-3 py-2 rounded-lg bg-amber-950/15 border border-amber-800/20">
                  <span className="text-lg font-serif text-amber-300">{c.char}</span>
                  <span className="text-[10px] text-slate-500">姓 · {c.strokes}画 · {ELEMENT_ICONS[c.element]}{c.element}</span>
                </div>
              ))}
              <div className="flex items-center px-1 text-slate-700">·</div>
              {result.givenNameChars.map((c, i) => (
                <div key={`g${i}`} className="flex flex-col items-center gap-1 px-3 py-2 rounded-lg bg-indigo-950/15 border border-indigo-800/20">
                  <span className="text-lg font-serif text-indigo-300">{c.char}</span>
                  <span className="text-[10px] text-slate-500">名 · {c.strokes}画 · {ELEMENT_ICONS[c.element]}{c.element}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 音形义深度报告（G7.3c） */}
          {yxyReport && <YinXingYiReport report={yxyReport} />}

          {/* 综合建议 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <div className="flex items-center gap-1.5 mb-3">
              <ChevronRight className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] text-slate-400 font-sans">综合分析与建议</span>
            </div>
            <div className="flex flex-col gap-2">
              {result.suggestions.map((s, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed p-2 rounded-lg bg-[#0d0d1a] border border-[#1a1a2e]"
                >
                  <span className="text-amber-500 shrink-0 mt-0.5">▸</span>
                  <span>{s}</span>
                </div>
              ))}
            </div>
          </div>
          {/* 古籍依据 */}
          {classicResult && classicResult.evidences.length > 0 && (
            <div className="glass-card glow-border rounded-xl p-4">
              <ClassicEvidenceSection
                evidences={classicResult.evidences}
                title="古籍依据（姓名条文）"
                netAdjustment={classicResult.netAdjustment}
              />
            </div>
          )}
        </>
        )}
        </>)}
      </div>
  );
}
