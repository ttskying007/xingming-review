/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微十二宫落点合参盘（G7.3b）
 * - 以甲方盘十二地支宫为底图（4×4 网格，洛书式回字布局）
 * - 甲方星曜金色原位展示，乙方星曜青色按「命宫对齐」映射叠加
 * - 乙方关键宫（命宫/夫妻宫/福德宫/官禄宫/财帛宫/迁移宫）落点徽章
 * - 点击宫格联动详情：双方星曜对比 + 关联说明
 */

import React, { useState } from "react";
import type { PalaceOverlayEntry } from "../../engine/synastry_engine.ts";

/** 宫格布局：与紫微盘一致（巽位起顺时针，东南→南→西南→西→西北→北→东北→东） */
const PALACE_GRID: { row: number; col: number }[] = [
  { row: 3, col: 2 }, { row: 3, col: 1 }, { row: 3, col: 0 },
  { row: 2, col: 0 }, { row: 1, col: 0 }, { row: 0, col: 0 },
  { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 },
  { row: 1, col: 3 }, { row: 2, col: 3 }, { row: 3, col: 3 },
];

const COLOR = {
  aMain: "#d4af37",   // 甲方主星（金）
  aAux: "#9aa0b5",    // 甲方辅星（银灰）
  bMain: "#38bdf8",   // 乙方主星（青）
  bAux: "#7dd3fc",    // 乙方辅星（浅青）
  keyBadge: "#f472b6",// 乙方关键宫徽章（玫红）
  mingBorder: "#d4af37",
};

interface SynastryPalaceChartProps {
  entries: PalaceOverlayEntry[];
  score: number;
  aName: string;
  bName: string;
}

