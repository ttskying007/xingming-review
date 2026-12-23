/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 总览面板：五大系统评分雷达图 + 综合批断摘要 + 关键指标卡片 + 交叉验证状态灯
 */

import React, { useEffect, useMemo, useState } from "react";
import { Star, Sparkles, Flame, Calculator, Compass, ShieldCheck, Megaphone } from "lucide-react";
import { useUiText } from "../../hooks/useUiTexts.ts";
import type { FullXMSYReport } from "../../engine/types.ts";
import { RichTextRenderer } from "../ui/RichTextEditor.tsx";
import { collectReportEventWindows } from "../../engine/cross_system/report_event_aggregator.ts";
import { useLifecycleEventWindows } from "../../hooks/useLifecycleEventWindows.ts";
import logger from "../../utils/logger.ts";
import EventCrossValidationView from "../visualizations/EventCrossValidationView.tsx";
// B4013：**不要**放在 `report/` 目录 —— 该目录归 `report-components` chunk，
// 而 vite.config 明确记录「report-components → engine-verification → engine-shaozi/huangji → engine-bazi」，
// 首屏静态引它会整条引擎链进 modulepreload（实测 0.68MB → 8.44MB）。
import ModuleSkipsNotice from "../ui/ModuleSkipsNotice.tsx";
import EventTimeline from "../visualizations/EventTimeline.tsx";
import { fuseEvents, EVENT_TYPE_LABELS } from "../../engine/cross_system/event_fusion.ts";
import { SYSTEM_LABELS } from '../../engine/cross_system/event_fusion';   // B5355
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "../ui/card.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible.tsx";
import { Badge } from "../ui/badge.tsx";

interface OverviewPanelProps {
  report: FullXMSYReport;
  isDeep: boolean;
}

// ============================================================================
// 雷达图 SVG 组件
// ============================================================================

interface RadarDataPoint {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}

