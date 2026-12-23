/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门择吉扫描（G7.3d）
 * 目标日期 + 扫描天数 → 逐日吉凶汇总（均分/等级/吉时推荐），
 * 点击展开当日 12 时辰明细（评分条、值符值使、落宫与吉凶原因）。
 */

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { analyzeZeji } from "../../engine/qimen/qimen_zeji.ts";
import type { ZejiDaySummary, ZejiEntry } from "../../engine/qimen/qimen_zeji.ts";

const DAY_OPTIONS = [3, 7, 14];

const LEVEL_STYLE: Record<string, { text: string; bg: string; bar: string }> = {
  吉: { text: "text-emerald-400", bg: "bg-emerald-900/30", bar: "#34d399" },
  平: { text: "text-amber-300", bg: "bg-amber-900/30", bar: "#fbbf24" },
  凶: { text: "text-red-400", bg: "bg-red-900/30", bar: "#f87171" },
};

export default function ZejiScanner({ defaultDate }: { defaultDate?: string }) {
  const [dateStr, setDateStr] = useState(() => defaultDate ?? todayStr());
  const [days, setDays] = useState(7);
  const [expanded, setExpanded] = useState<string | null>(null);

  const summaries = useMemo(() => {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return [];
    return analyzeZeji(
      { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() },
      { days },
    );
  }, [dateStr, days]);

  return (
    <div className="glass-card glow-border rounded-xl p-4">
      {/* 标题 + 控制 */}
      <div className="flex items-center gap-1.5 mb-3">
        <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
        <span className="text-[11px] text-slate-400 font-sans">择吉扫描</span>
        <span className="ml-auto flex items-center gap-2">
          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="px-2 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs focus:outline-none focus:border-amber-500"
          />
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="px-2 py-1 rounded bg-[#1a1a2e] border border-[#2a2a4e] text-slate-200 text-xs focus:outline-none focus:border-amber-500"
          >
            {DAY_OPTIONS.map((d) => (
              <option key={d} value={d}>近{d}日</option>
            ))}
          </select>
        </span>
      </div>

      {/* 图例 */}
      <div className="flex flex-wrap items-center gap-3 mb-2 text-[11px] text-slate-500">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#34d399" }} />吉（≥7 分）</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#fbbf24" }} />平（4-6 分）</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#f87171" }} />凶（≤3 分）</span>
        <span className="text-slate-700">评分 = 值符星 + 值符宫门 + 值使门 + 空亡 + 天盘三奇</span>
      </div>

      {/* 逐日卡片 */}
      <div className="flex flex-col gap-1.5">
        {summaries.map((day) => (
          <DayCard
            key={day.date}
            day={day}
            open={expanded === day.date}
            onToggle={() => setExpanded(expanded === day.date ? null : day.date)}
          />
        ))}
        {summaries.length === 0 && (
          <div className="text-[10px] text-slate-600 py-2">请选择有效的起始日期</div>
        )}
      </div>
    </div>
  );
}

function todayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function DayCard({
  day,
  open,
  onToggle,
}: {
  day: ZejiDaySummary;
  open: boolean;
  onToggle: () => void;
}) {
  const st = LEVEL_STYLE[day.level];
  return (
    <div className="rounded-lg bg-[#0d0d1a] border border-[#1a1a2e] overflow-hidden">
      {/* 汇总行 */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-3 py-2 hover:bg-[#12122a] transition-colors cursor-pointer text-left"
      >
        <span className="text-xs font-mono text-slate-200 shrink-0">{day.date}</span>
        <span className="text-[10px] text-slate-500 font-mono shrink-0">{day.dayGanZhi}</span>
        {/* 均分条 */}
        <div className="flex-1 flex items-center gap-1.5 min-w-0">
          <div className="flex-1 h-1.5 bg-slate-900 rounded-full overflow-hidden max-w-[140px]">
            <div
              className="h-full rounded-full"
              style={{ width: `${day.avgScore * 10}%`, backgroundColor: st.bar }}
            />
          </div>
          <span className="text-[10px] font-mono text-slate-500">{day.avgScore}分</span>
        </div>
        <span className={`text-[11px] px-1.5 py-px rounded font-bold ${st.text} ${st.bg}`}>
          {day.level}
        </span>
        <span className="text-[11px] text-slate-500 shrink-0">吉时</span>
        <span className="flex gap-1 flex-wrap shrink-0 max-w-[160px]">
          {day.bestHours.length > 0 ? (
            day.bestHours.map((h) => (
              <span key={h} className="text-[11px] px-1 py-px rounded bg-emerald-900/25 text-emerald-400">
                {h}
              </span>
            ))
          ) : (
            <span className="text-[11px] text-slate-700">无</span>
          )}
        </span>
        {open ? (
          <ChevronUp className="w-3 h-3 text-slate-600 shrink-0" />
        ) : (
          <ChevronDown className="w-3 h-3 text-slate-600 shrink-0" />
        )}
      </button>

      {/* 时辰明细 */}
      {open && (
        <div className="border-t border-[#1a1a2e] px-2 py-1.5 flex flex-col">
          {day.entries.map((e) => (
            <HourRow key={e.hour} entry={e} />
          ))}
        </div>
      )}
    </div>
  );
}

function HourRow({ entry }: { entry: ZejiEntry }) {
  const st = LEVEL_STYLE[entry.level];
  return (
    <div className="flex items-center gap-2 px-1 py-1 rounded hover:bg-[#12122a]">
      <span className="text-[10px] font-bold text-slate-200 w-8 shrink-0">{entry.hourLabel}</span>
      <span className="text-[11px] text-slate-600 font-mono w-12 shrink-0">{entry.hourGanZhi}</span>
      <div className="w-12 shrink-0 flex items-center gap-1">
        <span className={`text-[11px] font-bold ${st.text}`}>{entry.score}</span>
      </div>
      <div className="flex-1 h-1 bg-slate-900 rounded-full overflow-hidden min-w-0 max-w-[100px]">
        <div
          className="h-full rounded-full"
          style={{ width: `${entry.score * 10}%`, backgroundColor: st.bar }}
        />
      </div>
      <span className={`text-[11px] px-1 py-px rounded ${st.text} ${st.bg} shrink-0`}>{entry.level}</span>
      <span className="text-[11px] text-slate-500 shrink-0">
        <b className="text-amber-400/90">{entry.star}</b>·{entry.door}·<b className="text-sky-400/90">{entry.zhiShiDoor}</b>·{entry.palaceName}
      </span>
      <span className="hidden md:block text-[11px] text-slate-600 truncate flex-1 text-right">
        {entry.reason.slice(0, 3).join(" / ")}{/* trunc-ok: 原因文本拼接前 3 条（非列表展示） */}
      </span>
    </div>
  );
}
