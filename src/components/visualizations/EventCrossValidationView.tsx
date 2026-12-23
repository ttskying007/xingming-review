/**
 * EventCrossValidationView — 多体系事件同窗印证组件
 *
 * 接收多系事件数组，按 (eventType, year, month) 聚类，展示：
 * - 各系统各自概率条
 * - 多系印证徽标（≥2 系统同窗命中 → 强化标识）
 * 诚实化：单系统命中时标注"单一体系推演，待交叉验证"。
 */
import React, { useMemo, useState } from "react";
import { EVENT_TYPE_LABELS, eventRiskLevel, eventStrength, describeWindowMonth } from "../../engine/cross_system/event_fusion.ts";
import type { EventWindow, FusedEventWindow, EventType } from "../../engine/types.ts";

interface SysEventEntry {
  system: string;
  events: EventWindow[];
}

interface CrossValidationViewProps {
  /** 多系事件输入 */
  sysEvents: SysEventEntry[];
  /** 标题（可选） */
  /** B5101：`title` 已移除 —— 调用方所在 Card 自带标题（「辅助印证 · 三大神数与大定综合」），传进来从未渲染 */
  /** 最大显示条目 */
  maxItems?: number;
  /** 最低概率过滤 */
  minProb?: number;
}

/** 系统中文名映射 */
const SYS_LABELS: Record<string, string> = {
  bazi: "八字", ziwei: "紫微斗数", qizheng: "七政四余",
  tieban: "铁板神数", shaozi: "邵子神数", huangji: "皇极经世",
  dading: "大定神数",
};

/** 系统颜色（Tailwind 类） */
const SYS_COLORS: Record<string, string> = {
  bazi: "bg-amber-500/80", ziwei: "bg-purple-500/80", qizheng: "bg-blue-500/80",
  tieban: "bg-emerald-500/80", shaozi: "bg-cyan-500/80", huangji: "bg-rose-500/80",
  dading: "bg-orange-500/80",
};

interface Cluster {
  key: string;
  eventType: EventType;
  year: number;
  month: number | undefined;
  entries: { system: string; ew: EventWindow }[];
  maxProb: number;
  avgProb: number;
}

