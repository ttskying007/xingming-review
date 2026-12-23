/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 每日/每周运势面板
 */

import React, { useState, useMemo, useCallback } from "react";
import { ChevronLeft, ChevronRight, Calendar, Star, Briefcase, DollarSign, Heart, Activity } from "lucide-react";
import type { FullXMSYReport } from "../../engine/types.ts";
import {
  calculateDailyFortune,
  calculateWeeklyFortune,
  getMonday,
  type DailyFortune,
  type WeeklyFortune,
  type FortuneRating,
} from "../../engine/fortune_engine.ts";

// ============================================================================
// 评分可视化
// ============================================================================

const RATING_STARS: Record<FortuneRating, number> = {
  "大吉": 5, "中吉": 4, "小吉": 3.5, "平": 3, "小凶": 2, "中凶": 1.5, "大凶": 1,
};

const RATING_COLORS: Record<FortuneRating, string> = {
  "大吉": "#fbbf24",
  "中吉": "#fb923c",
  "小吉": "#fde68a",
  "平": "#94a3b8",
  "小凶": "#a78bfa",
  "中凶": "#f87171",
  "大凶": "#dc2626",
};

function StarRating({ rating }: { rating: FortuneRating }) {
  const filled = RATING_STARS[rating] || 3;
  const color = RATING_COLORS[rating];
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => {
        const isHalf = filled - i === -0.5;
        const isFilled = i <= filled;
        return (
          <span key={i} className="relative text-base leading-none" style={{ color: isFilled || isHalf ? color : "#334155" }}>
            {isHalf ? "★" : isFilled ? "★" : "☆"}
          </span>
        );
      })}
    </div>
  );
}

function RatingBadge({ rating, label }: { rating: FortuneRating; label: string }) {
  const color = RATING_COLORS[rating];
  return (
    <span className="text-xs font-bold px-1.5 py-0.5 rounded" style={{ color, backgroundColor: `${color}20`, border: `1px solid ${color}40` }}>
      {label}: {rating}
    </span>
  );
}

// ============================================================================
// 维度卡片
// ============================================================================

const DIMENSION_CONFIG = [
  { id: "career" as const, label: "事业", icon: Briefcase, emoji: "💼" },
  { id: "wealth" as const, label: "财运", icon: DollarSign, emoji: "💰" },
  { id: "love" as const, label: "感情", icon: Heart, emoji: "❤️" },
  { id: "health" as const, label: "健康", icon: Activity, emoji: "🏥" },
];

interface DimensionCardProps {
  key?: React.Key;
  fortune: DailyFortune;
  dimKey: "career" | "wealth" | "love" | "health";
  label: string;
  emoji: string;
}

function DimensionCard({ fortune, dimKey, label, emoji }: DimensionCardProps) {
  const rating = fortune[dimKey];
  const color = RATING_COLORS[rating];
  return (
    <div className="flex flex-col gap-1.5 p-3 rounded-xl border border-slate-700/50 bg-slate-900/40">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-base">{emoji}</span>
          <span className="text-xs font-semibold text-slate-200">{label}</span>
        </div>
        <StarRating rating={rating} />
      </div>
      <div className="text-xs" style={{ color }}>
        {rating}
      </div>
    </div>
  );
}

// ============================================================================
// 周运势视图
// ============================================================================

