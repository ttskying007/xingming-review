/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 值符值使转盘（G7.3d）
 * 九宫洛书位高亮值符（金色）/值使（青色）落宫，点击宫格联动详情，
 * 支持显示开关与图例。
 */

import React, { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { QimenChart } from "../../engine/qimen";
import { STAR_LUCK, DOOR_LUCK, GOD_LUCK } from "../../engine/qimen";
import { extractZhiFuZhiShi } from "../../engine/qimen/qimen_zeji.ts";

// 九宫洛书布局（上排巽离坤 / 中排震中兑 / 下排艮坎乾）
const GRID = [
  [3, 8, 1],
  [2, 4, 6],
  [7, 0, 5],
];

const ZF_COLOR = "#d4af37"; // 值符金
const ZS_COLOR = "#38bdf8"; // 值使青

export default function ZhiFuZhiShiTurntable({ chart }: { chart: QimenChart }) {
  const info = useMemo(() => extractZhiFuZhiShi(chart), [chart]);
  const [showZhiFu, setShowZhiFu] = useState(true);
  const [showZhiShi, setShowZhiShi] = useState(true);
  const [selected, setSelected] = useState<number | null>(info.zhiFuPalace);

  const luckColor = (luck?: string) =>
    luck === "吉" ? "text-emerald-400" : luck === "凶" ? "text-red-400" : "text-slate-300";

  const selCell = selected !== null ? chart.tianPan[selected] : null;

  return (
    <div className="glass-card glow-border rounded-xl p-4">
      {/* 标题 + 开关 */}
      <div className="flex items-center gap-1.5 mb-3">
        <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-[11px] text-slate-400 font-sans">值符值使转盘</span>
        <span className="ml-auto flex items-center gap-3">
          <label className="flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showZhiFu}
              onChange={(e) => setShowZhiFu(e.target.checked)}
              className="accent-amber-500"
            />
            <span style={{ color: ZF_COLOR }}>值符</span>
          </label>
          <label className="flex items-center gap-1 text-[10px] text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showZhiShi}
              onChange={(e) => setShowZhiShi(e.target.checked)}
              className="accent-sky-500"
            />
            <span style={{ color: ZS_COLOR }}>值使</span>
          </label>
        </span>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        {/* 九宫转盘 */}
        <div className="grid grid-cols-3 gap-1.5 shrink-0 mx-auto md:mx-0" style={{ width: 264 }}>
          {GRID.flat().map((idx) => {
            const isZf = showZhiFu && info.zhiFuPalace === idx;
            const isZs = showZhiShi && info.zhiShiPalace === idx;
            const isCenter = idx === 4;
            const kong = (chart.kongWang ?? []).some((dz) =>
              chart.diPan[idx]?.diZhi?.includes(dz),
            );
            const isSel = selected === idx;
            return (
              <button
                key={idx}
                onClick={() => setSelected(idx)}
                className={`
                  relative flex flex-col items-center justify-center gap-0.5 p-1.5 rounded-lg border transition-all
                  ${isCenter ? "bg-[#1a1a2e]/50" : "bg-[#0d0d1a]"}
                  ${isSel ? "ring-1 ring-amber-400/60" : ""}
                  ${isZf && isZs
                    ? "border-amber-400/70 shadow-[0_0_10px_rgba(212,175,55,0.25)]"
                    : isZf
                      ? "border-amber-400/70 shadow-[0_0_10px_rgba(212,175,55,0.25)]"
                      : isZs
                        ? "border-sky-400/70 shadow-[0_0_10px_rgba(56,189,248,0.25)]"
                        : "border-[#1a1a3e] hover:border-[#2a2a4e]"}
                  cursor-pointer
                `}
                style={{ height: 84 }}
              >
                <span className="text-[11px] text-slate-600 font-mono">{chart.tianPan[idx]?.palace ?? ""}</span>
                {isZf && (
                  <span
                    className="text-[10px] font-bold px-1.5 py-px rounded"
                    style={{ color: ZF_COLOR, backgroundColor: `${ZF_COLOR}1a` }}
                  >
                    符{info.zhiFuStar}
                  </span>
                )}
                {isZs && (
                  <span
                    className="text-[10px] font-bold px-1.5 py-px rounded"
                    style={{ color: ZS_COLOR, backgroundColor: `${ZS_COLOR}1a` }}
                  >
                    使{info.zhiShiDoor}
                  </span>
                )}
                {!isZf && !isZs && (
                  <span className="text-[11px] text-slate-700">{chart.shenPan[idx]?.god ?? ""}</span>
                )}
                <div className="flex items-center gap-1 text-[11px] text-slate-600">
                  <span>{chart.tianPan[idx]?.tianPanStar ?? ""}</span>
                  {chart.renPan[idx]?.door && <span className="text-slate-700">{chart.renPan[idx]?.door}</span>}
                </div>
                {kong && <span className="absolute top-0.5 right-1 text-[11px] text-amber-500">空</span>}
              </button>
            );
          })}
        </div>

        {/* 详情面板 */}
        <div className="flex-1 rounded-lg bg-[#0d0d1a] border border-[#1a1a2e] p-3 min-h-[120px]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-200 font-sans">
              {selCell?.palace ?? "—"}
              <span className="ml-1.5 text-[11px] text-slate-500 font-mono">
                {selCell?.diZhi?.join("") ?? ""}
              </span>
            </span>
            <div className="flex gap-1.5">
              {selected === info.zhiFuPalace && (
                <span className="text-[11px] px-1.5 py-px rounded font-bold" style={{ color: ZF_COLOR, backgroundColor: `${ZF_COLOR}1a` }}>
                  值符落宫
                </span>
              )}
              {selected === info.zhiShiPalace && (
                <span className="text-[11px] px-1.5 py-px rounded font-bold" style={{ color: ZS_COLOR, backgroundColor: `${ZS_COLOR}1a` }}>
                  值使落宫
                </span>
              )}
            </div>
          </div>
          {selCell && (
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <DetailRow label="天盘星" value={selCell.tianPanStar ?? "—"} className={luckColor(STAR_LUCK[selCell.tianPanStar ?? ""])} />
              <DetailRow label="天盘奇仪" value={selCell.tianPanQi ?? "—"} className="text-sky-400" />
              <DetailRow label="地盘奇仪" value={chart.diPan[selected!]?.diPanQi ?? "—"} className="text-indigo-400" />
              <DetailRow label="人盘门" value={selCell.door ?? "—"} className={luckColor(DOOR_LUCK[selCell.door ?? ""])} />
              <DetailRow label="神盘" value={selCell.god ?? "—"} className={luckColor(GOD_LUCK[selCell.god ?? ""])} />
              <DetailRow
                label="空亡"
                value={
                  selCell.diZhi?.some((dz) => (chart.kongWang ?? []).includes(dz)) ? "逢空" : "无"
                }
                className={
                  selCell.diZhi?.some((dz) => (chart.kongWang ?? []).includes(dz))
                    ? "text-amber-500"
                    : "text-slate-600"
                }
              />
            </div>
          )}
          {/* 转盘说明 */}
          <div className="mt-2 pt-2 border-t border-[#1a1a2e] flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 text-[11px] text-slate-500">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ZF_COLOR }} />
              值符{info.zhiFuStar}落{info.zhiFuPalaceName}
              {info.zhiFuKong && <span className="text-amber-500">（空）</span>}
            </span>
            <span className="flex items-center gap-1 text-[11px] text-slate-500">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ZS_COLOR }} />
              值使{info.zhiShiDoor}落{info.zhiShiPalaceName}
              {info.zhiShiKong && <span className="text-amber-500">（空）</span>}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-slate-600 w-14 shrink-0">{label}：</span>
      <span className={`font-medium ${className ?? "text-slate-300"}`}>{value}</span>
    </div>
  );
}