function clusterByEvent(entries: { system: string; ew: EventWindow }[]): Cluster[] {
  const map = new Map<string, { system: string; ew: EventWindow }[]>();
  for (const e of entries) {
    const key = `${e.ew.eventType}_${e.ew.year}_${e.ew.month ?? "0"}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(e);
  }
  const out: Cluster[] = [];
  for (const [key, list] of map) {
    const avg = list.reduce((s, x) => s + x.ew.probability, 0) / list.length;
    const max = Math.max(...list.map(x => x.ew.probability));
    out.push({
      key, eventType: list[0].ew.eventType, year: list[0].ew.year,
      month: list[0].ew.month, entries: list, maxProb: max, avgProb: avg,
    });
  }
  out.sort((a, b) => b.maxProb - a.maxProb);
  return out;
}

export default function EventCrossValidationView({
  sysEvents, maxItems = 24, minProb = 0.4, // 引动线门槛：默认 0.4 ⟺ 强度 |p−0.5|≥0.1（B534 方向轴对称口径；经验建模，非古籍原文）
}: CrossValidationViewProps) {
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const allEntries = useMemo(() => {
    const strengthLine = 0.5 - minProb; // B534：方向轴对称引动线（0.4→0.1）；凶向窗（p<0.5）不再被单侧过滤
    const out: { system: string; ew: EventWindow }[] = [];
    for (const se of sysEvents) {
      for (const ew of se.events) {
        if (eventStrength(ew.probability) < strengthLine) continue;
        if (typeFilter !== 'all' && ew.eventType !== typeFilter) continue;
        out.push({ system: se.system, ew });
      }
    }
    return out;
  }, [sysEvents, minProb, typeFilter]);

  const clusters = useMemo(() => clusterByEvent(allEntries), [allEntries]);

  // 按多系命中数分组；多系印证需各系强度 ≥0.05（⟦p≥0.55 或 p≤0.45⟧，B534 对称口径；
  // 同簇年份/月份已在 clusterByEvent 用 exact key 保证）
  const multi = clusters.filter(c => new Set(c.entries.map(en => en.ew.sourceSystems[0])).size >= 2 && c.entries.every(e => eventStrength(e.ew.probability) >= 0.05));
  const single = clusters.filter(c => c.entries.length === 1 || c.entries.some(e => eventStrength(e.ew.probability) < 0.05));

  const display = multi.slice(0, maxItems);

  const riskBadge = (p: number) => {
    const level = eventRiskLevel(p);
    const colors = { high: "border-red-700/60 text-red-400", medium: "border-amber-700/60 text-amber-400", low: "border-slate-600 text-slate-500" };
    return <span className={`text-[11px] border px-1 rounded ${colors[level]}`}>{level === "high" ? "高" : level === "medium" ? "中" : "低"}</span>;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-yellow-400">✦ 多系同窗印证</span>
        <span className="text-[11px] text-slate-500">（{multi.length} 组多系命中 · {single.length} 组单体系）</span>
        <select
          className="ml-auto text-[10px] bg-white/[0.04] border border-white/[0.08] rounded px-1.5 py-0.5 text-slate-300"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">全部类型</option>
          {Array.from(new Set(allEntries.map(x => x.ew.eventType))).sort().map(et => (
            <option key={et} value={et}>{EVENT_TYPE_LABELS[et] ?? et}</option>
          ))}
        </select>
      </div>
      {display.length === 0 ? (
        <p className="text-[10px] text-slate-600 italic">暂无比对数据</p>
      ) : (
        <div className="flex flex-col gap-2">
          {display.map((c) => {
            const sysSet = new Set(c.entries.map(e => e.system));
            const label = EVENT_TYPE_LABELS[c.eventType] ?? c.eventType;
            return (
              <div key={c.key} className="bg-white/[0.02] border border-white/[0.06] rounded p-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-200">{label}</span>
                    {/* B308：月标签按体系消歧——八字月序为节气月（寅=2月）、紫微为农历月、
                        七政为公历月，同月序数字在不同体系指向不同真实时段，统一「X 月」会误导 */}
                    <span className="text-[10px] text-slate-500">
                      {c.year} 年{(() => {
                        const labels = [...new Set(c.entries.map(en => describeWindowMonth(en.ew)).filter((l): l is string => !!l))];
                        return labels.length ? ` ${labels.join(" / ")}` : "";
                      })()}
                    </span>
                    {riskBadge(c.avgProb)}
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from(sysSet).sort().map(s => (
                      <span key={s} className={`text-[11px] px-1.5 py-0.5 rounded text-white/90 ${SYS_COLORS[s] ?? "bg-slate-600"}`}>
                        {SYS_LABELS[s] ?? s}
                      </span>
                    ))}
                  </div>
                </div>
                {/* 各系统概率条 */}
                <div className="flex flex-col gap-1">
                  {c.entries.map((e, i) => (
                    <div key={i} className="flex items-center gap-2 text-[10px]">
                      <span className="w-14 text-slate-500 shrink-0">{SYS_LABELS[e.system] ?? e.system}</span>
                      <div className="flex-1 bg-white/[0.04] h-2 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${SYS_COLORS[e.system] ?? "bg-slate-500"}`} style={{ width: `${Math.max(2, e.ew.probability * 100)}%` }} />
                      </div>
                      <span className="w-8 text-right text-slate-400 font-mono">{(e.ew.probability * 100).toFixed(0)}%</span>
                    </div>
                  ))}
                </div>
                {/* 印证说明 */}
                <div className="flex items-center gap-1 text-[11px] text-slate-600">
                  {sysSet.size >= 2 ? (
                    (() => {
                      // 三主系互证（八字/紫微/七政）：优先级高于含神数 derived 窗的多系印证（2026-08-28）
                      const PRIMARY = new Set(['bazi', 'ziwei', 'qizheng']);
                      const primaryCount = [...sysSet].filter((s: string) => PRIMARY.has(s)).length;
                      return primaryCount >= 2
                        ? <span className="text-amber-300">⭐ 主系互证（{sysSet.size} 体系同窗指向，含 {primaryCount} 主系独立推演）</span>
                        : <span className="text-emerald-400">🔄 多系印证（{sysSet.size} 体系同窗指向）</span>;
                    })()
                  ) : (
                    <span className="text-slate-500">💡 单一体系推演，待交叉验证</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {single.length > 0 && (
        <details className="text-[10px] text-slate-500">
          <summary className="cursor-pointer">还有 {single.length} 组单体系事件（点击展开）</summary>
          <div className="flex flex-wrap gap-1 mt-1">
            {single.slice(0, 12).map(c => (
              <span key={c.key} className="px-1.5 py-0.5 bg-white/[0.03] rounded border border-white/[0.06]">
                {EVENT_TYPE_LABELS[c.eventType] ?? c.eventType} ({c.year})
              </span>
            ))}
            {single.length > 12 && <span className="text-slate-600">…等 {single.length} 组</span>}
          </div>
        </details>
      )}
    </div>
  );
}