export default function SynastryPalaceChart({ entries, score, aName, bName }: SynastryPalaceChartProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [showB, setShowB] = useState(true);
  const [showKey, setShowKey] = useState(true);

  const sel = selected !== null ? entries.find((e) => e.index === selected) : null;

  return (
    <div className="bg-[#090d1a] border border-slate-900 rounded-xl p-5">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h4 className="text-sm font-bold text-indigo-400 flex items-center gap-2">
          <span className="text-base">🛰️</span> 紫微十二宫落点合参盘
        </h4>
        <div className="flex items-center gap-3 text-[10px] text-slate-400 ml-auto">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLOR.aMain }} />
            {aName}主星
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLOR.aAux }} />
            {aName}辅星
          </span>
          {showB && (
            <>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLOR.bMain }} />
                {bName}主星
              </span>
              {showKey && (
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: COLOR.keyBadge }} />
                  {bName}关键宫
                </span>
              )}
            </>
          )}
          <label className="flex items-center gap-1 cursor-pointer select-none">
            <input type="checkbox" checked={showB} onChange={(e) => setShowB(e.target.checked)} className="accent-sky-500" />
            显示乙方星曜
          </label>
          {showB && (
            <label className="flex items-center gap-1 cursor-pointer select-none">
              <input type="checkbox" checked={showKey} onChange={(e) => setShowKey(e.target.checked)} className="accent-pink-500" />
              关键宫标记
            </label>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-5">
        {/* 盘面 */}
        <div className="shrink-0 w-full lg:w-[420px] aspect-square grid grid-cols-4 grid-rows-4 gap-1">
          {entries.map((e) => {
            const pos = PALACE_GRID[e.index];
            const isSel = selected === e.index;
            const keyPalaces = showKey ? e.bKeyPalaces : [];
            const bStars = showB ? [...e.bMain, ...e.bAux] : [];
            return (
              <button
                key={e.index}
                onClick={() => setSelected(isSel ? null : e.index)}
                className={`relative flex flex-col items-start justify-between p-1.5 rounded-lg border text-left transition-all cursor-pointer ${
                  isSel
                    ? "border-amber-400 bg-amber-950/25"
                    : e.isAMingGong
                    ? "border-amber-700/60 bg-[#151530]"
                    : "border-[#2a2a4e] bg-[#111128] hover:bg-[#1a1a3a]"
                }`}
                style={{ gridRow: pos.row + 1, gridColumn: pos.col + 1 }}
              >
                {/* 宫名 + 地支 */}
                <div className="flex items-center gap-1 w-full">
                  <span className="text-[10px] font-bold" style={{ color: e.isAMingGong ? COLOR.aMain : "#e2e8f0" }}>
                    {e.palaceName}
                  </span>
                  <span className="text-[11px] text-slate-600 font-mono">{e.dizhi}</span>
                  {keyPalaces.length > 0 && (
                    <span
                      className="ml-auto text-[11px] px-1 py-px rounded-full font-bold"
                      style={{ color: COLOR.keyBadge, backgroundColor: `${COLOR.keyBadge}22` }}
                    >
                      {keyPalaces[0]}
                    </span>
                  )}
                </div>

                {/* 星曜 */}
                <div className="flex flex-col gap-px w-full">
                  <div className="flex flex-wrap gap-x-1.5 gap-y-px">
                    {e.aMain.map((s) => (
                      <span key={s} className="text-[10px] font-bold" style={{ color: COLOR.aMain }}>
                        {s}
                      </span>
                    ))}
                    {e.aMain.length === 0 && <span className="text-[11px] text-slate-700">空</span>}
                  </div>
                  <div className="flex flex-wrap gap-x-1.5 gap-y-px">
                    {e.aAux.map((s) => (
                      <span key={s} className="text-[11px]" style={{ color: COLOR.aAux }}>
                        {s}
                      </span>
                    ))}
                  </div>
                  {bStars.length > 0 && (
                    <div className="flex flex-wrap gap-x-1.5 gap-y-px border-t border-[#22304a] pt-px mt-px">
                      {e.bMain.map((s) => (
                        <span key={s} className="text-[10px] font-bold" style={{ color: COLOR.bMain }}>
                          {s}
                        </span>
                      ))}
                      {e.bAux.map((s) => (
                        <span key={s} className="text-[11px]" style={{ color: COLOR.bAux }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
            );
          })}

          {/* 中央合盘总分 */}
          <div
            className="rounded-lg border border-[#2a2a4e] bg-[#0d0d1a] flex flex-col items-center justify-center gap-1"
            style={{ gridRow: 2, gridColumn: 2, gridRowEnd: 4, gridColumnEnd: 4 }}
          >
            <div className="text-3xl font-bold text-amber-400">{score}</div>
            <div className="text-[11px] text-slate-500">合盘总分</div>
            <div className="text-[11px] text-slate-600 text-center px-2 leading-tight">
              点击宫格查看双方星曜对比
            </div>
          </div>
        </div>

        {/* 详情面板 */}
        <div className="flex-1 min-h-[180px] rounded-lg border border-[#2a2a4e] bg-[#0d0d1a] p-4">
          {!sel ? (
            <div className="h-full flex flex-col items-center justify-center text-[11px] text-slate-600 gap-2">
              <span className="text-2xl">👆</span>
              点击任意宫格，查看该宫位双方星曜落点与关联说明
              <span className="text-[11px] text-slate-700">
                乙方盘按「命宫对齐甲方命宫」平移映射（{bName}命宫落{aName}命宫位）
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-100">
                  {sel.palaceName}宫
                </span>
                <span className="text-[10px] text-slate-500 font-mono">{sel.dizhi}（{aName}盘）</span>
                {sel.isAMingGong && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded font-bold" style={{ color: COLOR.aMain, backgroundColor: `${COLOR.aMain}22` }}>
                    {aName}命宫
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#151530] border border-[#2a2a4e] p-2.5">
                  <div className="text-[10px] font-bold text-amber-400 mb-1.5">{aName}星曜</div>
                  <div className="text-slate-300">
                    <span className="text-slate-500">主星：</span>
                    {sel.aMain.length > 0 ? sel.aMain.join("、") : "空宫"}
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    <span className="text-slate-600">辅星：</span>
                    {sel.aAux.length > 0 ? sel.aAux.join("、") : "无"}
                  </div>
                </div>
                <div className="rounded-lg bg-[#0f2438] border border-[#1e3a5f] p-2.5">
                  <div className="text-[10px] font-bold text-sky-400 mb-1.5">{bName}星曜（映射落点）</div>
                  <div className="text-slate-300">
                    <span className="text-slate-500">主星：</span>
                    {sel.bMain.length > 0 ? sel.bMain.join("、") : "空宫"}
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    <span className="text-slate-600">辅星：</span>
                    {sel.bAux.length > 0 ? sel.bAux.join("、") : "无"}
                  </div>
                </div>
              </div>

              {sel.bKeyPalaces.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {sel.bKeyPalaces.map((k) => (
                    <span key={k} className="text-[11px] px-1.5 py-0.5 rounded-full font-bold" style={{ color: COLOR.keyBadge, backgroundColor: `${COLOR.keyBadge}22` }}>
                      {bName}{k}
                    </span>
                  ))}
                </div>
              )}

              {sel.relation && (
                <div className="text-[11px] text-slate-400 leading-relaxed border-t border-[#2a2a4e] pt-2">
                  {sel.relation}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
