/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余独立面板（R3）：本命星盘 | 流年详批 | 神煞总览 | 交叉印证
 * 数据源：report.astrometricData（与神数面板共用，无数据丢失）
 */

import React, { lazy, Suspense, useMemo, useState } from "react";
import { roleStyle } from '../../constants/qizheng_role_styles.ts';
import { Sparkles, Star, CalendarClock, Crosshair, GitCompareArrows, Info } from "lucide-react";
import { Button } from "../ui/button.tsx";
import type { AstroChart, FullXMSYReport } from "../../engine/types.ts";
import QizhengChartSVG from "../visualizations/QizhengChartSVG.tsx";
import EngineCalibrationBadge from "../common/EngineCalibrationBadge.tsx";
import QizhengLiunianPanel from "../visualizations/QizhengLiunianPanel.tsx";
import { generateQizhengLiunianReport } from "../../engine/qizheng/qizheng_liunian_engine.ts";
import { getQizhengBianYaoTable } from "../../engine/qizheng/qizheng_bianyao.ts";
import { formatDateTimeZh } from '../../utils/display_labels';   // B5345

// B3004：事件「交叉印证」Tab lazy 化——useSystemEvents→cross_system→九系聚合链（~3.5MB
// 条文桶）与流月星历重算链出首开闭包，点击 Tab 时加载（与 ZiweiEventTab 同构）
const QizhengEventsTab = lazy(() => import("./QizhengEventsTab.tsx"));

interface QizhengPanelProps {
  astroChart?: AstroChart;
  isDeep?: boolean;
  /** 完整报告引用（供全周期事件轴共享聚合；缺省时事件轴仅显示近3年月窗） */
  report?: FullXMSYReport | null;
}

type QizhengTab = "natal" | "yearly" | "shensha" | "cross" | "events";

const TABS: { key: QizhengTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "natal", label: "本命星盘", icon: Star },
  { key: "yearly", label: "流年详批", icon: CalendarClock },
  { key: "shensha", label: "神煞总览", icon: Crosshair },
  { key: "cross", label: "交叉印证", icon: GitCompareArrows },
  { key: "events", label: "事件时间轴", icon: CalendarClock },
];

// ── 恩用仇难样式 ──
// B1007：角色配色改由共享常量提供（单一来源）。
// 旧本地 EYCN_STYLES **缺「平」键且无兜底**（引擎 role 含「平」），已移除。

function InfoRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-200 font-mono">{value}</span>
    </div>
  );
}

function SectionCard({ title, children, testId }: { title: string; children: React.ReactNode; testId?: string }) {
  return (
    <div className="rounded-xl border border-[#222244] bg-[#0d0d1a] p-3" data-testid={testId}>
      <div className="text-[10px] text-slate-500 mb-2 font-sans">{title}</div>
      {children}
    </div>
  );
}