function RadarChart({ data }: { data: RadarDataPoint[] }) {
  const SIZE = 260;
  const CENTER = SIZE / 2;
  const RADIUS = 90;
  const N = data.length;

  const angleStep = (Math.PI * 2) / N;
  const startAngle = -Math.PI / 2;

  const getPoint = (index: number, radius: number) => {
    const angle = startAngle + index * angleStep;
    return {
      x: CENTER + Math.cos(angle) * radius,
      y: CENTER + Math.sin(angle) * radius,
    };
  };

  const polygonPoints = data
    .map((d, i) => {
      const r = (Math.max(0, Math.min(100, d.value)) / 100) * RADIUS;
      const p = getPoint(i, r);
      return `${p.x},${p.y}`;
    })
    .join(" ");

  const gridLevels = [0.2, 0.4, 0.6, 0.8, 1.0];

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width={SIZE} height={SIZE} className="select-none">
      {/* 背景网格多边形 */}
      {gridLevels.map((level) => (
        <polygon
          key={level}
          points={data
            .map((_, i) => {
              const p = getPoint(i, RADIUS * level);
              return `${p.x},${p.y}`;
            })
            .join(" ")}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={1}
        />
      ))}

      {/* 轴线 */}
      {data.map((_, i) => {
        const p = getPoint(i, RADIUS);
        return (
          <line
            key={i}
            x1={CENTER}
            y1={CENTER}
            x2={p.x}
            y2={p.y}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={1}
          />
        );
      })}

      {/* 数据多边形 */}
      <polygon
        points={polygonPoints}
        fill="rgba(74,158,255,0.12)"
        stroke="#4a9eff"
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* 数据点 */}
      {data.map((d, i) => {
        const r = (Math.max(0, Math.min(100, d.value)) / 100) * RADIUS;
        const p = getPoint(i, r);
        return (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={4} fill={d.color} stroke="#0a0a1a" strokeWidth={1.5} />
          </g>
        );
      })}

      {/* 标签 */}
      {data.map((d, i) => {
        const labelP = getPoint(i, RADIUS + 22);
        const valueP = getPoint(i, RADIUS + 38);
        return (
          <g key={`label-${i}`}>
            <text
              x={labelP.x}
              y={labelP.y}
              textAnchor="middle"
              fill="#a0a0b0"
              fontSize={11}
              fontFamily="sans-serif"
            >
              {d.label}
            </text>
            <text
              x={valueP.x}
              y={valueP.y}
              textAnchor="middle"
              fill={d.color}
              fontSize={13}
              fontFamily="monospace"
              fontWeight="bold"
            >
              {Math.round(d.value)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ============================================================================
// 关键指标卡片
// ============================================================================

function MetricCard({
  label,
  value,
  sub,
  icon,
  color = "#4a9eff",
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  color?: string;
}) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-sans">
          <span style={{ color }}>{icon}</span>
          {label}
        </div>
        <div className="text-base font-mono font-bold" style={{ color }}>
          {value}
        </div>
        {sub && <div className="text-[10px] text-muted-foreground font-sans">{sub}</div>}
      </CardContent>
    </Card>
  );
}

// ============================================================================
// 交叉验证状态灯组
// ============================================================================

function ValidationLights({ report }: { report: FullXMSYReport }) {
  const systems = [
    {
      name: "七政四余",
      has: !!report.astrometricData,
      conflicts: report.conflictAuditLogs?.filter((c) => c.resolutionType === "OPPOSE").length ?? 0,
    },
    {
      name: "紫微",
      has: !!report.ziweiChart,
      conflicts: 0,
    },
    {
      name: "八字",
      has: !!report.astrometricData?.bazi,
      conflicts: 0,
    },
    {
      name: "神数",
      has: !!(report.tiebanResult || report.shaoziResult),
      conflicts: 0,
    },
    {
      name: "皇极",
      has: !!report.huangjiResult,
      conflicts: 0,
    },
  ];

  return (
    <div className="flex items-center gap-2">
      {systems.map((s) => {
        let color = "#555570";
        let label = "无数据";
        if (s.has) {
          if (s.conflicts > 2) {
            color = "#ff6b6b";
            label = "严重冲突";
          } else if (s.conflicts > 0) {
            color = "#ffd700";
            label = "存在矛盾";
          } else {
            color = "#51cf66";
            label = "一致";
          }
        }
        return (
          <div key={s.name} className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}80` }}
              />
              <span className="text-[11px] text-slate-300 font-sans">{s.name}</span>
            </div>
            <span className="text-[11px] text-slate-500">{label}</span>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// 主组件
// ============================================================================

/** 主轴聚合状态（冷启动缓解：先渲骨架，useEffect 异步计算后填充） */
type AxisEntry = ReturnType<typeof collectReportEventWindows>[number];
type EventWindowList = AxisEntry["events"];
type MainAxisShape = {
  bazi: EventWindowList; ziwei: EventWindowList; qizheng: EventWindowList;
  fused: ReturnType<typeof fuseEvents>; primaryHits: ReturnType<typeof fuseEvents>;
  aux: EventWindowList; hasMain: boolean;
};
const EMPTY_MAIN_AXIS: MainAxisShape = { bazi: [], ziwei: [], qizheng: [], fused: [], primaryHits: [], aux: [], hasMain: false };
type AxisState = { entries: ReturnType<typeof collectReportEventWindows>; mainAxis: MainAxisShape; computing: boolean };

/** 主批算轴分段 + 互证结论（纯函数，供 effect 调用；原 useMemo 逻辑原样迁出） */
function buildMainAxis(entries: ReturnType<typeof collectReportEventWindows>): MainAxisShape {
  const bySystem = new Map(entries.map((e) => [e.system, e.events]));
  const bazi = bySystem.get("bazi") ?? [];
  const ziwei = bySystem.get("ziwei") ?? [];
  const qizheng = bySystem.get("qizheng") ?? [];
  // 互证结论：仅三主系窗口参与，三主系互证（primary）置顶统计
  const fused = fuseEvents([...bazi, ...ziwei, ...qizheng]);
  const primaryHits = fused.filter((f) => f.crossValidation === "primary");
  const aux = [...(bySystem.get("tieban") ?? []), ...(bySystem.get("shaozi") ?? []), ...(bySystem.get("huangji") ?? []), ...(bySystem.get("dading") ?? [])];
  return { bazi, ziwei, qizheng, fused, primaryHits, aux, hasMain: bazi.length + ziwei.length + qizheng.length > 0 };
}

export default function OverviewPanel({ report, isDeep }: OverviewPanelProps) {
  // D3 首页公告条：挂载时拉取 /api/content/announcement（后台文案管理写入），空值不渲染（零侵入）
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    let alive = true;
    fetch("/api/content/announcement")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (alive && b && typeof b.html === "string" && b.html.trim()) setAnnouncement(b.html);
      })
      .catch(() => { /* 静默降级：公告拉取失败不阻塞面板 */ });
    return () => { alive = false; };
  }, []);

  const radarData = useMemo<RadarDataPoint[]>(() => {
    return [
      {
        label: "七政四余",
        value: report.rawScoreSummary?.finalScore ?? 50,
        icon: <Star className="w-3 h-3" />,
        color: "#ffd700",
      },
      {
        label: "紫微",
        value: report.ziweiChart?.score ?? 50,
        icon: <Sparkles className="w-3 h-3" />,
        color: "#4a9eff",
      },
      {
        label: "八字",
        value: report.baziScoring?.score ?? 50,
        icon: <Flame className="w-3 h-3" />,
        color: "#ff6b6b",
      },
      {
        label: "神数",
        value: Math.max(
          report.tiebanResult?.score ?? 0,
          report.shaoziResult?.score ?? 0,
        ) || 50,
        icon: <Calculator className="w-3 h-3" />,
        color: "#51cf66",
      },
      {
        label: "皇极",
        value: report.huangjiResult?.score ?? 50,
        icon: <Compass className="w-3 h-3" />,
        color: "#9b59b6",
      },
    ];
  }, [report]);

  const synthScore = report.synthesisScore ?? report.rawScoreSummary?.finalScore ?? 0;
  const synthJudgement = report.synthesisJudgement;
  const cannotConclude = report.cannotConclude;

  // 关键指标
  const gejuName = report.baziScoring?.geJuName || "—";
  const xiElements = report.baziScoring?.xiElements?.join("/") || "—";
  const mingGongStar =
    report.ziweiChart?.palaces?.[report.ziweiChart.mingGong]?.mainStars?.[0] ||
    report.astrometricData?.mingGongRuler ||
    "—";
  const annualGua = report.huangjiResult?.annualGua || "—";
  const factSum = report.shaoziResult?.factSum ?? report.tiebanResult?.taixuanTotal ?? "—";

  // 多系事件同窗印证输入（三系主批算轴）：聚合含七政 41 年星历重算（冷缓存首算 ~2.5s），
  // 同步 useMemo 会阻塞首屏 —— 走共享 useLifecycleEventWindows hook（模块级 WeakMap 缓存：
  // 四面板 + 主轴同一次计算，切面板/Tab 不重算；计算期间显示「主轴推演中…」小字）
  const lifecycle = useLifecycleEventWindows(report);

  const [axisState, setAxisState] = useState<AxisState>(() => ({ entries: [], mainAxis: EMPTY_MAIN_AXIS, computing: true }));

  useEffect(() => {
    if (lifecycle.computing) {
      setAxisState((s) => (s.computing ? s : { entries: [], mainAxis: EMPTY_MAIN_AXIS, computing: true }));
      return;
    }
    try {
      // 复用共享 hook 缓存的全周期聚合结果（bySystem Map），不重跑聚合器
      const entries = [...lifecycle.bySystem].map(([system, events]) => ({ system, events }));
      const mainAxis = buildMainAxis(entries);
      setAxisState({ entries, mainAxis, computing: false });
    } catch (e) {
      logger.warn("OverviewPanel", "主轴聚合失败，主轴卡隐藏（辅助视图不受影响）:", e);
      setAxisState({ entries: [], mainAxis: EMPTY_MAIN_AXIS, computing: false });
    }
  }, [report, lifecycle.computing]);

  const { entries: crossValidationEntries, mainAxis, computing: axisComputing } = axisState;

  return (
    <div className="flex flex-col gap-4">
      {/* 面板标题（需求 7：后台 ui_texts 可覆盖） */}
      <div className="flex items-center gap-2">
        <div className="w-1 h-5 rounded-full bg-amber-500" />
        <h2 className="text-sm font-bold text-slate-200 font-sans tracking-wide">{useUiText("overview.title")}</h2>
        <span className="text-[10px] text-slate-500">{useUiText("overview.subtitle")}</span>
      </div>
      {/* D3 公告条：后台文案管理写入，空值不渲染 */}
      {announcement && (
        <Card className="bg-amber-500/[0.06] ring-amber-500/30">
          <CardContent className="flex items-start gap-2">
            <Megaphone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <RichTextRenderer html={announcement} className="flex-1 text-xs text-amber-100/90 rte-render" />
          </CardContent>
        </Card>
      )}
      {/* 第一行：雷达图 + 摘要 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 雷达图 */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground font-sans">五大系统评分</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-2">
            <RadarChart data={radarData} />
            <div className="text-center">
              <div className="text-2xl font-mono font-bold text-amber-400">{Math.round(synthScore)}</div>
              <div className="text-[10px] text-muted-foreground">综合分</div>
            </div>
          </CardContent>
        </Card>

        {/* 综合批断摘要 */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground font-sans">综合批断摘要</CardTitle>
            {synthJudgement && (
              <CardAction>
                <Badge
                  className={
                    synthJudgement.canConclude
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/40"
                      : "bg-red-500/10 text-red-400 border-red-500/40"
                  }
                >
                  {synthJudgement.verdictGrade}级 · {synthJudgement.canConclude ? "可断" : "不可断"}
                </Badge>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-3">

          {cannotConclude && !cannotConclude.canConclude && (
            <Card size="sm" className="bg-amber-500/[0.05] ring-amber-500/25 text-[11px] text-amber-400">
              <CardContent className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  疑局判定：{cannotConclude.reason}
                  {cannotConclude.scorePenalty && (
                    <span className="ml-2 opacity-70">罚分 -{cannotConclude.scorePenalty}%</span>
                  )}
                </span>
              </CardContent>
            </Card>
          )}

          {/* B3999：未参与推演的模块必须可见（含原因）—— 组件化以便渲染级测试 */}
          <ModuleSkipsNotice skips={report.moduleSkips} />

          {synthJudgement ? (
            <div className="flex flex-col gap-2">
              <p className="text-[12px] text-slate-300 leading-relaxed">
                {synthJudgement.evidenceSummary || synthJudgement.question}
              </p>
              {synthJudgement.bodyLifeStrength && (
                <p className="text-[12px] text-slate-400 leading-relaxed">
                  <span className="text-amber-400 font-semibold">体用强弱：</span>
                  {synthJudgement.bodyLifeStrength}
                </p>
              )}
              {synthJudgement.limitInteraction && (
                <p className="text-[12px] text-slate-400 leading-relaxed">
                  <span className="text-sky-400 font-semibold">限运交互：</span>
                  {synthJudgement.limitInteraction}
                </p>
              )}
              {synthJudgement.conflictResolution && (
                <div className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-800 pt-2">
                  <span className="text-amber-400 font-semibold">冲突制化：</span>
                  {synthJudgement.conflictResolution}
                </div>
              )}
              {synthJudgement.suggestedAction && (
                <div className="text-[11px] text-slate-500 leading-relaxed">
                  <span className="text-emerald-400 font-semibold">建议：</span>
                  {synthJudgement.suggestedAction}
                </div>
              )}
            </div>
          ) : (
            <p className="text-[12px] text-slate-500 italic">综合判定数据暂不可用</p>
          )}

          {isDeep && synthJudgement?.evidenceChain && (
            <div className="border-t border-slate-800 pt-2">
              <div className="text-[10px] text-slate-500 mb-1.5">证据链：</div>
              <div className="flex flex-col gap-1">
                {synthJudgement.evidenceChain.slice(0, 6).map((ev, i) => (
                  <div key={i} className="text-[10px] text-slate-400 font-mono flex items-start gap-1.5">
                    <span className="text-amber-400 shrink-0">{i + 1}.</span>
                    <span>{ev}</span>
                  </div>
                ))}
                {/* B4824：证据链只列前 6 条 —— 必须明说还有更多 */}
                {synthJudgement.evidenceChain.length > 6 && (
                  <div className="text-[11px] text-slate-500 italic" data-testid="overview_evidence_more">
                    共 {synthJudgement.evidenceChain.length} 条，列前 6 条
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
        </Card>
      </div>

      {/* 主批算轴：八字/紫微/七政三系独立批算 + 互证结论置顶（三系主批算轴重组，2026-08-28） */}
      {axisComputing && (
        <div className="text-[10px] text-slate-500 px-1 py-1.5 animate-pulse">主轴推演中…（三系流年窗口重算，数秒内呈现）</div>
      )}
      {mainAxis.hasMain && (
        <Card className="bg-white/[0.015] ring-white/[0.05]">
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground font-sans">主批算轴（八字 · 紫微 · 七政）</CardTitle>
            <CardAction>
              {mainAxis.primaryHits.length > 0
                ? <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300 border border-amber-700/50">三系互证 {mainAxis.primaryHits.length} 条</span>
                : <span className="text-[11px] text-slate-600">三系独立批算，互为验证</span>}
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {/* 互证结论置顶：三主系互证命中（同年同域两系以上独立推演同向） */}
            {mainAxis.primaryHits.length > 0 && (
              <div className="text-[10px] text-amber-300/90 leading-relaxed bg-amber-950/20 border border-amber-900/40 rounded px-2 py-1.5">
                主系互证结论：{mainAxis.primaryHits.slice(0, 3).map((f) => `${f.eventWindow.year} 年${EVENT_TYPE_LABELS[f.eventWindow.eventType]}域获 ${f.eventWindow.sourceSystems.map((s) => SYSTEM_LABELS[s] ?? s).join('+')} 独立同向确认`).join("；")}{mainAxis.primaryHits.length > 3 ? ` 等 ${mainAxis.primaryHits.length} 条` : ""}
                {/* 展开明细：全部互证命中逐条列（年份/域/参与系/融合概率/方向/各系依据），渲染层无截断 */}
                <Collapsible>
                  <CollapsibleTrigger className="mt-1 flex items-center gap-1 text-[11px] text-amber-400/80 hover:text-amber-300 underline underline-offset-2">
                    展开明细（{mainAxis.primaryHits.length} 条）
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-1.5 flex flex-col gap-1">
                      {mainAxis.primaryHits.map((f, i) => (
                        <div key={`${f.eventWindow.year}-${f.eventWindow.eventType}-${i}`} className="rounded border border-amber-900/30 bg-black/20 px-2 py-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-amber-300 font-medium">{f.eventWindow.year} 年</span>
                            <span>{EVENT_TYPE_LABELS[f.eventWindow.eventType]}域</span>
                            <span className="text-slate-400">{f.eventWindow.sourceSystems.map((s) => SYSTEM_LABELS[s] ?? s).join(' + ')}</span>
                            <span className="text-slate-500">融合概率 {(f.fusedProbability * 100).toFixed(0)}%</span>
                            {f.eventWindow.tier === "key" && <span className="text-amber-300">关键</span>}
                          </div>
                          {f.eventWindow.condition && <div className="mt-0.5 text-slate-400">{f.eventWindow.condition}</div>}
                          {f.validationNote && <div className="mt-0.5 text-slate-500">{f.validationNote}</div>}
                        </div>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <EventTimeline events={mainAxis.bazi} title="☯ 八字流年精批（力量模型：格局→大运→流年）" maxItems={12} fused={false} />
              <EventTimeline events={mainAxis.ziwei} title="✦ 紫微流年（亮度·四化飞星分层）" maxItems={12} />
              <EventTimeline events={mainAxis.qizheng} title="🪐 七政流年（庙旺尊严·行运角距）" maxItems={12} />
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              口径：三系为独立体系、互为验证，不共享判级公式；各窗「为什么」展开见各系归因。
            </p>
          </CardContent>
        </Card>
      )}

      {/* 辅助印证：神数/大定综合（折叠，默认收起；辅助定位） */}
      {mainAxis.aux.length > 0 && (
        <Collapsible>
          <Card className="bg-white/[0.015] ring-white/[0.05]">
            <CardHeader>
              <CollapsibleTrigger className="group flex w-full items-center justify-between text-left">
                <CardTitle className="text-xs text-muted-foreground font-sans group-hover:text-slate-300">辅助印证 · 三大神数与大定综合</CardTitle>
                <CardAction>
                  <span className="text-[11px] text-slate-600 group-hover:text-slate-400">展开/收起 ▾（辅助定位：非主批算轴；本区仅展示神数/大定体系间互证，主系互证见上方主批算轴）</span>
                </CardAction>
              </CollapsibleTrigger>
            </CardHeader>
            <CollapsibleContent>
              <CardContent>
                <EventCrossValidationView sysEvents={[...crossValidationEntries.filter((e) => e.system !== "bazi" && e.system !== "ziwei" && e.system !== "qizheng")]} maxItems={16} />
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* 第二行：关键指标卡片组 */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <MetricCard
          label="命格"
          value={gejuName}
          sub={report.baziScoring ? `格局分 ${report.baziScoring.geJuScore}` : undefined}
          icon={<Flame className="w-3 h-3" />}
          color="#ff6b6b"
        />
        <MetricCard
          label="用神"
          value={xiElements}
          sub={report.baziScoring ? `旺衰 ${report.baziScoring.wangshuaiLevel}` : undefined}
          icon={<Star className="w-3 h-3" />}
          color="#51cf66"
        />
        <MetricCard
          label="命宫主星"
          value={mingGongStar}
          sub={report.ziweiChart ? `${report.ziweiChart.nayin} · ${report.ziweiChart.wuxingJu}局` : undefined}
          icon={<Sparkles className="w-3 h-3" />}
          color="#4a9eff"
        />
        <MetricCard
          label="值年卦"
          value={annualGua}
          sub={report.huangjiResult ? `卦气 ${report.huangjiResult.guaEnergy}` : undefined}
          icon={<Compass className="w-3 h-3" />}
          color="#9b59b6"
        />
        <MetricCard
          label="钥匙数"
          value={String(factSum)}
          sub={report.shaoziResult ? `刻分 ${report.shaoziResult.minuteBase}` : undefined}
          icon={<Calculator className="w-3 h-3" />}
          color="#ffd700"
        />
      </div>

      {/* 第三行：交叉验证状态灯组 + 深度展开 */}
      <Card>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground font-sans">交叉验证状态</span>
          <ValidationLights report={report} />
        </div>

        {/* 深度模式：各系统核心数据 */}
        {isDeep && (
          <div className="border-t border-slate-800 pt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* 星命核心 */}
            <div className="text-[11px] text-slate-400 flex flex-col gap-1">
              <span className="text-amber-400 font-semibold text-[10px]">七政四余</span>
              <span>命度主：{report.astrometricData?.mingDuRuler || "—"}</span>
              <span>命宫主：{report.astrometricData?.mingGongRuler || "—"}</span>
              <span>身宫：{report.astrometricData?.shenGongName || "—"}</span>
              <span>基础分：{report.rawScoreSummary?.baseScore ?? "—"}</span>
            </div>
            {/* 紫微核心 */}
            <div className="text-[11px] text-slate-400 flex flex-col gap-1">
              <span className="text-sky-400 font-semibold text-[10px]">紫微斗数</span>
              <span>命宫干支：{report.ziweiChart?.mingGanzhi || "—"}</span>
              <span>四化：{report.ziweiChart ? `禄${report.ziweiChart.sihua.lu} 权${report.ziweiChart.sihua.quan} 科${report.ziweiChart.sihua.ke} 忌${report.ziweiChart.sihua.ji}` : "—"}</span>
              <span>大限数：{report.ziweiChart?.daxian?.length ?? 0}</span>
              <span>总分：{report.ziweiChart?.score ?? "—"}</span>
            </div>
            {/* 八字核心 */}
            <div className="text-[11px] text-slate-400 flex flex-col gap-1">
              <span className="text-red-400 font-semibold text-[10px]">子平八字</span>
              <span>日主：{report.astrometricData?.bazi?.day?.gan || "—"}</span>
              <span>格局：{report.baziScoring?.geJuName || "—"}</span>
              <span>旺衰：{report.baziScoring?.wangshuaiLevel || "—"} ({report.baziScoring?.wangshuaiScore?.toFixed(0) ?? "—"})</span>
              <span>总评：{report.baziScoring?.score ?? "—"}</span>
            </div>
            {/* 铁板神数核心 */}
            {report.tiebanResult && (
              <div className="text-[11px] text-slate-400 flex flex-col gap-1">
                <span className="text-emerald-400 font-semibold text-[10px]">铁板神数</span>
                <span>先天卦：{report.tiebanResult.xiantianGua}</span>
                <span>后天卦：{report.tiebanResult.houtianGua}</span>
                <span>条文数：{report.tiebanResult.clauses?.length || 0}条</span>
                {report.tiebanResult.clauses?.[0]?.keyNumber !== undefined && (
                  <span>钥匙数：{report.tiebanResult.clauses[0].keyNumber}</span>
                )}
                <span>评分：{report.tiebanResult.score ?? "—"}</span>
              </div>
            )}
            {/* 邵子神数核心 */}
            {report.shaoziResult && (
              <div className="text-[11px] text-slate-400 flex flex-col gap-1">
                <span className="text-emerald-400 font-semibold text-[10px]">邵子神数</span>
                <span>先天命卦：{report.shaoziResult.xiantianMingGua?.upper}/{report.shaoziResult.xiantianMingGua?.lower}</span>
                {report.shaoziResult.houtianMingGua && (
                  <span>后天命卦：{report.shaoziResult.houtianMingGua.upper}/{report.shaoziResult.houtianMingGua.lower}</span>
                )}
                <span>天命数：{report.shaoziResult.sanMingShu?.tianmingShu}</span>
                <span>地命数：{report.shaoziResult.sanMingShu?.dimingShu}</span>
                <span>人命数：{report.shaoziResult.sanMingShu?.renmingShu}</span>
              </div>
            )}
            {/* 皇极经世核心 */}
            {report.huangjiResult && (
              <div className="text-[11px] text-slate-400 flex flex-col gap-1">
                <span className="text-purple-400 font-semibold text-[10px]">皇极经世</span>
                <span>本命卦：{report.huangjiResult.natalGua}</span>
                <span>值年卦：{report.huangjiResult.annualGua}</span>
                <span>综合评分：{report.huangjiResult.finalScore}</span>
                <span>卦气：{report.huangjiResult.guaEnergy}</span>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* 七政四余详细分析 */}
      {report.astrometricData && (
        <Card>
          <div className="text-xs text-muted-foreground font-sans">七政四余详细分析</div>

          {/* B9 数据源差异说明：总览综合盘 vs 果老星宗 */}
          <div className="mt-1 mb-2 rounded border px-2 py-1.5 text-[10px] leading-relaxed text-slate-400" style={{ backgroundColor: "rgba(99,102,241,0.04)", borderColor: "rgba(99,102,241,0.15)" }}>
            <span className="text-indigo-400 font-semibold">数据源说明：</span>
            上方「星盘总览」为多体系综合盘（含七政、紫微、八字等要素叠加），本区为纯七政四余（果老星宗）盘，
            两者宫位划分与显示粒度不同（综合盘按十二宫归并、果老按二十八宿+十二宫分宫），同星同度但呈现口径有差，属正常设计差异。
            朝拱辅夹、守垣等果老专属格局以本区为准。
          </div>

          {/* 十一曜分布 */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[10px] text-amber-400 font-semibold">十一曜宫位分布</span>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-1.5">
              {Object.entries(report.astrometricData.stars ?? {}).map(([key, p]) => (
                <div
                  key={key}
                  className="rounded border px-2 py-1 text-[10px] flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: "rgba(255,255,255,0.02)",
                    borderColor: "rgba(255,255,255,0.06)",
                  }}
                >
                  <span className="text-slate-300 font-sans">{p.name ?? key}</span>
                  <span className="text-slate-500 font-mono">{p.palaceName ?? "?"}宫 {p.mansionName ?? "?"}宿</span>
                  <span style={{ color: p.brightness === "明" ? "#ffd700" : p.brightness === "暗" ? "#555570" : "#a0a0b0" }}>{p.brightness}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 格局识别 */}
          {report.activePatterns && report.activePatterns.length > 0 && (
            <div className="flex flex-col gap-1.5 border-t border-slate-800 pt-2">
              <span className="text-[10px] text-amber-400 font-semibold">果老格局</span>
              <div className="flex flex-wrap gap-1.5">
                {report.activePatterns.map((p, i) => (
                  <div
                    key={i}
                    className="rounded border px-2 py-1 text-[10px] flex items-center gap-2"
                    style={{
                      backgroundColor: p.isPure ? "rgba(81,207,102,0.05)" : "rgba(255,107,107,0.05)",
                      borderColor: p.isPure ? "rgba(81,207,102,0.2)" : "rgba(255,107,107,0.2)",
                    }}
                  >
                    <span className="text-slate-300 font-sans">{p.ruleName}</span>
                    <span className="text-slate-500 font-mono">{p.isPure ? "真" : "伪"}</span>
                    <span className="text-slate-500 font-mono">置信{Math.round(p.confidence * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 调候分析 */}
          {report.baziScoring?.tiaohouScore !== undefined && (
            <div className="flex flex-col gap-1 border-t border-slate-800 pt-2">
              <span className="text-[10px] text-amber-400 font-semibold">调候用神</span>
              <span className="text-[11px] text-slate-400">喜用神：{report.baziScoring.xiElements?.join("/") || "—"}</span>
              <span className="text-[11px] text-slate-500">调候分：{report.baziScoring.tiaohouScore}</span>
            </div>
          )}

          {/* 交叉验证综合 */}
          {report.synthesisScore !== undefined && (
            <div className="flex flex-col gap-1 border-t border-slate-800 pt-2">
              <span className="text-[10px] text-amber-400 font-semibold">多系统交叉验证</span>
              <span className="text-[11px] text-slate-400">综合评分：{report.synthesisScore}</span>
              {report.conflictAuditLogs && report.conflictAuditLogs.length > 0 && (
                <span className="text-[11px] text-slate-500">冲突记录：{report.conflictAuditLogs.length}项</span>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
