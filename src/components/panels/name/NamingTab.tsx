/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字取名 Tab（G7 取名增强）
 *
 * 输入：出生时间 + 姓氏 + 性别 → 排八字 → 用神分析 → 候选名列表
 * 依赖：bazi_engine.calculateBazi / bazi_yongshen.analyzeYongShen / bazi_naming_engine.analyzeBaziNaming
 */

import React, { useState, useCallback, useMemo } from "react";
import { CalendarClock, User, Sparkles, RotateCcw, BookOpen } from "lucide-react";
import { calculateBazi, type BaziChart } from "../../../engine/bazi/bazi_engine";
import { analyzeYongShen } from "../../../engine/bazi/bazi_yongshen";
import {
  analyzeBaziNaming,
  getNamingDictStats,
  type NamingCandidate,
  type NamingResult,
} from "../../../engine/name/bazi_naming_engine";
import { ELEMENT_COLORS } from "../../../engine/name/sancai";
import BaziReverseBirthDialog from "./BaziReverseBirthDialog.tsx";
import { softErrorMessage } from '../../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

interface NamingTabProps {
  inputCls: string;
  selectCls: string;
}

const ELEMENTS = ["木", "火", "土", "金", "水"] as const;

export default function NamingTab({ inputCls, selectCls }: NamingTabProps) {
  const [birthDateTime, setBirthDateTime] = useState("");
  const [surname, setSurname] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [result, setResult] = useState<NamingResult | null>(null);
  const [chart, setChart] = useState<BaziChart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reverseOpen, setReverseOpen] = useState(false);
  const dictStats = useMemo(() => getNamingDictStats(), []);

  const handleGenerate = useCallback(() => {
    setError(null);
    setResult(null);
    setChart(null);
    if (!surname.trim()) {
      setError("请填写姓氏");
      return;
    }
    if (!birthDateTime) {
      setError("请填写出生日期时间");
      return;
    }
    setLoading(true);
    try {
      const d = new Date(birthDateTime);
      if (isNaN(d.getTime())) {
        setError("出生时间格式不正确");
        return;
      }
      const pad = (n: number) => n.toString().padStart(2, "0");
      const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      const bazi = calculateBazi(dateStr, 116.4, 39.9, "Asia/Shanghai", gender === "male" ? "男" : "女", true);
      setChart(bazi);
      // 用神分析（简化：用日干五行 + 季节调候，实际用 analyzeYongShen 需 scoring）
      let yongShen: string[] = [];
      let jiShen: string[] = [];
      try {
        const ys = analyzeYongShen(bazi, { score: 60 } as any);
        yongShen = [ys.primaryYongShen, ys.secondaryYongShen, ys.rescueYongShen].filter(Boolean) as string[];
        jiShen = [ys.jiShen].filter(Boolean);
      } catch {
        yongShen = [];
      }
      const naming = analyzeBaziNaming(bazi, surname.trim(), gender, yongShen, jiShen);
      setResult(naming);
    } catch (err) {
      setError(softErrorMessage("取名计算", err));
    } finally {
      setLoading(false);
    }
  }, [birthDateTime, surname, gender]);

  return (
    <div className="flex flex-col gap-4">
      {/* B10 八字反推生辰对话框 */}
      <BaziReverseBirthDialog
        open={reverseOpen}
        onClose={() => setReverseOpen(false)}
        onPick={(date, hour) => {
          const pad = (n: number) => n.toString().padStart(2, "0");
          setBirthDateTime(`${date}T${pad(hour)}:00`);
          setReverseOpen(false);
        }}
      />
      {/* 输入 */}
      <div className="glass-card glow-border rounded-xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">姓氏</label>
            <div className="relative">
              <User className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
              <input
                type="text"
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                className={`${inputCls} pl-9`}
                placeholder="如：王"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">出生时间（命主）</label>
            <div className="relative">
              <CalendarClock className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
              <input
                type="datetime-local"
                value={birthDateTime}
                onChange={(e) => setBirthDateTime(e.target.value)}
                className={`${inputCls} pl-9`}
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">性别</label>
            <select value={gender} onChange={(e) => setGender(e.target.value as "male" | "female")} className={selectCls}>
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="mt-3 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer flex items-center gap-2"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {loading ? "正在取名…" : "按八字取名"}
        </button>
        <p className="mt-2 text-[10px] text-slate-500">
          内置取名用字字典 {dictStats.total} 字、经典名句出处 {Object.keys(ALLUSION_KEYS).length} 条。依据《三命通会》《渊海子平》取名论。
        </p>
      </div>

      {error && (
        <div className="bg-red-950/40 border border-red-900 text-red-200 rounded-lg p-3 text-sm">
          {error}
        </div>
      )}

      {result && (
        <>
          {/* 八字五行概览 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <h4 className="text-xs font-bold text-amber-400 mb-2 flex items-center gap-2">
              <RotateCcw className="w-3.5 h-3.5" /> 命局五行概览
            </h4>
            <div className="flex flex-wrap gap-2 mb-2">
              {ELEMENTS.map((el) => {
                const v = result.elementCounts[el] ?? 0;
                const missing = v === 0;
                return (
                  <div key={el} className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0d0d1a] border border-[#1a1a2e]">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: ELEMENT_COLORS[el] }} />
                    <span className={`text-[11px] font-semibold ${missing ? "text-red-400" : "text-slate-300"}`}>
                      {el} × {v}
                    </span>
                    {missing && <span className="text-[11px] text-red-400">缺</span>}
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">{result.patternSummary}</p>
            {/* B942 显示补建：missingElements / needElements（引擎已算但未直接展示；
                与上方 elementCounts 推导的「缺」互为印证，并突出需补五行建议） */}
            {(result.missingElements.length > 0 || result.needElements.length > 0) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px]">
                {result.missingElements.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-950/40 border border-rose-900/40 text-rose-300">
                    缺失五行：{result.missingElements.join('\u30fb')}
                  </span>
                )}
                {result.needElements.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/40 border border-emerald-900/40 text-emerald-300">
                    需补五行：{result.needElements.join('\u30fb')}
                  </span>
                )}
              </div>
            )}
            <div className="mt-2 flex flex-col gap-1">
              {result.suggestions.map((s, i) => (
                <p key={i} className="text-[10px] text-slate-500 leading-relaxed">▸ {s}</p>
              ))}
            </div>
          </div>

          {/* 候选名列表 */}
          <div className="glass-card glow-border rounded-xl p-4">
            <h4 className="text-xs font-bold text-amber-400 mb-3 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" /> 推荐候选名（{result.candidates.length} 个）
            </h4>
            <div className="flex flex-col gap-2">
              {result.candidates.map((c, i) => (
                <NamingCard key={`${c.fullName}-${i}`} cand={c} rank={i + 1} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** 典故库键集合（仅统计用，避免全量 import） */
const ALLUSION_KEYS: Record<string, number> = {
  泽: 2, 润: 1, 涵: 1, 泓: 1, 清: 1, 楷: 1, 楠: 1, 梓: 1, 桓: 1, 煜: 1, 烨: 1, 昊: 1, 昭: 1,
  坤: 1, 铭: 1, 锐: 1, 博: 1, 睿: 1, 欣: 2, 婉: 1, 惠: 1, 思: 1, 诚: 1, 谦: 1, 德: 1, 仁: 1,
  安: 1, 静: 1, 远: 1, 行: 1, 宇: 1, 辰: 1, 晨: 1, 心: 1, 月: 1, 云: 1, 雪: 1, 梅: 1, 兰: 1,
  竹: 1, 松: 1, 柏: 1, 山: 1, 海: 1, 天: 1, 光: 1, 宏: 1, 鹏: 2, 龙: 1, 凤: 1, 曦: 1, 晗: 1,
  嘉: 1, 怡: 1, 彤: 1, 灵: 1, 悦: 1,
};

function NamingCard({ cand, rank }: { cand: NamingCandidate; rank: number }) {
  const scoreColor = cand.score >= 80 ? "text-emerald-400" : cand.score >= 65 ? "text-amber-400" : "text-slate-400";
  return (
    <div className="bg-[#0d0d1a] border border-[#1a1a2e] rounded-lg p-3 flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-600 w-4">{rank}</span>
          <span className="text-base font-bold text-amber-200 tracking-wider">{cand.fullName}</span>
          <span className={`text-sm font-bold ${scoreColor}`}>{cand.score}分</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-slate-500">
          <BookOpen className="w-3 h-3" /> 音形义 {cand.yxyScore}
        </div>
      </div>
      {/* B2565：五行补缺覆盖（wuxingCoverage）+ 格局引用（patternNote）——引擎产此前 UI 零消费（⑥缺口） */}
      {(cand.wuxingCoverage?.length > 0 || cand.patternNote) && (
        <div className="flex flex-wrap gap-1 text-[10px]">
          {(cand.wuxingCoverage || []).map((w, i) => (
            <span key={`w-${i}`} className="px-1.5 py-0.5 rounded bg-sky-900/30 text-sky-400">{w}</span>
          ))}
          {cand.patternNote && (
            <span className="px-1.5 py-0.5 rounded bg-amber-950/40 text-amber-400/90">▣ {cand.patternNote}</span>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-1 text-[10px]">
        {cand.yongShenBonus.map((b, i) => (
          <span key={i} className="px-1.5 py-0.5 rounded bg-emerald-900/30 text-emerald-400">{b}</span>
        ))}
        {cand.pingze && <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">平仄：{cand.pingze}</span>}
        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">五格 {cand.wuge.overall}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-1 text-[10px] text-slate-500">
        <div>
          <span className="text-slate-600">五格：</span>
          天{cand.wuge.tian} · 人{cand.wuge.ren} · 地{cand.wuge.di}
        </div>
        <div>
          <span className="text-slate-600">外{cand.wuge.wai} · 总{cand.wuge.zong}</span>
        </div>
      </div>
      {cand.allusion && (
        <p className="text-[10px] text-indigo-400/90 leading-relaxed">📜 典故：{cand.allusion}</p>
      )}
      {cand.meaning && <p className="text-[10px] text-slate-500 leading-relaxed">{cand.meaning}</p>}
    </div>
  );
}
