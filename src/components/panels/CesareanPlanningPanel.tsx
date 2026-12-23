/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 剖腹产择日面板（CesareanPlanningPanel）
 *
 * 输入：预产期窗口 + 父母生辰 + 出生地 + 性别
 * 流程：窗口枚举候选时刻 → 八字/紫微/七政三体系评分 + 择日合参 + 父母联动 → Top 候选
 * 取名联动：选定候选 → 调取名引擎（可跳转姓名面板）
 */

import React, { useState, useCallback, useMemo } from "react";
import { CalendarClock, Sparkles, User, MapPin, Baby, ChevronDown, ChevronUp } from "lucide-react";
import { calculateCesarean, type CesareanCandidate, type CesareanResult } from "../../engine/date_selection/cesarean_planning";
import { analyzeBaziNaming, type NamingResult } from "../../engine/name/bazi_naming_engine";
import { calculateBazi } from "../../engine/bazi/bazi_engine";
import { CITY_PRESETS } from "../../constants/cities";
import { softErrorMessage } from '../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

const ELEMENT_COLORS: Record<string, string> = { 木: "#4ade80", 火: "#f87171", 土: "#fbbf24", 金: "#e2e8f0", 水: "#38bdf8" };

export default function CesareanPlanningPanel() {
  const [dueStart, setDueStart] = useState("");
  const [dueEnd, setDueEnd] = useState("");
  const [fatherBirth, setFatherBirth] = useState("");
  const [motherBirth, setMotherBirth] = useState("");
  const [gender, setGender] = useState<"male" | "female">("male");
  const [birthPlace, setBirthPlace] = useState("");
  const [offsetBefore, setOffsetBefore] = useState(7);
  const [offsetAfter, setOffsetAfter] = useState(7);
  const [result, setResult] = useState<CesareanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<number | null>(0);
  const [namingFor, setNamingFor] = useState<CesareanCandidate | null>(null);
  const [namingResult, setNamingResult] = useState<NamingResult | null>(null);

  const handleCalculate = useCallback(() => {
    setError(null);
    setResult(null);
    setNamingResult(null);
    if (!dueStart || !dueEnd) {
      setError("请填写预产期窗口（起止日期）");
      return;
    }
    const start = new Date(dueStart);
    const end = new Date(dueEnd);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
      setError("预产期窗口不合法");
      return;
    }
    setLoading(true);
    try {
      // 出生地 → 经纬度（简化：城市预设匹配）
      const place = birthPlace.trim();
      let lon = 116.4, lat = 39.9;
      const matched = CITY_PRESETS.find((c: any) => place.includes(c.name.split(" ")[0]));
      if (matched) { lon = matched.lng; lat = matched.lat; }
      const res = calculateCesarean({
        windowStart: start,
        windowEnd: end,
        longitude: lon,
        latitude: lat,
        gender,
        fatherBirth: fatherBirth ? new Date(fatherBirth) : undefined,
        motherBirth: motherBirth ? new Date(motherBirth) : undefined,
        dayOffset: [-offsetBefore, offsetAfter],
      });
      setResult(res);
    } catch (err) {
      setError(softErrorMessage("剖腹产择日", err));
    } finally {
      setLoading(false);
    }
  }, [dueStart, dueEnd, fatherBirth, motherBirth, gender, birthPlace, offsetBefore, offsetAfter]);

  // 取名联动
  const handleNaming = useCallback((cand: CesareanCandidate) => {
    setNamingFor(cand);
    setNamingResult(null);
    try {
      const dt = new Date(cand.dateTime);
      const pad = (n: number) => n.toString().padStart(2, "0");
      const dateStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:00`;
      const bazi = calculateBazi(dateStr, 116.4, 39.9, "Asia/Shanghai", gender === "male" ? "男" : "女", true);
      const naming = analyzeBaziNaming(bazi, "宝宝", gender, cand.yongShen, []);
      setNamingResult(naming);
    } catch (err) {
      setError(softErrorMessage("剖腹产取名", err, "请到姓名面板操作"));
    }
  }, [gender]);

  const inputCls =
    "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500 font-mono";
  const selectCls =
    "w-full bg-[#030612] border border-slate-800 rounded px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500";

  return (
    <div className="flex flex-col gap-4">
      {/* 标题 */}
      <div className="flex items-center gap-2">
        <div className="w-1 h-5 rounded-full bg-amber-500" />
        <h2 className="text-sm font-bold text-slate-200 font-sans tracking-wide">剖腹产择日 · 三体系综合推演</h2>
      </div>

      {/* 说明 */}
      <div className="bg-indigo-950/30 border border-indigo-900/40 rounded-lg p-3">
        <p className="text-[11px] text-indigo-300/90 leading-relaxed">
          📜 说明：剖腹产为近代医疗手段，古代无此先例，本功能为「自造法但严谨科学」——以传统命理评分体系（八字/紫微/七政四余）
          + 现代医学窗口约束（避开深夜手术）+ 择日宜忌（黄道/建除/天德月德）综合推演，逻辑可复核，仅供参考，最终以医生评估为准。
        </p>
      </div>

      {/* 输入 */}
      <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4 shadow-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">预产期起（最早）</label>
            <div className="relative">
              <CalendarClock className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
              <input type="date" value={dueStart} onChange={(e) => setDueStart(e.target.value)} className={`${inputCls} pl-9`} />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">预产期止（最晚）</label>
            <div className="relative">
              <CalendarClock className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
              <input type="date" value={dueEnd} onChange={(e) => setDueEnd(e.target.value)} className={`${inputCls} pl-9`} />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">父亲出生时间</label>
            <input type="datetime-local" value={fatherBirth} onChange={(e) => setFatherBirth(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">母亲出生时间</label>
            <input type="datetime-local" value={motherBirth} onChange={(e) => setMotherBirth(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">性别偏好</label>
            <select value={gender} onChange={(e) => setGender(e.target.value as "male" | "female")} className={selectCls}>
              <option value="male">男</option>
              <option value="female">女</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">出生地（可选）</label>
            <div className="relative">
              <MapPin className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-600" />
              <input type="text" value={birthPlace} onChange={(e) => setBirthPlace(e.target.value)} className={`${inputCls} pl-9`} placeholder="如：北京" />
            </div>
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">窗口前移（天）</label>
            <input type="number" min={0} max={14} value={offsetBefore} onChange={(e) => setOffsetBefore(Number(e.target.value))} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] text-slate-400 font-sans mb-1 block">窗口后延（天）</label>
            <input type="number" min={0} max={14} value={offsetAfter} onChange={(e) => setOffsetAfter(Number(e.target.value))} className={inputCls} />
          </div>
        </div>
        <button
          type="button"
          onClick={handleCalculate}
          disabled={loading}
          className="mt-3 px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2"
        >
          <Baby className="w-4 h-4" />
          {loading ? "正在排盘评分…" : "开始剖腹产择日"}
        </button>
      </div>

      {error && (
        <div className="bg-red-950/40 border border-red-900 text-red-200 rounded-lg p-3 text-sm">{error}</div>
      )}

      {result && (
        <>
          {/* 统计 */}
          <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
            <p className="text-xs text-slate-400 mb-2">{result.windowNote}</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-3">
                <div className="text-lg font-bold text-amber-300">{result.stats.totalCandidates}</div>
                <div className="text-[10px] text-slate-500">候选时刻</div>
              </div>
              <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-3">
                <div className="text-lg font-bold text-emerald-400">{result.stats.afterFilter}</div>
                <div className="text-[10px] text-slate-500">有效候选</div>
              </div>
              <div className="bg-[#030612]/60 border border-slate-900/60 rounded-lg p-3">
                <div className="text-lg font-bold text-sky-400">{result.stats.bestScore}</div>
                <div className="text-[10px] text-slate-500">最高分</div>
              </div>
            </div>
            <div className="mt-3 bg-emerald-950/20 border border-emerald-900/40 rounded-lg p-2.5">
              <p className="text-xs text-emerald-300 font-semibold">🎯 {result.recommendation}</p>
            </div>
          </div>

          {/* 候选列表 */}
          <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-4">
            <h4 className="text-xs font-bold text-amber-400 mb-3 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5" /> 推荐候选（{result.candidates.length} 个）
            </h4>
            <div className="flex flex-col gap-2">
              {result.candidates.map((c: CesareanCandidate, i: number) => (
                <CandidateCard
                  key={c.dateTime}
                  cand={c}
                  rank={i + 1}
                  expanded={expanded === i}
                  onToggle={() => setExpanded(expanded === i ? null : i)}
                  onNaming={() => handleNaming(c)}
                />
              ))}
            </div>
          </div>

          {/* 取名联动 */}
          {namingFor && (
            <div className="bg-[#090d1a] border border-indigo-900/40 rounded-xl p-4">
              <h4 className="text-xs font-bold text-indigo-300 mb-2 flex items-center gap-2">
                <Baby className="w-3.5 h-3.5" /> 选定 {namingFor.display}（{namingFor.hourBranch}时）→ 取名推荐
              </h4>
              {namingResult ? (
                <div className="flex flex-col gap-1.5">
                  <p className="text-[11px] text-slate-400">{namingResult.patternSummary}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 mt-1">
                    {namingResult.candidates.slice(0, 6).map((n: any, i: number) => (
                      <div key={i} className="flex items-center justify-between bg-[#030612]/60 border border-slate-900/60 rounded-lg px-2.5 py-1.5">
                        <div>
                          <span className="text-sm font-bold text-amber-200">{n.fullName}</span>
                          <span className="text-[10px] text-slate-500 ml-2">{n.meaning.slice(0, 24)}…</span>
                        </div>
                        <span className="text-xs font-bold text-emerald-400">{n.score}分</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-600 mt-1">💡 姓氏以「宝宝」占位，请到「姓名学·八字取名」用真实姓氏计算。</p>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">计算中…</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** 候选卡片 */
function CandidateCard({ cand, rank, expanded, onToggle, onNaming }: {
  cand: CesareanCandidate; rank: number; expanded: boolean; onToggle: () => void; onNaming: () => void;
}) {
  const scoreColor = cand.totalScore >= 75 ? "text-emerald-400" : cand.totalScore >= 60 ? "text-amber-400" : "text-slate-400";
  return (
    <div className="bg-[#0d0d1a] border border-[#1a1a2e] rounded-lg">
      <button type="button" onClick={onToggle} className="w-full flex items-center justify-between px-3 py-2.5 cursor-pointer hover:bg-[#12122a] transition-colors rounded-lg">
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-slate-600 w-4">{rank}</span>
          <span className="text-sm font-bold text-amber-200">{cand.display}</span>
          <span className="text-[10px] text-slate-500">{cand.lunarDisplay}</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">{cand.hourBranch}时</span>
          {cand.missing.length > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-red-900/30 text-red-400 text-[10px]">缺{cand.missing.join("")}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-lg font-bold ${scoreColor}`}>{cand.totalScore}<span className="text-[10px] text-slate-500">分</span></span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-slate-500" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
        </div>
      </button>
      {expanded && (
        <div className="px-3 pb-3 flex flex-col gap-2 border-t border-[#1a1a2e] pt-2">
          {/* 四柱 + 分维度 */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-slate-500">四柱：</span>
            {[cand.pillars.year, cand.pillars.month, cand.pillars.day, cand.pillars.hour].map((p, i) => (
              <span key={i} className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-200 font-mono">{p}</span>
            ))}
            <span className="text-slate-500 ml-2">日主 <span style={{ color: ELEMENT_COLORS[cand.dayElement] }}>{cand.dayElement}</span></span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {[['八字', cand.baziScore, '#f59e0b'], ['紫微', cand.ziweiScore, '#818cf8'], ['七政', cand.qizhengScore, '#38bdf8'], ['择日', cand.dateScore, '#34d399'], ['父母', cand.parentScore, '#f472b6']].map(([label, v, color]) => (
              <div key={label as string} className="bg-[#030612]/60 border border-slate-900/60 rounded p-1.5">
                <div className="text-[11px] text-slate-500">{label}</div>
                <div className="text-xs font-bold" style={{ color: color as string }}>{v}</div>
              </div>
            ))}
          </div>
          {/* 紫微/七政 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[10px] text-slate-400">
            <p>✨ 紫微：命宫{cand.ziweiMingGong}，主星 {cand.ziweiMainStars.join("、") || "空宫"}，四化 {cand.ziweiSihua}</p>
            <p>🌌 七政：命度主 {cand.qizhengMingDu}</p>
          </div>
          {/* 择日 */}
          {cand.dateNotes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {cand.dateNotes.map((n, i) => (
                <span key={i} className={`px-1.5 py-0.5 rounded text-[10px] ${n.includes("黄") || n.includes("德") ? "bg-amber-900/30 text-amber-400" : "bg-slate-800 text-slate-500"}`}>{n}</span>
              ))}
            </div>
          )}
          {/* B2561：父母联动说明（parentNotes 引擎产此前 UI 零消费——⑥缺口） */}
          {cand.parentNotes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {cand.parentNotes.map((n, i) => (
                <span key={i} className="px-1.5 py-0.5 rounded text-[10px] bg-pink-900/30 text-pink-300">{n}</span>
              ))}
            </div>
          )}
          {/* 优缺点 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {cand.pros.length > 0 && (
              <div>
                <span className="text-[10px] text-emerald-400 block mb-0.5">优点</span>
                {cand.pros.map((p, i) => <p key={i} className="text-[10px] text-emerald-300/70">▸ {p}</p>)}
              </div>
            )}
            {cand.cons.length > 0 && (
              <div>
                <span className="text-[10px] text-red-400 block mb-0.5">不足</span>
                {cand.cons.map((p, i) => <p key={i} className="text-[10px] text-red-300/70">▸ {p}</p>)}
              </div>
            )}
          </div>
          <p className="text-[10px] text-slate-500">{cand.summary}</p>
          <button type="button" onClick={onNaming} className="self-start px-3 py-1.5 rounded-lg bg-indigo-900/40 hover:bg-indigo-800/50 border border-indigo-800 text-indigo-300 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5">
            <Baby className="w-3 h-3" /> 以此日取名
          </button>
        </div>
      )}
    </div>
  );
}
