import React from "react";
import { FullXMSYReport } from "../../engine/types.ts";

interface LifespanOrbitPanelProps {
  report: FullXMSYReport;
  activeLifespanIndex: number | null;
  setActiveLifespanIndex: (v: number | null) => void;
  isPlayingLifespan: boolean;
  setIsPlayingLifespan: (v: boolean) => void;
  limitMode: string;
  setLimitMode: (v: any) => void;
  activePeriod: any;
}

export default function LifespanOrbitPanel({
  report, activeLifespanIndex, setActiveLifespanIndex,
  isPlayingLifespan, setIsPlayingLifespan,
  limitMode, setLimitMode, activePeriod,
}: LifespanOrbitPanelProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2 mb-3">
        <button
          type="button"
          onClick={() => {
            const len = report?.timeline?.length || 0;
            if (len === 0) return;
            if (activeLifespanIndex === null || activeLifespanIndex === 0) setActiveLifespanIndex(len > 0 ? len - 1 : null);
            else setActiveLifespanIndex(activeLifespanIndex - 1);
            setIsPlayingLifespan(false);
          }}
          className="p-1 px-2 text-[10px] bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded cursor-pointer transition-all"
          title="上一步大限"
        >
          ◀ 前限
        </button>

        <button
          type="button"
          onClick={() => setIsPlayingLifespan(!isPlayingLifespan)}
          className={`p-1 px-3 text-[10px] font-bold rounded cursor-pointer transition-all flex items-center gap-1 ${
            isPlayingLifespan ? "bg-rose-950 border border-rose-800 text-rose-300 animate-pulse hover:bg-rose-900" : "bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400"
          }`}
        >
          {isPlayingLifespan ? "⏸ 暂停演进" : "▶ 开启一生星轨流转"}
        </button>

        <button
          type="button"
          onClick={() => {
            const len = report?.timeline?.length || 0;
            if (len === 0) return;
            if (activeLifespanIndex === null || activeLifespanIndex >= len - 1) setActiveLifespanIndex(0);
            else setActiveLifespanIndex(activeLifespanIndex + 1);
            setIsPlayingLifespan(false);
          }}
          className="p-1 px-2 text-[10px] bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded cursor-pointer transition-all"
          title="下一步大限"
        >
          后限 ▶
        </button>

        {activeLifespanIndex !== null && (
          <button
            type="button"
            onClick={() => { setActiveLifespanIndex(null); setIsPlayingLifespan(false); }}
            className="ml-auto text-[11px] text-slate-500 hover:text-slate-300 transition-all underline cursor-pointer"
          >
            重置星位
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 mb-2.5 pb-2 border-b border-slate-900/60">
        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">模式:</span>
        <div className="flex bg-slate-950/80 border border-slate-900 rounded p-0.5">
          <button type="button" onClick={() => setLimitMode("DONGWEI_DEGREE")} className={`text-[11px] px-2 py-0.5 rounded transition-all cursor-pointer font-medium ${limitMode === "DONGWEI_DEGREE" ? "bg-indigo-950 border border-indigo-500/50 text-indigo-200 font-bold" : "text-slate-400 hover:text-slate-200"}`}>洞微度限</button>
          <button type="button" onClick={() => setLimitMode("DONGWEI_PALACE")} className={`text-[11px] px-2 py-0.5 rounded transition-all cursor-pointer font-medium ${limitMode === "DONGWEI_PALACE" ? "bg-indigo-950 border border-indigo-500/50 text-indigo-200 font-bold" : "text-slate-400 hover:text-slate-200"}`}>百六限</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 mb-2.5 max-h-[80px] overflow-y-auto pr-0.5 custom-scrollbar">
        {report?.timeline?.map((p: any, idx: number) => {
          const isCurrent = activeLifespanIndex === idx;
          return (
            <button
              key={`milestone-${idx}-${p.startAge || idx}-${p.endAge || idx}`}
              type="button"
              onClick={() => { setActiveLifespanIndex(idx); setIsPlayingLifespan(false); }}
              className={`text-[11px] font-mono px-2 py-1 rounded transition-all cursor-pointer ${isCurrent ? "bg-amber-500 text-slate-950 font-bold font-sans" : "bg-slate-900 hover:bg-slate-800/80 text-slate-300 border border-slate-900/60"}`}
            >
              {p.startAge}-{p.endAge}岁
            </button>
          );
        })}
      </div>

      {activePeriod ? (
        <div className="glass-card glow-border p-2.5 rounded font-sans text-xs flex flex-col gap-1.5 transition-all">
          <div className="flex justify-between items-center text-[11px] border-b border-slate-950 pb-1">
            <span className="font-bold text-amber-300">【第 {activeLifespanIndex !== null ? activeLifespanIndex + 1 : ""} 大限】：{activePeriod.palaceName}宫（{activePeriod.startAge}-{activePeriod.endAge}岁）</span>
            <span className="text-[11px] text-indigo-400 bg-indigo-950/40 border border-indigo-900/30 px-1.5 py-px rounded font-mono font-bold">大限流韵</span>
          </div>
          <p className="text-[11px] text-slate-300 font-normal leading-relaxed">{activePeriod.description}</p>
          <div className="bg-slate-950/60 p-1.5 rounded text-[10px] text-slate-400 font-mono flex flex-wrap gap-x-2.5 gap-y-1">
            <span>地支: <strong className="text-slate-200">{activePeriod.palaceName}</strong></span>
            <span>宿星: <strong className="text-teal-400">{activePeriod.mansionName}</strong></span>
            <span>重点: <strong className="text-amber-400">{activePeriod.timing_trigger?.direction || "局势运化"}</strong></span>
          </div>
          {activePeriod.timing_trigger && (
            <div className="text-[10px] bg-slate-900/40 p-1.5 rounded border border-slate-950/50 mt-1">
              <div className="text-slate-400 font-sans"><span className="text-indigo-400 font-bold font-mono">本命:</span> {activePeriod.timing_trigger.natal_theme}</div>
              <div className="text-slate-400 font-sans mt-1"><span className="text-indigo-400 font-bold font-mono">限度:</span> {activePeriod.timing_trigger.timing_support}</div>
            </div>
          )}
          {activePeriod.periodSummary && (
            <div className="text-[10px] text-slate-400 font-sans leading-relaxed border-t border-slate-900/60 pt-2 mt-1.5 whitespace-pre-wrap">
              <span className="text-[11px] text-indigo-400 font-bold block mb-1">🪐 大限吉凶体用统论：</span>
              {activePeriod.periodSummary.overallDirection}
            </div>
          )}
          {/* B2564：限层八字维度+洞微飞限明细——limitTenDeity/limitTwelveChangsheng/limitShensha/
              annualLimitDetails(含 B158 feixian 洞微飞限逐岁飞宫) 引擎产此前 UI 零消费（⑥缺口） */}
          {(activePeriod.limitTenDeity || activePeriod.limitTwelveChangsheng || (activePeriod.limitShensha && activePeriod.limitShensha.length > 0)) && (
            <div className="flex flex-wrap items-center gap-1 mt-1.5">
              {activePeriod.limitTenDeity && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/50 border border-slate-800 text-slate-300">
                  限干十神：<span className="text-amber-300 font-bold">{activePeriod.limitTenDeity}</span>
                </span>
              )}
              {activePeriod.limitTwelveChangsheng && (
                <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/50 border border-slate-800 text-slate-300">
                  十二长生：<span className="text-sky-300">{activePeriod.limitTwelveChangsheng}</span>
                </span>
              )}
              {(activePeriod.limitShensha || []).map((sh: string, i: number) => (
                <span key={i} className="text-[11px] px-1 py-0.5 rounded bg-purple-950/40 border border-purple-900/40 text-purple-300">{sh}</span>
              ))}
            </div>
          )}
          {activePeriod.annualLimitDetails && activePeriod.annualLimitDetails.length > 0 && (
            <div className="mt-1.5 border-t border-slate-900/60 pt-1.5">
              <span className="text-[11px] text-indigo-400 font-bold block mb-1">🌀 洞微飞限·逐岁飞宫（本限段）：</span>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                {/* B4824：只列前 16 条年度限运 —— 必须明说还有更多 */}
                {activePeriod.annualLimitDetails.length > 16 && (
                  <div className="col-span-full text-[11px] text-slate-500 italic" data-testid="lifespan_details_more">
                    共 {activePeriod.annualLimitDetails.length} 条，列前 16 条
                  </div>
                )}
                {activePeriod.annualLimitDetails.slice(0, 16).map((d: any, i: number) => (
                  <div key={i} className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                    <span className="text-slate-500">{d.age}岁</span>
                    <span className="text-slate-300">{d.palaceName}</span>
                    <span className="text-teal-500/80">{d.mansionName}</span>
                    {d.feixian && (
                      <span className="text-amber-400/80" title={`洞微飞限：${d.feixian.palace}（${d.feixian.enginePalace}）· 属 ${d.feixian.group} 段${d.feixian.flag ? ' · ' + d.feixian.flag : ''}`}>
                        飞→{d.feixian.palace}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {activePeriod.annualLimitDetails.length > 16 && (
                <div className="text-[11px] text-slate-600 mt-0.5">（余 {activePeriod.annualLimitDetails.length - 16} 岁略）</div>
              )}
            </div>
          )}
          <div className="text-[11px] text-slate-500 italic mt-0.5 leading-normal">
            💡 观察左侧圆形星盘：黄道星群在大限岁月中发生顺/逆偏移，黄色虚线指引限行地盘相位。
          </div>
        </div>
      ) : (
        <p className="text-[10px] text-slate-500 italic text-center py-2">
          点击上方按钮或大运年岁，即可即时演算本命星轨在大限中的岁差位移与行度映射。
        </p>
      )}
    </div>
  );
}