export default function QizhengPanel({ astroChart, isDeep, report }: QizhengPanelProps) {
  const [tab, setTab] = useState<QizhengTab>("natal");

  if (!astroChart) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500">
        <Star className="w-8 h-8 opacity-30" />
        <p className="text-xs">暂无七政四余星盘数据（需先完成排盘推算）</p>
        <p className="text-[10px] text-slate-600">星盘数据源与神数面板共用 report.astrometricData，无需额外输入</p>
      </div>
    );
  }

  const chart = astroChart;
  const stars = chart.stars || {};
  const starEntries = Object.values(stars);

  // ── 大限周期（供星盘大运环渲染，与流年 ganZhi 口径一致） ──
  const dayunPeriods = useMemo(() => {
    try {
      // 仅消费大限步：startYear/endYear 收窄为 1 年，跳过 100 年逐年天象推算（约 1.5-2s 开销），
      // dayunSteps 由 timeline 构建、不受该范围影响（见 generateQizhengLiunianReport）
      const birthYear = chart.birthTime ? new Date(chart.birthTime).getFullYear() : null;
      if (!birthYear) return undefined;
      const report = generateQizhengLiunianReport(chart, { startYear: birthYear, endYear: birthYear });
      return report.dayunSteps.map((s) => ({ startYear: s.startYear, endYear: s.endYear, ganzhi: s.ganzhi }));
    } catch (err) {
      console.warn("[QizhengPanel] 大限周期计算失败", err);
      return undefined;
    }
  }, [chart]);

  // ── 十干变曜 + 科试用神总表（B173，果老卷二原文）──
  const bianYao = useMemo(() => {
    try {
      return getQizhengBianYaoTable(chart as unknown as Parameters<typeof getQizhengBianYaoTable>[0]);
    } catch {
      return null;
    }
  }, [chart]);

  // ── 神煞总览数据聚合 ──
  const shenshaGroups = useMemo(() => {
    const groups: { title: string; items: { label: string; value: string; tone?: string }[] }[] = [];
    // 天干化曜
    if (chart.huaYao) {
      groups.push({
        title: "天干化曜（十干化曜）",
        items: (Object.entries(chart.huaYao) as [string, string][]).map(([k, v]) => ({ label: k, value: v })),
      });
    }
    // 余奴关系
    if (chart.yunuRelations && chart.yunuRelations.length > 0) {
      groups.push({
        title: "余奴犯主关系",
        items: chart.yunuRelations.map((r) => ({ label: "余奴", value: r, tone: "amber" })),
      });
    }
    // 星曜交会
    if (chart.conjunctions && chart.conjunctions.length > 0) {
      groups.push({
        title: "星曜交会",
        items: chart.conjunctions.map((c) => ({
          label: `${c.star1}${c.type}${c.star2}`,
          value: `${c.description}（精确度 ${(c.exactness * 100).toFixed(0)}%）`,
          tone: c.effect === "auspicious" ? "green" : c.effect === "inauspicious" ? "red" : undefined,
        })),
      });
    }
    // 六十九方照
    if (chart.aspects69 && chart.aspects69.length > 0) {
      groups.push({
        title: "六十九方照",
        items: chart.aspects69.slice(0, 30).map((a) => ({ // trunc-ok: 69 曜相位取前 30 条入 items（数据派生，非直接展示）
          label: `${a.starA} ${a.aspectType} ${a.starB}`,
          value: a.description,
        })),
      });
    }
    // 果老格局
    if (chart.guolaoPatterns && chart.guolaoPatterns.length > 0) {
      groups.push({
        title: "果老星宗格局",
        items: chart.guolaoPatterns
          .filter((g) => g.matched)
          .map((g) => ({
            label: `${g.pattern.name}（${g.pattern.category}）`,
            value: `${g.pattern.description}｜置信度 ${(g.confidence * 100).toFixed(0)}%`,
            tone: g.pattern.category === "贵格" || g.pattern.category === "富格" || g.pattern.category === "寿格" ? "green" : "red",
          })),
      });
    }
    // 星曜力量
    if (chart.starPowers) {
      groups.push({
        title: "星曜力量量化",
        items: Object.values(chart.starPowers)
          .sort((a, b) => b.totalPower - a.totalPower)
          .map((p) => ({
            label: p.starName,
            value: `力量 ${p.totalPower.toFixed(0)}/100（明暗 ${p.brightnessScore} · 昼夜 ${p.dayNightModifier} · 季节 ${p.seasonalModifier} · 宫位 ${p.palaceModifier}）`,
            tone: p.totalPower >= 60 ? "green" : p.totalPower < 40 ? "red" : undefined,
          })),
      });
    }
    // 四季力量
    if (chart.seasonalStrength) {
      groups.push({
        title: "四季力量（五行旺相休囚死）",
        items: (Object.entries(chart.seasonalStrength) as [string, string][]).map(([k, v]) => ({ label: k, value: v })),
      });
    }
    return groups;
  }, [chart]);

  // ── 交叉印证数据（七政 vs 八字） ──
  const crossItems = useMemo(() => {
    const bazi = chart.bazi;
    const items: { label: string; a: string; b: string; verdict: string }[] = [];
    if (!bazi) return items;
    const dayGanEl = bazi.day.elementGan || "";
    items.push({
      label: "命度主五行 vs 日主五行",
      a: `${chart.mingDuRuler || "—"}（${chart.mingDuName || "—"}）`,
      b: `${bazi.day.gan}（${dayGanEl}）`,
      verdict: dayGanEl === chart.mingDuRuler ? "同气相求，命度与日主呼应" : "各主一面，星命与子平互为补充",
    });
    items.push({
      label: "身度主 vs 日主",
      a: chart.shenDuRuler || "—",
      b: bazi.day.gan,
      verdict: "身度主主精神安顿，日主主禀赋根本",
    });
    return items;
  }, [chart]);

  const toneClass = (tone?: string) =>
    tone === "green"
      ? "text-emerald-400"
      : tone === "red"
        ? "text-rose-400"
        : tone === "amber"
          ? "text-amber-400"
          : "text-slate-300";

  return (
    <div className="flex flex-col gap-3">
      {/* 顶部信息条 */}
      <div className="rounded-xl border border-[#222244] bg-[#0d0d1a] p-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-400">
        <Info className="w-3 h-3 text-indigo-400" />
        <span>生时：<span className="text-slate-200 font-mono">{chart.birthTime}</span></span>
        <span>真太阳时：<span className="text-slate-200 font-mono">{formatDateTimeZh(chart.solarTime)}</span></span>
        {chart.bazi && (
          <span>生柱：<span className="text-amber-300 font-bold tracking-wider">
            {chart.bazi.year?.gan}{chart.bazi.year?.zhi} {chart.bazi.month?.gan}{chart.bazi.month?.zhi} {chart.bazi.day?.gan}{chart.bazi.day?.zhi} {chart.bazi.hour?.gan}{chart.bazi.hour?.zhi}
          </span></span>
        )}
        <span>命宫：<span className="text-indigo-300 font-bold">{chart.mingGongName}</span>（{chart.mingGongRuler}）</span>
        <span>身宫：<span className="text-indigo-300 font-bold">{chart.shenGongName}</span>（{chart.shenGongRuler}）</span>
        <span>命度：<span className="text-amber-300">{chart.mingDuName} · {chart.mingDuRuler}</span></span>
        <span>昼夜：{chart.isDaytime ? "昼生" : "夜生"}（{chart.twilightStatus}）</span>
        {/* ★B408：引擎校准溯源徽章——研究成果/修复同步前端显示（用户要求） */}
        <EngineCalibrationBadge />
      </div>

      {/* Tab 切换 */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {TABS.map((t) => (
          <Button
            key={t.key}
            variant="outline"
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-1 text-[11px] px-3 py-1.5 h-auto rounded-lg border transition-colors ${
              tab === t.key
                ? "bg-indigo-950/50 border-indigo-700/60 text-indigo-300 hover:bg-indigo-950/50 hover:border-indigo-700/60 hover:text-indigo-300"
                : "bg-slate-950/40 border-slate-800/60 text-slate-500 hover:text-slate-400 hover:bg-slate-950/40 hover:border-slate-800/60"
            }`}
          >
            <t.icon className="w-3 h-3" />
            {t.label}
          </Button>
        ))}
        {isDeep && <span className="text-[11px] text-slate-600 ml-auto">深度模式</span>}
      </div>

      {/* ── 本命星盘 ── */}
      {tab === "natal" && (
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border border-[#222244] bg-[#0d0d1a] p-3">
            <div className="text-[10px] text-slate-500 mb-2 flex items-center gap-1">
              <Star className="w-3 h-3 text-indigo-400" /> 本命星盘（七政四余 · {chart.mansionSystem || "二十八宿"}）
            </div>
            <QizhengChartSVG chart={chart} currentYear={new Date().getFullYear()} dayunPeriods={dayunPeriods} />
            {/*
              B4502 —— 儒略日 / 月龄索引：断星度、核节气、与人手工对盘都要用，
              引擎一直在 `astrometricData.jd / moonIndex` 里给，此前前端**无读者**（audit:nested-fields）。
            */}
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-500 font-mono" data-testid="qizheng_jd">
              <span>儒略日 JD {(chart as unknown as { jd?: number }).jd?.toFixed(5) ?? '—'}</span>
              <span>月龄索引 {(chart as unknown as { moonIndex?: number }).moonIndex ?? '—'}</span>
              <span>宿制 {chart.mansionSystem || '—'}</span>
            </div>
            {/* B5673/B5677：时标/框架/历元/来源随盘声明（读者不必再猜 UT/TT、地心/站心） */}
            {chart.ephemerisMeta && (
              <div className="mt-0.5 text-[11px] text-slate-600 font-mono" data-testid="qizheng_ephemeris_meta">
                时标 {chart.ephemerisMeta.timeScale}｜框架 {chart.ephemerisMeta.frame}｜历元 {chart.ephemerisMeta.epoch}
                ｜来源 {chart.ephemerisMeta.source}（±{chart.ephemerisMeta.toleranceDeg}°）
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <SectionCard title="身命基础">
              <div className="flex flex-col text-[10px]">
                <InfoRow label="命宫" value={`${chart.mingGongName ?? "—"} · 命度 ${chart.mingDuName ?? "—"}`} />
                <InfoRow label="命宫主" value={chart.mingGongRuler || "—"} />
                <InfoRow label="命度主" value={chart.mingDuRuler || "—"} />
                <InfoRow label="身宫" value={`${chart.shenGongName ?? "—"} · 身度 ${chart.shenDuName ?? "—"}`} />
                <InfoRow label="身宫主" value={chart.shenGongRuler || "—"} />
                <InfoRow label="身度主" value={chart.shenDuRuler || "—"} />
                {/* B964：大限限法口径（洞微度限/百六宫分限）——随盘记录，界面如实标注 */}
                <InfoRow
                  label="大限限法"
                  value={chart.limitMode === "DONGWEI_PALACE" ? "百六宫分限（非匀速）"
                    : chart.limitMode === "DONGWEI_DEGREE" ? "一岁一度行限（洞微度限）" : "—"}
                />
                {/* B937/B1449 显示补建：七政域小儿关（命海卷二或問体，算了不显示修复） */}
                {chart.qizhengChildrenGuan && (
                  <InfoRow
                    label="小儿关（七政域）"
                    value={chart.qizhengChildrenGuan.hit
                      ? `犯：命宫 ${chart.qizhengChildrenGuan.mingGong} 落当季忌宫 ${chart.qizhengChildrenGuan.tabooPalace}（${chart.qizhengChildrenGuan.season}）`
                      : `不犯：命宫 ${chart.qizhengChildrenGuan.mingGong} ≠ 当季忌宫 ${chart.qizhengChildrenGuan.tabooPalace}（${chart.qizhengChildrenGuan.season}）`}
                  />
                )}
              </div>
            </SectionCard>
            <SectionCard title="恩用仇难（体用宾主）">
              {chart.ennYongChouNan ? (
                <div className="flex flex-col gap-1.5 text-[10px]">
                  {[
                    ["体", [chart.ennYongChouNan.tiStar]],
                    ["恩", chart.ennYongChouNan.enStars],
                    ["用", chart.ennYongChouNan.yongStars],
                    ["仇", chart.ennYongChouNan.chouStars],
                    ["难", chart.ennYongChouNan.nanStars],
                    // B4502：邪星此前**前端无读者**（audit:nested-fields 实测），但它决定"泄气"方向
                    ["邪", (chart.ennYongChouNan as unknown as { xieStars?: string[] }).xieStars ?? []],
                  ].map(([label, arr]) => (
                    <div key={label as string} className="flex items-center gap-1.5">
                      <span className={`px-1.5 py-px rounded border text-[11px] ${roleStyle(label as string)}`}>{label}</span>
                      <span className="text-slate-300">{(arr as string[]).join("、") || "—"}</span>
                    </div>
                  ))}
                  {/*
                    B4515 —— **逐星依据**（用户反馈"七政论证不够"）：原先只有一排星名，没有"凭什么"。
                    这里逐星给「五行 · 角色 · 依据」，可核对；纯派生，不参与评分。
                  */}
                  {(chart.ennYongChouNan as unknown as { basis?: Array<{ star: string; element: string; role: string; reason: string }> }).basis && (
                    <div data-testid="qizheng_eycn_basis" className="mt-1 border-t border-slate-800/60 pt-1 flex flex-col gap-0.5">
                      {(chart.ennYongChouNan as unknown as { basis: Array<{ star: string; element: string; role: string; reason: string }> }).basis.map((b) => (
                        <div key={b.star} className="flex items-baseline gap-1.5 text-[11px]">
                          <span className={`px-1 rounded border ${roleStyle(b.role)}`}>{b.role}</span>
                          <span className="text-slate-300 shrink-0 w-10">{b.star}</span>
                          <span className="text-slate-500">{b.element}</span>
                          <span className="text-slate-400 leading-relaxed">{b.reason}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">恩用仇难数据暂不可用</p>
              )}
            </SectionCard>
            <SectionCard title="星曜落宫总览">
              <div className="flex flex-col gap-1 text-[10px] max-h-56 overflow-y-auto custom-scrollbar pr-1">
                {starEntries.map((s) => (
                  <div key={s.name} className="flex items-center justify-between border-b border-[#1a1a3e] py-0.5">
                    <span className="text-slate-200">{s.name}</span>
                    <span className="text-slate-400 font-mono">
                      {s.palaceName || s.branchPalace || "?"}宫 · {s.mansionName ?? "—"}{s.mansionDegreeIn宿 != null ? s.mansionDegreeIn宿 + "度" : ""}
                      {s.isRetrograde ? " · 逆行" : ""} · {s.brightness ?? "—"}{s.longitude != null ? ` · 黄经${s.longitude.toFixed(1)}°（出生时刻）` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>

          {/* 详析增强行（与总览口径对齐：果老格局 / 星曜力量 / 天干化曜 / 四季力量） */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <SectionCard title="果老星宗格局">
              {chart.guolaoPatterns && chart.guolaoPatterns.filter((g) => g.matched).length > 0 ? (
                <div className="flex flex-col gap-1.5 text-[10px]">
                  {chart.guolaoPatterns.filter((g) => g.matched).map((g, i) => (
                    <div key={i} className="rounded-lg border border-[#2a2a4e] bg-[#141432]/60 p-2">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-bold text-amber-400">{g.pattern.name}</span>
                        <span className={`text-[11px] px-1.5 py-px rounded border ${
                          g.pattern.category === "贵格" || g.pattern.category === "富格" || g.pattern.category === "寿格"
                            ? "text-emerald-400 border-emerald-800/40" : "text-rose-400 border-rose-800/40"
                        }`}>{g.pattern.category}</span>
                        <span className="text-[11px] text-slate-500 font-mono">置信{(g.confidence * 100).toFixed(0)}%</span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-relaxed">{g.pattern.description}</p>
                      {g.matchedConditions.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {g.matchedConditions.map((c, j) => (
                            <span key={j} className="text-[11px] px-1 py-px rounded bg-slate-800/60 text-slate-500">{c}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">本盘未触发果老格局</p>
              )}
            </SectionCard>
            <SectionCard title="古籍注记（七政语证批断）">
              {/* B2454 显示补建（b937 字段消费锁同步）：B1879/B1881/B1885/B1889/B1893/B2185/B2189/B2191/B2193/B2215/B2219/B2221/B2223/B2227/B2237/B2239/B2241/B2251 各批注记上屏；渲染数据源 chart.xxxNotes */}
              {(() => {
                type NoteLike = { rule?: string; verdict?: string; quote?: string; star?: string; palace?: string; note?: string };
                const noteBlocks: Array<{ source: string; rows: NoteLike[] }> = [
                  { source: "观星要诀廿四秘法", rows: (chart.qizhengMifaNotes ?? []) as NoteLike[] },
                  { source: "元妙经解四十二详论", rows: (chart.qizhengYuanmiaoNotes ?? []) as NoteLike[] },
                  { source: "诸煞秘要赋", rows: (chart.qizhengZhushaNotes ?? []) as NoteLike[] },
                  { source: "诸煞倒限十忌歌断", rows: (chart.qizhengDaoxianNotes ?? []) as NoteLike[] },
                  { source: "神煞位补全", rows: (chart.qizhengShenshaNotes ?? []) as NoteLike[] },
                  { source: "望斗经·上篇", rows: (chart.qizhengWangdouNotes ?? []) as NoteLike[] },
                  { source: "望斗经·中下篇", rows: (chart.qizhengWangdouZhongxiaNotes ?? []) as NoteLike[] },
                  { source: "度级旺度", rows: (chart.qizhengWangduNotes ?? []) as NoteLike[] },
                  { source: "喬庙宿位", rows: (chart.qizhengQiaomiaoNotes ?? []) as NoteLike[] },
                  { source: "得令四季", rows: (chart.qizhengDelingNotes ?? []) as NoteLike[] },
                  { source: "犯殿伤宿", rows: (chart.qizhengFandianNotes ?? []) as NoteLike[] },
                  { source: "太阴让殿", rows: (chart.qizhengRangdianNotes ?? []) as NoteLike[] },
                  { source: "太阴出垣入垣", rows: (chart.qizhengChuyuanNotes ?? []) as NoteLike[] },
                  { source: "二百字真经", rows: (chart.qizhengErbaiNotes ?? []) as NoteLike[] },
                  { source: "步天经警句·十二宫喜忌", rows: (chart.qizhengButianNotes ?? []) as NoteLike[] },
                  { source: "步天经余论", rows: (chart.qizhengButianYulunNotes ?? []) as NoteLike[] },
                  { source: "步天经富贵篇", rows: (chart.qizhengButianGuijianNotes ?? []) as NoteLike[] },
                  { source: "十二宫安命论", rows: (chart.qizhengAnmingLeijiNotes ?? []) as NoteLike[] },
                  { source: "辰度限安命十二宫", rows: (chart.chenDuxianAnmingNotes ?? []) as NoteLike[] },
                  { source: "星曜躔宿歌断", rows: (chart.qizhengChanSuNotes ?? []) as NoteLike[] }, // B3223
                ].filter((b) => b.rows.length > 0);
                if (noteBlocks.length === 0) return <p className="text-[10px] text-slate-500">本盘无命中古籍注记</p>;
                return noteBlocks.map((b) => (
                  <div key={b.source} className="rounded-lg border border-[#2a2a4e] bg-[#141432]/60 p-2">
                    <p className="text-[11px] font-bold text-indigo-300 mb-1">{b.source}</p>
                    <div className="flex flex-col gap-1">
                      {b.rows.map((r, i) => (
                        <div key={i} className="text-[10px] leading-relaxed">
                          <span className="text-amber-400">{r.rule ?? r.star ?? ""}{r.palace ? `·${r.palace}` : ""}：</span>
                          <span className="text-slate-300">{r.verdict ?? r.note ?? ""}</span>
                          {r.quote && <span className="text-slate-500">（{r.quote}）</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                ));
              })()}
            </SectionCard>
            {/* B4614：清单锚点（此前 `qizheng.starPowers` 的 panel 为空，工具无法证明面板显示） */}
            <SectionCard title="星曜力量量化" testId="qizheng_star_powers">
              {chart.starPowers && Object.keys(chart.starPowers).length > 0 ? (
                <div className="flex flex-col gap-1.5 text-[10px] max-h-56 overflow-y-auto custom-scrollbar pr-1">
                  {Object.values(chart.starPowers)
                    .sort((a, b) => b.totalPower - a.totalPower)
                    .map((p) => (
                      <div key={p.starName} className="flex items-center gap-2">
                        <span className="w-8 text-slate-300 shrink-0">{p.starName}</span>
                        <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-1.5 rounded-full"
                            style={{
                              width: `${Math.max(0, Math.min(100, p.totalPower))}%`,
                              backgroundColor: p.totalPower >= 60 ? "#10b981" : p.totalPower < 40 ? "#ef4444" : "#f59e0b",
                            }}
                          />
                        </div>
                        <span className={`w-14 text-right font-mono ${p.totalPower >= 60 ? "text-emerald-400" : p.totalPower < 40 ? "text-rose-400" : "text-amber-400"}`}>
                          {p.totalPower.toFixed(0)}分
                        </span>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">星曜力量数据暂不可用</p>
              )}
            </SectionCard>
            <SectionCard title="天干化曜 + 四季力量">
              {chart.huaYao && (
                <div className="flex flex-wrap gap-1 mb-2 text-[11px]">
                  {Object.entries(chart.huaYao).map(([k, v]) => (
                    <span key={k} className="px-1.5 py-0.5 rounded bg-indigo-950/40 border border-indigo-800/40 text-indigo-300">
                      {k}:{v}
                    </span>
                  ))}
                </div>
              )}
              {chart.seasonalStrength && Object.keys(chart.seasonalStrength).length > 0 ? (
                <div className="flex flex-col gap-1 text-[10px]">
                  {Object.entries(chart.seasonalStrength).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between border-b border-[#1a1a3e] py-0.5">
                      <span className="text-slate-300">{k}</span>
                      <span className="text-slate-500 font-mono">{v}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-slate-500">四季力量数据暂不可用（请开启深度计算）</p>
              )}
            </SectionCard>
          </div>
        </div>
      )}

      {/* ── 流年详批 ── */}
      {tab === "yearly" && (
        <div className="rounded-xl border border-[#222244] bg-[#0d0d1a] p-3">
          <div className="text-[10px] text-slate-500 mb-2 flex items-center gap-1">
            <CalendarClock className="w-3 h-3 text-indigo-400" /> 七政四余流年详批（五星/四余/神煞/事件推断）
          </div>
          <QizhengLiunianPanel chart={chart} currentYear={new Date().getFullYear()} />
        </div>
      )}

      {/* ── 神煞总览 ── */}
      {tab === "shensha" && (
        <div className="flex flex-col gap-3">
          {/* 十干变曜 + 科试用神总表（B173：果老卷二原文，对齐专业排盘软件） */}
          {bianYao && (
            <SectionCard title={`十干变曜·科试用神总表（${bianYao.yearGan}年生）`}>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-1 text-[10px]">
                {bianYao.items.map((it, i) => (
                  <div key={i} className="flex items-center gap-1.5 border-b border-[#1a1a3e] py-1">
                    <span className="text-slate-400 whitespace-nowrap shrink-0">{it.label}</span>
                    <span className="text-indigo-300 font-bold">{it.star}</span>
                    <span className="text-slate-500 font-mono truncate">
                      {it.palace ? `${it.palace}宫` : ""}{it.brightness ? `·${it.brightness}` : ""}{it.retrograde ? "·逆" : ""}
                    </span>
                    {it.domain && <span className="text-slate-600 truncate hidden lg:inline">管{it.domain}</span>}
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">{bianYao.sourceText}</p>
            </SectionCard>
          )}
          {shenshaGroups.length === 0 && (
            <div className="rounded-xl border border-[#222244] bg-[#0d0d1a] p-6 text-center text-[10px] text-slate-500">
              高阶星命参数（化曜/交会/方照/格局）暂不可用，请确认排盘时已开启七政四余深度计算
            </div>
          )}
          {shenshaGroups.map((g, gi) => (
            <SectionCard key={gi} title={g.title}>
              <div className="flex flex-col gap-1.5 text-[10px]">
                {g.items.length === 0 && <p className="text-slate-600">无</p>}
                {g.items.map((it, ii) => (
                  <div key={ii} className="flex items-start gap-2 border-b border-[#1a1a3e] py-1 last:border-0">
                    <span className="text-slate-300 whitespace-nowrap shrink-0">{it.label}</span>
                    <span className={`leading-relaxed ${toneClass(it.tone)}`}>{it.value}</span>
                  </div>
                ))}
              </div>
            </SectionCard>
          ))}
        </div>
      )}

      {/* ── 交叉印证（B3004 lazy：九系聚合链+流月星历重算链入点击时加载） ── */}
      {tab === "events" && (
        <Suspense fallback={<div className="text-center text-slate-500 text-xs py-6">交叉印证事件轴加载中…</div>}>
          <QizhengEventsTab astroChart={chart} report={report} />
        </Suspense>
      )}

      {tab === "cross" && (
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border border-[#222244] bg-[#0d0d1a] p-3">
            <div className="text-[10px] text-slate-500 mb-2 flex items-center gap-1">
              <GitCompareArrows className="w-3 h-3 text-indigo-400" /> 七政四余 × 八字子平 交叉印证
            </div>
            {chart.bazi ? (
              <table className="w-full text-[10px] font-sans">
                <thead>
                  <tr className="text-slate-500 border-b border-[#222244]">
                    <th className="text-left py-1 pr-2 font-normal">印证项</th>
                    <th className="text-left py-1 pr-2 font-normal">七政四余</th>
                    <th className="text-left py-1 pr-2 font-normal">八字</th>
                    <th className="text-left py-1 pr-2 font-normal">印证结论</th>
                  </tr>
                </thead>
                <tbody>
                  {crossItems.map((c, i) => (
                    <tr key={i} className="border-b border-[#1a1a3e] align-top">
                      <td className="py-1.5 pr-2 text-slate-400">{c.label}</td>
                      <td className="py-1.5 pr-2 text-indigo-300">{c.a}</td>
                      <td className="py-1.5 pr-2 text-amber-300">{c.b}</td>
                      <td className="py-1.5 pr-2 text-slate-300">{c.verdict}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-[10px] text-slate-500 leading-relaxed">
                八字排盘数据未随星盘附带，无法直接对照。七政四余与八字子平互为两套独立体系：
                前者以星曜黄经落宫断体用，后者以四柱生克论格局；命度主/身度主可参照日主五行作宏观印证。
              </p>
            )}
          </div>
          <div className="rounded-xl border border-[#222244] bg-[#0d0d1a] p-3">
            <div className="text-[10px] text-slate-500 mb-2 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-400" /> 星曜力量一览（供交叉参考）
            </div>
            {chart.starPowers ? (
              <div className="flex flex-col gap-1.5 text-[10px]">
                {Object.values(chart.starPowers)
                  .sort((a, b) => b.totalPower - a.totalPower)
                  .map((p) => (
                    <div key={p.starName} className="flex items-center gap-2">
                      <span className="text-slate-300 w-14 shrink-0">{p.starName}</span>
                      <div className="flex-1 bg-slate-950 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-1.5 rounded-full"
                          style={{ width: `${p.totalPower}%`, backgroundColor: p.totalPower >= 60 ? "#4ade80" : p.totalPower < 40 ? "#f87171" : "#fbbf24" }}
                        />
                      </div>
                      <span className="font-mono text-slate-400 w-8 text-right">{p.totalPower.toFixed(0)}</span>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-[10px] text-slate-500">星曜力量数据暂不可用</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