function WeeklyView({ weekly }: { weekly: WeeklyFortune }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">
          {weekly.weekStart.getMonth() + 1}/{weekly.weekStart.getDate()} — {weekly.weekEnd.getMonth() + 1}/{weekly.weekEnd.getDate()}
        </span>
        <RatingBadge rating={weekly.overall} label="本周综合" />
      </div>
      <div className="text-xs text-slate-300 leading-relaxed">{weekly.weeklySummary}</div>
      <div className="text-xs text-slate-400 leading-relaxed italic">{weekly.weeklyAdvice}</div>
      {/* 7天柱状图 */}
      <div className="flex items-end gap-1.5 pt-2">
        {weekly.dailyBreakdown.map((d, i) => {
          const score = RATING_STARS[d.overall] || 3;
          const heightPct = (score / 5) * 100;
          const color = RATING_COLORS[d.overall];
          const dayLabel = `周${["日", "一", "二", "三", "四", "五", "六"][d.date.getDay()]}`;
          const isBest = i === weekly.bestDay;
          const isWorst = i === weekly.worstDay;
          return (
            <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
              <span className="text-[11px] text-slate-500">{d.overall === "大吉" ? "★" : d.overall === "大凶" ? "▼" : ""}</span>
              <div
                className="w-full rounded-t transition-all"
                style={{
                  height: `${heightPct}px`,
                  backgroundColor: color,
                  opacity: isBest ? 1 : isWorst ? 0.6 : 0.75,
                  minHeight: "8px",
                  border: isBest ? `1px solid ${color}` : isWorst ? `1px dashed ${color}` : "none",
                }}
                title={`${dayLabel}: ${d.overall}`}
              />
              <span className={`text-[11px] font-mono ${i === weekly.bestDay ? "text-amber-400 font-bold" : i === weekly.worstDay ? "text-red-400" : "text-slate-500"}`}>
                {dayLabel}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 主面板
// ============================================================================

interface DailyFortunePanelProps {
  report: FullXMSYReport | null;
  birthYear?: number;
}

export default function DailyFortunePanel({ report, birthYear }: DailyFortunePanelProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [viewWeekly, setViewWeekly] = useState(false);

  const ziweiChart = report?.ziweiChart ?? null;

  const dailyFortune = useMemo(() => {
    if (!ziweiChart) return null;
    return calculateDailyFortune(ziweiChart, selectedDate, birthYear);
  }, [ziweiChart, selectedDate, birthYear]);

  const weeklyFortune = useMemo(() => {
    if (!ziweiChart) return null;
    const monday = getMonday(selectedDate);
    return calculateWeeklyFortune(ziweiChart, monday, birthYear);
  }, [ziweiChart, selectedDate, birthYear]);

  const goPrevDay = useCallback(() => {
    setSelectedDate(d => {
      const nd = new Date(d);
      nd.setDate(nd.getDate() - 1);
      return nd;
    });
  }, []);

  const goNextDay = useCallback(() => {
    setSelectedDate(d => {
      const nd = new Date(d);
      nd.setDate(nd.getDate() + 1);
      return nd;
    });
  }, []);

  const goToday = useCallback(() => {
    setSelectedDate(new Date());
  }, []);

  if (!report || !ziweiChart) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
        <Calendar className="w-8 h-8 opacity-30" />
        <p className="text-xs">请先完成命盘排算，即可查看每日运势</p>
      </div>
    );
  }

  if (!dailyFortune) return null;

  const weekday = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"][selectedDate.getDay()];
  const dateStr = `${selectedDate.getFullYear()}年${selectedDate.getMonth() + 1}月${selectedDate.getDate()}日 ${weekday}`;
  const isToday = new Date().toDateString() === selectedDate.toDateString();

  return (
    <div className="flex flex-col gap-4">
      {/* 顶部日期栏 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-amber-400" />
          <span className="text-sm font-bold text-slate-100 font-sans">{dateStr}</span>
          {isToday && (
            <span className="text-[11px] text-amber-400 bg-amber-950/40 border border-amber-600/40 px-1.5 py-0.5 rounded font-bold">
              今日
            </span>
          )}
        </div>
        <button
          onClick={() => setViewWeekly(v => !v)}
          className="text-[10px] text-indigo-300 hover:text-indigo-200 underline cursor-pointer"
        >
          {viewWeekly ? "查看今日" : "查看本周运势"}
        </button>
      </div>

      {viewWeekly && weeklyFortune ? (
        <WeeklyView weekly={weeklyFortune} />
      ) : (
        <>
          {/* 综合运势 */}
          <div className="glass-card glow-border rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold text-slate-200">综合运势</span>
              </div>
              <RatingBadge rating={dailyFortune.overall} label="综合" />
            </div>
            <StarRating rating={dailyFortune.overall} />
            <div className="text-xs text-slate-300 leading-relaxed">{dailyFortune.summary}</div>
          </div>

          {/* 四维度卡片 */}
          <div className="grid grid-cols-2 gap-2">
            {DIMENSION_CONFIG.map(({ id, label, emoji }) => (
              <DimensionCard key={id} fortune={dailyFortune} dimKey={id} label={label} emoji={emoji} />
            ))}
          </div>

          {/* 幸运属性 */}
          <div className="glass-card rounded-xl p-3 border border-slate-700/40 flex flex-col gap-2">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">🔮 今日幸运属性</span>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-sm">🎨</span>
                <span className="text-[11px] text-slate-300">幸运色：<span className="text-amber-300 font-semibold">{dailyFortune.luckyColor}</span></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm">📍</span>
                <span className="text-[11px] text-slate-300">吉方：<span className="text-green-300 font-semibold">{dailyFortune.luckyDirection}</span></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm">🔢</span>
                <span className="text-[11px] text-slate-300">幸运数：<span className="text-sky-300 font-semibold">{dailyFortune.luckyNumber}</span></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm">⚠️</span>
                <span className="text-[11px] text-slate-300">凶方：<span className="text-red-300 font-semibold">{dailyFortune.avoidDirection}</span></span>
              </div>
            </div>
          </div>

          {/* 建议 */}
          <div className="bg-slate-900/50 border border-slate-700/30 rounded-xl p-3">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">💡 今日建议</span>
            <p className="text-xs text-slate-300 leading-relaxed mt-1.5">{dailyFortune.advice}</p>
          </div>

          {/* B1096 诚实化：模拟性质明示（红线 5） */}
          {dailyFortune.disclaimer ? (
            <p className="text-[11px] text-amber-500/80 leading-relaxed px-1">
              ⚠ {dailyFortune.disclaimer}
            </p>
          ) : null}

          {/* 流日依据 */}
          <div className="bg-slate-950/40 border border-slate-800/30 rounded-lg p-3 flex flex-col gap-1">
            <span className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">📐 推算依据</span>
            <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[10px] text-slate-500">
              <span>日干支：{dailyFortune.dailyBranch}</span>
              <span>流日命宫：{dailyFortune.liuriMingGong}</span>
              <span>太岁关系：{dailyFortune.taiSuiRelation}</span>
              <span className="col-span-2 truncate">流日四化：{dailyFortune.liuriFlyingStar}</span>
            </div>
          </div>
        </>
      )}

      {/* 日期导航 */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          onClick={goPrevDay}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700/50 bg-slate-900/50 text-slate-300 hover:bg-slate-800/50 transition-colors text-xs cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          前一天
        </button>
        <button
          onClick={goToday}
          className="px-3 py-1.5 rounded-lg border border-amber-600/30 bg-amber-950/20 text-amber-300 hover:bg-amber-950/30 transition-colors text-[10px] cursor-pointer"
        >
          回到今天
        </button>
        <button
          onClick={goNextDay}
          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700/50 bg-slate-900/50 text-slate-300 hover:bg-slate-800/50 transition-colors text-xs cursor-pointer"
        >
          后一天
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
