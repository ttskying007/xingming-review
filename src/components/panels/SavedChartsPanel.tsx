/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { FolderHeart } from "lucide-react";
import { FullXMSYReport } from "../../engine/types.ts";
import { getModernZodiac } from "../../utils/zodiac.ts";

export interface SavedChartsPanelProps {
  savedCharts: any[];
  newChartSaveName: string;
  setNewChartSaveName: (v: string) => void;
  comparisonChartId: string | null;
  setComparisonChartId: (v: string | null) => void;
  isComparisonMode: boolean;
  setIsComparisonMode: (v: boolean) => void;
  report: FullXMSYReport | null;
  saveCurrentChart: () => void;
  loadSavedChartParams: (sc: any) => void;
  deleteSavedChart: (id: string, e: React.MouseEvent) => void;
}

export default function SavedChartsPanel({
  savedCharts, newChartSaveName, setNewChartSaveName,
  comparisonChartId, setComparisonChartId,
  isComparisonMode, setIsComparisonMode,
  report, saveCurrentChart, loadSavedChartParams, deleteSavedChart,
}: SavedChartsPanelProps) {
  return (
    <div className="glass-card glow-border rounded-xl p-5 shadow-2xl flex flex-col gap-4">
      <h3 className="text-sm font-semibold tracking-wide text-slate-300 flex items-center gap-2 font-serif">
        <FolderHeart className="w-4 h-4 text-rose-400" />
        已存命盘及重叠对比工作台
      </h3>
      <div className="flex flex-col gap-2.5">
        <label className="block text-xs text-slate-500 font-sans font-medium">存盘当前推算参数</label>
        <div className="flex gap-2">
          <input type="text" placeholder="请输入命盘说明（如：张三 2026）" value={newChartSaveName} onChange={(e) => setNewChartSaveName(e.target.value)}
            className="flex-1 bg-[#030612] border border-slate-800 rounded px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500" id="save_chart_name_input" />
          <button type="button" onClick={saveCurrentChart} disabled={!report}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-800 disabled:text-slate-600 px-3 py-1.5 text-xs text-white rounded font-sans font-semibold transition-colors cursor-pointer" id="save_chart_btn">存盘</button>
        </div>
      </div>

      {savedCharts.length > 0 && (
        <div className="border-t border-slate-900 pt-3 flex flex-col gap-2">
          <span className="text-xs font-semibold text-slate-400 font-sans">本地已存命盘库 ({savedCharts.length})</span>
          <div className="max-h-[180px] overflow-y-auto pr-1 flex flex-col gap-2 custom-scrollbar">
            {savedCharts.map((sc) => {
              const isActiveForComp = comparisonChartId === sc.id;
              return (
                <div key={sc.id} className={`p-2.5 rounded border transition-all duration-200 flex flex-col gap-1.5 ${isActiveForComp ? "bg-[#1e151a] border-rose-500/40" : "bg-[#04060f] border-slate-900 hover:border-slate-800"}`}>
                  <div className="flex justify-between items-start gap-1">
                    <span className="text-xs font-bold text-slate-200 truncate max-w-[150px]" title={sc.name}>{sc.name}</span>
                    <span className="text-[11px] font-mono text-slate-500">{sc.gender === "男" ? "乾造" : "坤造"}</span>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono">{sc.birthDate} {sc.birthTime}</p>
                  <div className="flex items-center justify-between gap-1 mt-1 pt-1.5 border-t border-slate-950">
                    <button type="button" onClick={() => loadSavedChartParams(sc)} className="text-[10px] text-indigo-400 hover:underline cursor-pointer flex items-center gap-0.5">加载</button>
                    <button type="button" onClick={() => { setComparisonChartId(sc.id); setIsComparisonMode(true); }}
                      className={`text-[10px] cursor-pointer flex items-center gap-0.5 font-bold ${isActiveForComp ? "text-rose-400" : "text-amber-500 hover:underline"}`}>
                      {isActiveForComp ? "对比中" : "设为对比"}
                    </button>
                    <button type="button" onClick={(e) => deleteSavedChart(sc.id, e)} className="text-[10px] text-red-500 hover:underline cursor-pointer">删除</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {comparisonChartId && (
        <div className="border-t border-slate-900 pt-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between bg-rose-950/20 p-2.5 rounded border border-rose-900/40">
            <div className="flex flex-col">
              <span className="text-xs font-bold text-rose-300">重叠对比分析模式</span>
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <span>对比盘:</span>
                <span className="truncate max-w-[100px]" title={savedCharts.find(c => c.id === comparisonChartId)?.name}>
                  {savedCharts.find(c => c.id === comparisonChartId)?.name}
                </span>
              </span>
            </div>
            <button type="button" onClick={() => setIsComparisonMode(!isComparisonMode)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${isComparisonMode ? "bg-rose-500" : "bg-slate-800"}`} id="comparison_mode_toggle">
              <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${isComparisonMode ? "translate-x-4" : "translate-x-0"}`} />
            </button>
          </div>

          {isComparisonMode && report && (
            <div className="bg-[#030612] p-2.5 rounded border border-slate-900 text-[10px] text-slate-400 leading-relaxed font-mono">
              <p className="text-xs font-bold text-amber-400/90 mb-1 flex items-center gap-1"><span>🆚 命身关键星体位移对比</span></p>
              {(() => {
                const activeStars = report?.astrometricData?.stars;
                const cChart = savedCharts.find(c => c.id === comparisonChartId);
                const compStars = cChart?.report?.astrometricData?.stars;
                if (!activeStars || !compStars) return <p className="text-slate-500 italic">暂无对照数据</p>;
                const keysToCompare = ["太阳", "太阴", "命度主星", "身度主星", "罗睺", "计都"];
                return keysToCompare.map(k => {
                  let starName = k;
                  if (k === "命度主星") starName = report?.astrometricData?.mingDuRuler || "太阳";
                  if (k === "身度主星") starName = report?.astrometricData?.shenDuRuler || "太阴";
                  const s1 = (Object.values(activeStars) as any).find((x: any) => x.name === starName);
                  const s2 = (Object.values(compStars) as any).find((x: any) => x.name === starName);
                  if (!s1 || !s2) return null;
                  const diff = s1.longitude - s2.longitude;
                  const diffStr = diff >= 0 ? `+${diff.toFixed(2)}°` : `${diff.toFixed(2)}°`;
                  return (
                    <div key={k} className="flex justify-between items-center py-0.5 border-b border-slate-950">
                      <span className="text-slate-300">{k}({starName})</span>
                      <span className="text-[11px] text-slate-500">{s1.longitude.toFixed(1)}° vs {s2.longitude.toFixed(1)}°</span>
                      <span className={diff >= 0 ? "text-emerald-400" : "text-rose-400"}>{diffStr}</span>
                    </div>
                  );
                });
              })()}
            </div>
          )}

          {isComparisonMode && report?.astrometricData?.stars && (
            <div className="bg-[#030612]/90 p-3 rounded border border-slate-900 text-[10px] text-slate-400 leading-normal flex flex-col gap-2 mt-2" id="sidereal_tropical_discrepancy_table">
              <p className="text-xs font-bold text-teal-400/90 flex items-center gap-1.5 font-sans"><span>🌌 恒星28宿与回归黄道十二星座投影偏差自验</span></p>
              <p className="text-[11px] text-slate-500 font-sans leading-normal">
                因<strong>岁差漂移 (Precession)</strong> 及二十八宿<strong>星宿不等距(Uneven Widths)</strong> 特性，本命生辰时刻在传统古籍28宿中的星占定位与现代天文学黄道十二星座投影在同一时刻下会产生显著差异，揭示古典星命与现代主流星座的系统投影偏差：
              </p>
              <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto pr-1 select-all custom-scrollbar">
                {/* B4824：只列前 8 颗星 —— 提示放列表上方（放 map 之后距 21 行，超 ±14 窗口） */}
                {Object.values(report.astrometricData.stars).length > 8 && (
                  <div className="text-[11px] text-slate-500 italic" data-testid="saved_stars_more">
                    共 {Object.values(report.astrometricData.stars).length} 颗，列前 8 颗
                  </div>
                )}
                {Object.values(report.astrometricData.stars).slice(0, 8).map((s: any, sIdx: number) => {
                  const mZod = getModernZodiac(s?.longitude || 0);
                  return (
                    <div key={`${s?.name || sIdx}-${sIdx}`} className="bg-slate-950/40 p-1.5 rounded border border-slate-900/60 transition-all hover:border-teal-900">
                      <div className="flex justify-between items-center text-slate-300 font-sans">
                        <span className="font-bold text-teal-300">{s?.name || "未知曜星"} (黄经: {(s?.longitude || 0).toFixed(1)}°)</span>
                        <span className="text-[11px] font-mono text-indigo-400">落宫: {s?.palaceName || "未定"}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 mt-1 font-mono text-[11px]">
                        <div>
                          <span className="text-slate-500 font-sans block text-[11px] uppercase">恒星世传28宿</span>
                          <div className="text-amber-200 mt-0.5">{s?.mansionName || "无"}宿 {(s?.mansionDegreeIn宿 || 0).toFixed(1)}度</div>
                        </div>
                        <div>
                          <span className="text-slate-500 font-sans block text-[11px] uppercase">回归黄道十二星座</span>
                          <div className="text-sky-300 mt-0.5">{mZod.name} {mZod.degree.toFixed(1)}度</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
