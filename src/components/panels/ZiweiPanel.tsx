/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微面板：盘面SVG + 格局识别 + 大限详批 + 十二宫逐宫展开
 */

import React, { lazy, Suspense, useMemo, useState } from "react";
import { visibleReadings } from "./ziwei/reading_list";   // B4575：长断语列表必须能展开
import { StarChipsRow } from "./ziwei/StarChipsRow";          // B4799：星曜 chip 超出 cap 必须「+N」自曝
import { Star, MapPin, ShieldCheck, ChevronRight, ChevronDown, Users, BookOpen } from "lucide-react";
import { Card, CardContent } from "../ui/card.tsx";
import type { FullXMSYReport, ZiweiChartResult } from "../../engine/types.ts";
import { checkHourBasis } from "../../engine/cross_system/hour_basis_check.ts";
import ZiweiChartSVG from "../ziwei/ZiweiChartSVG.tsx";
import {
  calculatePalaceScoreBreakdown,
  calculateOverallScoreBreakdown,
} from "../../engine/ziwei/ziwei_scoring.ts";
import {
  calcNatalFlyingStar,
  calcDaxianFlyingStar,
  getPalaceHuaInfluence,
} from "../../engine/ziwei/ziwei_flying_star.ts";
import type { SihuaType, MultiLevelFlyingStar } from "../../engine/ziwei/ziwei_flying_star.ts";
import { calcMultiLevelFlyingStar } from "../../engine/ziwei/ziwei_flying_star.ts";
import { resolveLiunianGanZhi } from "../../engine/ziwei/ziwei_yearly_strength.ts"; // B513 立春口径流年干
import { getDaxianIndexByAge } from "../../engine/ziwei/ziwei_transit.ts";
import { BRANCHES } from "../../engine/constants.ts"; // B937：排盘参数（农历月/时辰/年支）显示
import { compareXiantianHoutian } from "../../engine/ziwei/ziwei_xiantian_houtian.ts";
import type { XiantianHoutianComparison } from "../../engine/ziwei/ziwei_xiantian_houtian.ts";
import { getCurrentXiaoxian } from "../../engine/ziwei/ziwei_xiaoxian.ts";
import type { XiaoxianResult } from "../../engine/ziwei/ziwei_xiaoxian.ts";
import { analyzePalaceFlyings, getKeyPalaceFlyings, getPalaceFlyingSummary } from "../../engine/ziwei/ziwei_palace_flying.ts";
import type { PalaceInteraction } from "../../engine/ziwei/ziwei_palace_flying.ts";
import { analyzeKeyTransforms } from "../../engine/ziwei/ziwei_palace_transform.ts";
import type { PalaceTransformResult } from "../../engine/ziwei/ziwei_palace_transform.ts";
import { detectZiHua, getZiHuaSummary, getHighSeverityZiHua } from "../../engine/ziwei/ziwei_zihua.ts";
import type { ZiHuaResult } from "../../engine/ziwei/ziwei_zihua.ts";
import { getZiweiModeConfig } from "../../engine/ziwei/ziwei_mode_config.ts";
import type { ZiweiMode } from "../../engine/ziwei/ziwei_mode_config.ts";
import { evaluateZiweiClassics } from "../../engine/ziwei/ziwei_classic_link.ts";
import ClassicEvidenceSection from "../common/ClassicEvidenceSection.tsx";
import ZiweiXiantianHoutianCompare from "../visualizations/ZiweiXiantianHoutianCompare.tsx";
import ZiweiFlyingNetwork from "../visualizations/ZiweiFlyingNetwork.tsx";
import ZiweiZihuaDiagram from "../visualizations/ZiweiZihuaDiagram.tsx";
import ZiweiDayunTab from "./ZiweiDayunTab.tsx";
import ZiweiLiunianTab from "./ZiweiLiunianTab.tsx";
import { ZiweiTransitOverlayCard, ZiweiTwelveGodCard, ZiweiBorrowStarCard } from "./ziwei/ZiweiTransitCards.tsx";
import { formatRuleVerdict } from '../../utils/display_labels';   // B5344
// B3003：事件Tab 条件渲染但静态 import——把 useLifecycleEventWindows→cross_system→
// liuyao→huangji→engine-bazi(tieban)+shaozi/tieban 条文数据桶（~7MB 闭包）绑进紫微面板
// 首开。转 React.lazy：点击「事件」Tab 时才拉取事件链 chunk。
const ZiweiEventTab = lazy(() => import("./ZiweiEventTab.tsx"));

interface ZiweiPanelProps {
  report: FullXMSYReport;
  ziweiChart: ZiweiChartResult;
  currentAge?: number;
  isDeep: boolean;
  onJumpToVerification: () => void;
}

const LEVEL_STYLES: Record<string, string> = {
  大吉: "text-emerald-400 bg-emerald-950/30 border-emerald-800/40",
  小吉: "text-sky-400 bg-sky-950/30 border-sky-800/40",
  平: "text-slate-300 bg-slate-900/40 border-slate-800",
  初凶后吉: "text-amber-400 bg-amber-950/30 border-amber-800/40",
  带疾: "text-rose-400 bg-rose-950/30 border-rose-800/40",
  凶: "text-red-400 bg-red-950/30 border-red-900/40",
  大凶: "text-red-500 bg-red-950/40 border-red-900/60",
};

function scoreToLevel(score: number): string {
  if (score >= 80) return "大吉";
  if (score >= 65) return "小吉";
  if (score >= 50) return "平";
  if (score >= 40) return "初凶后吉";
  if (score >= 30) return "带疾";
  if (score >= 20) return "凶";
  return "大凶";
}

const DOMAIN_HINTS: Record<string, string> = {
  命宫: "命主先天格局与一生基调",
  兄弟: "手足缘分、朋友助力",
  夫妻: "婚姻感情与配偶特质",
  子女: "子女缘分与晚辈运势",
  财帛: "财富观念与求财能力",
  疾厄: "体质倾向与健康隐患",
  迁移: "外出际遇与贵人缘",
  // B1006：引擎侧第八宫规范名为「交友」（约 90 处；合盘旧用「仆役」、本表旧用「奴仆」）
  // ⇒ 原以「奴仆」为键时 `DOMAIN_HINTS[palace.name]` 对「交友宫」**永不命中**，提示回落为宫名。
  //   此处以「交友」为规范键，并保留「奴仆/仆役」兼容别名（历史文档亦作奴仆宫）。
  交友: "下属、同事与人际关系",
  奴仆: "下属、同事与人际关系",
  仆役: "下属、同事与人际关系",
  官禄: "事业发展与功名成就",
  田宅: "家宅运势与不动产",
  福德: "精神享受与祖上阴德",
  父母: "父母缘分与长辈助力",
};

export default function ZiweiPanel({
  report,
  ziweiChart,
  currentAge,
  isDeep,
  onJumpToVerification,
}: ZiweiPanelProps) {
  const { palaces, mingGong, shenGong, daxian, score: chartScore } = ziweiChart;

  // 视图切换
  const [viewMode, setViewMode] = useState<"chart" | "text">("chart");
  const [activeTab, setActiveTab] = useState<"overview" | "dayun" | "liunian" | "events">("overview");

  // 模式配置
  const currentMode: ZiweiMode = ziweiChart.mode ?? "feixing";
  const modeConfig = useMemo(() => getZiweiModeConfig(currentMode), [currentMode]);

  // 飞星四化计算
  const currentDaxianIndex = useMemo(() => {
    if (currentAge == null) return -1;
    return getDaxianIndexByAge(ziweiChart, currentAge);
  }, [ziweiChart, currentAge]);

  const flyingStarResult = useMemo(() => {
    if (currentDaxianIndex < 0) return null;
    // B513：当前流年天干改立春当日口径（resolveLiunianGanZhi，B487 引擎口径）；
    // 旧公历年整直推在 1/1~立春段四化层错位一年（复制漂移第 6 例）
    const now = new Date();
    const liunianGan = resolveLiunianGanZhi(now.getFullYear(), now.getMonth() + 1, now.getDate()).gan;
    return calcMultiLevelFlyingStar(ziweiChart, currentDaxianIndex, liunianGan);
  }, [ziweiChart, currentDaxianIndex]);

  const natalFlying = useMemo(() => calcNatalFlyingStar(ziweiChart), [ziweiChart]);

  const currentDaxianPalace = useMemo(() => {
    if (currentAge == null) return -1;
    for (const d of daxian) {
      if (currentAge >= d.startAge && currentAge <= d.endAge) {
        return d.palace;
      }
    }
    return -1;
  }, [daxian, currentAge]);

  const daxianMap = useMemo(() => {
    const map = new Map<number, { startAge: number; endAge: number }>();
    for (const d of daxian) {
      map.set(d.palace, { startAge: d.startAge, endAge: d.endAge });
    }
    return map;
  }, [daxian]);

  const palaceScores = useMemo(() => {
    return palaces.map((p) => calculatePalaceScoreBreakdown(p));
  }, [palaces]);

  const overallBase = useMemo(() => calculateOverallScoreBreakdown(ziweiChart), [ziweiChart]);
  const classicResult = useMemo(() => evaluateZiweiClassics(ziweiChart), [ziweiChart]);
  // Phase C 古籍条文接线（组装层）：classic 净调整限幅 ±20 折入展示总分
  // （不在 ziwei_scoring 层做——避免 chunk 循环依赖 TDZ，见 scoring 内注释）
  const overall = useMemo(() => {
    const clamped = Math.max(-20, Math.min(20, classicResult.netAdjustment));
    if (classicResult.evidences.length === 0 || clamped === 0) return overallBase;
    return {
      ...overallBase,
      totalScore: Math.max(0, Math.min(100, overallBase.totalScore + clamped)),
    };
  }, [overallBase, classicResult]);

  const orderedPalaces = useMemo(() => {
    const start = mingGong;
    const ordered: typeof palaces = [];
    for (let i = 0; i < 12; i++) {
      const idx = (start + i) % 12;
      const p = palaces[idx];
      if (p) ordered.push(p);
    }
    return ordered;
  }, [palaces, mingGong]);

  // 先天/后天对比分析
  const xiantianHoutian = useMemo<XiantianHoutianComparison>(() => {
    return compareXiantianHoutian(ziweiChart);
  }, [ziweiChart]);

  // 宫位飞化互涉分析
  const palaceFlyings = useMemo<PalaceInteraction[]>(() => {
    return analyzePalaceFlyings(ziweiChart);
  }, [ziweiChart]);
  const keyFlyings = useMemo(() => getKeyPalaceFlyings(palaceFlyings), [palaceFlyings]);
  const flyingSummary = useMemo(() => getPalaceFlyingSummary(palaceFlyings), [palaceFlyings]);

  // 宫位转换法（太极点转换）分析
  const keyTransforms = useMemo<PalaceTransformResult[]>(() => {
    return analyzeKeyTransforms(ziweiChart);
  }, [ziweiChart]);

  // 自化/互化/交驰分析
  const ziHuaResults = useMemo<ZiHuaResult[]>(() => {
    return detectZiHua(ziweiChart);
  }, [ziweiChart]);
  const ziHuaSummary = useMemo(() => getZiHuaSummary(ziHuaResults), [ziHuaResults]);
  const highSeverityZiHua = useMemo(() => getHighSeverityZiHua(ziHuaResults), [ziHuaResults]);

  // 紫微六亲分析结果（已通过 FullXMSYReport 类型声明）
  const ziweiRelatives = report.ziweiRelatives;

  // B1047b：跨系**时辰口径检查**（display-only）——八字用真太阳时、紫微用钟表时，
  //   临时辰边界时二者时支可能相差一支（见台账 B1047，P2 待产品口径确认）。
  const hourBasisCheck = useMemo(() => {
    const baziHourZhi = report.baziChart?.hour?.zhi;
    const ziweiHourIdx = (ziweiChart as { hour?: number } | undefined)?.hour;
    return checkHourBasis(baziHourZhi, ziweiHourIdx);
  }, [report, ziweiChart]);

  // 折叠状态
  const [relativesOpen, setRelativesOpen] = useState(false);
  const [classicsOpen, setClassicsOpen] = useState(false);
  /** B4575：骨髓赋真实盘 179 条，折叠态只列前 8 —— 必须能展开看全 */
  const [gusuiExpanded, setGusuiExpanded] = useState(false);
  /** B4587：小限全表（100 岁）——面板原先只给"当前一岁"，导出只给前 12 */
  const [xiaoxianAll, setXiaoxianAll] = useState(false);

  // 从全局格局中筛选紫微相关的
  // B2464：增补 report.ziweiPatterns（detectPatterns 全集管线，含《全书》第616篇新格局）——
  // 此前 DetectedPattern[] 无紫微面板消费口（引擎算了用户看不到，b1641 同型缺口）
  const ziweiPatterns = useMemo(() => {
    const fromRules = (report.activePatterns || []).filter(
      (p) => p.ruleId.includes("ziwei") || p.ruleId.includes("ZW") || p.ruleName.includes("紫微"),
    );
    const ZIWEI_LEVEL_TAG: Record<string, string> = {
      superior: "上格", middle: "中格", inferior: "下格", special: "特殊",
    };
    const fromDetected = (report.ziweiPatterns || []).map((d) => ({
      ruleId: `ziwei-detected:${d.name}`,
      ruleName: `${d.name}（${ZIWEI_LEVEL_TAG[d.level] ?? "格"}）`,
      isPure: !d.broken,
      evidence: `${formatRuleVerdict(d.interpretation)}${d.broken && d.breakReason ? `（${formatRuleVerdict(d.breakReason)}）` : ""}` +
        // B2563：救应详情（《斗数宣微》破格救应，rescueInfo 引擎产此前 UI 零消费——⑥缺口）
        (d.rescued && d.rescueInfo
          ? `｜救应：${d.rescueInfo.rescueName}（${d.rescueInfo.rescuedStars.join("、") || "无"}）——${d.rescueInfo.rescueEffect}`
          : "") +
        // B2563：影响领域标注
        (d.affectedDomains && d.affectedDomains.length > 0 ? `｜应事：${d.affectedDomains.join("、")}` : ""),
    }));
    return [...fromRules, ...fromDetected].sort(
      (a, b) => Number(b.isPure) - Number(a.isPure),
    );
  }, [report]);

  // 古籍条文证据链（W5.2）：netAdjustment ±20 在下方组装层折入显示总分；ziwei_scoring 引擎层不接线防 chunk 循环 TDZ

  // 当前大限宫位
  const currentDaxian = currentDaxianPalace >= 0 ? palaces[currentDaxianPalace] : null;
  const currentDaxianScore =
    currentDaxianPalace >= 0 ? palaceScores[currentDaxianPalace] : null;

  /**
   * B4484 —— **夹照分析此前只在导出区可见**（`ZiweiQizhengSection`），交互面板里看不到。
   * 《全书》命垣总纲明说「正照不如拱照，合照不如夹」，这是紫微**论证**里权重最高的一层；
   * 引擎已无条件产出 12 宫（B4473），这里把**命宫**那一条显示出来（无数据时明说，不编造）。
   */
  const mingJiazhao = useMemo(() => {
    const list = (report.ziweiJiazhao ?? []) as Array<{
      palace?: string;
      frontPalace?: { name?: string; mainStars?: string[] };
      backPalace?: { name?: string; mainStars?: string[] };
      jiazhaoEffect?: { score?: number };
      sanfangEffect?: { score?: number };
      dominant?: string;
      summary?: string;
    }>;
    return list.find((j) => j.palace === '命宫') ?? null;
  }, [report]);

  return (
    <div className="flex flex-col gap-4">
      {/* 顶部标题栏 */}
      <div className="flex items-center justify-between border-b border-[#1a1a3e] pb-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-400" />
            紫微斗数命盘
            <span className={`text-[11px] px-1.5 py-0.5 rounded border font-bold ${
              currentMode === "feixing"
                ? "text-violet-400 border-violet-800/40 bg-violet-950/30"
                : currentMode === "sanhe"
                ? "text-emerald-400 border-emerald-800/40 bg-emerald-950/30"
                : "text-sky-400 border-sky-800/40 bg-sky-950/30"
            }`}>
              {modeConfig.label}
            </span>
            {/* B519：四化版本诚实标注（北派/中州派/钦天门，庚干等四化星有版本差异） */}
            <span className="text-[11px] px-1.5 py-0.5 rounded border font-bold text-slate-400 border-slate-700/60 bg-slate-900/40">
              {ziweiChart.sihuaVersion === "zhongzhou" ? "四化·中州派" : ziweiChart.sihuaVersion === "qintian" ? "四化·钦天门" : "四化·北派"}
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            命盘综合分 {chartScore ?? overall.totalScore} · 五行局 {ziweiChart.wuxingJu} · {ziweiChart.nayin}
          </p>
          {/*
            B4516 —— **综合分的构成**（用户"论证不够"的紫微侧）：
            `overallBase.weightedScores` 早就算好（命30/身15/财15/官15/其他25），此前**只显示总分**。
            纯展示，不改任何评分。
          */}
          {overallBase?.weightedScores?.length ? (
            <div data-testid="ziwei_score_breakdown" className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500 font-mono">
              {overallBase.weightedScores.map((w) => (
                <span key={w.name}>
                  {w.name} {Math.round(w.score)}×{Math.round(w.weight * 100)}%
                  <span className="text-slate-600"> = {Math.round(w.contribution)}</span>
                </span>
              ))}
            </div>
          ) : null}
          {/* B937 显示补建：排盘输入索引（birthLunarMonth/birthHourIdx/birthYearZhiIndex）
              此前算了不显示——此处转为用户可读的排盘依据（农历月·时辰·年支），便于核验
              斗君/大限起例的输入前提。 */}
          {(ziweiChart.birthLunarMonth !== undefined
            || ziweiChart.birthHourIdx !== undefined
            || ziweiChart.birthYearZhiIndex !== undefined
            || ziweiChart.leapMonthStrategy !== undefined) && (
            <p className="text-[11px] text-slate-600 mt-0.5 font-mono">
              排盘参数：
              {ziweiChart.birthLunarMonth !== undefined ? `农历${ziweiChart.birthLunarMonth}月` : ''}
              {ziweiChart.birthHourIdx !== undefined ? ` · ${BRANCHES[ziweiChart.birthHourIdx] ?? '?'}时` : ''}
              {ziweiChart.birthYearZhiIndex !== undefined ? ` · 年支${BRANCHES[ziweiChart.birthYearZhiIndex] ?? '?'}` : ''}
              {ziweiChart.yearGanzhi ? ` · ${ziweiChart.yearGanzhi}年` : ''}
              {/* B5677：年界/历法/干支来源透明化（公历年不能冒充农历年） */}
              {ziweiChart.yearBasis
                ? ` · 历法：${ziweiChart.yearBasis.calendar === 'gregorian' ? '公历' : '农历'}`
                  + `，年界：${ziweiChart.yearBasis.boundary === 'lichun' ? '立春' : '农历新年'}`
                  + `，干支来源：${ziweiChart.yearBasis.source === 'explicit-ganzhi' ? '显式' : ziweiChart.yearBasis.source === 'derived-from-lunar-year' ? '农历年推导' : '公历年近似（应显式声明）'}`
                : ''}
              {/* B960：闰月策略透明化（本命/大限/流年/流月全链同策略） */}
              {ziweiChart.leapMonthStrategy
                ? ` · 闰月：${ziweiChart.leapMonthStrategy === 'next' ? '整月归下月（三合派）'
                  : ziweiChart.leapMonthStrategy === 'split' ? '15日界归上下月（中州派）'
                  : '15日界（飞星派）'}` : ''}
            </p>
          )}
        </div>
        <button
          onClick={onJumpToVerification}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#2a2a4e] bg-[#1a1a2e] hover:bg-[#222244] transition-colors text-[11px] text-slate-300 cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          关联验证
        </button>
      </div>

      {/* Tab页切换 */}
      <div className="flex gap-1 mb-1">
        <button onClick={() => setActiveTab("overview")}
          className={`text-[10px] px-2.5 py-1 rounded border cursor-pointer transition-colors ${
            activeTab === "overview"
              ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
              : "border-slate-700 text-slate-500 hover:text-slate-300"
          }`}>
          命盘概览
        </button>
        <button onClick={() => setActiveTab("dayun")}
          className={`text-[10px] px-2.5 py-1 rounded border cursor-pointer transition-colors ${
            activeTab === "dayun"
              ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
              : "border-slate-700 text-slate-500 hover:text-slate-300"
          }`}>
          大运分析
        </button>
        <button onClick={() => setActiveTab("liunian")}
          className={`text-[10px] px-2.5 py-1 rounded border cursor-pointer transition-colors ${
            activeTab === "liunian"
              ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
              : "border-slate-700 text-slate-500 hover:text-slate-300"
          }`}>
          流年分析
        </button>
        <button onClick={() => setActiveTab("events")}
          className={`text-[10px] px-2.5 py-1 rounded border cursor-pointer transition-colors ${
            activeTab === "events"
              ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
              : "border-slate-700 text-slate-500 hover:text-slate-300"
          }`}>
          事件时间轴
        </button>
      </div>

      {/* 大运分析Tab */}
      {activeTab === "dayun" && (
        <ZiweiDayunTab ziweiChart={ziweiChart} currentAge={currentAge} />
      )}

      {/* 流年分析Tab */}
      {activeTab === "liunian" && (
        <ZiweiLiunianTab ziweiChart={ziweiChart} currentAge={currentAge} />
      )}

      {/* 事件时间轴Tab（B3003：lazy 拆事件链 ~7MB 出首开闭包） */}
      {activeTab === "events" && (
        <Suspense fallback={<div className="p-6 text-sm text-slate-400">事件时间轴加载中…</div>}>
          <ZiweiEventTab ziweiChart={ziweiChart} currentAge={currentAge} report={report} />
        </Suspense>
      )}

      {/* 命盘概览Tab内容 */}
      {activeTab === "overview" && (
      <>



      {/* 紫微盘面SVG */}
      <div className="w-full">
        <ZiweiChartSVG
          chartData={ziweiChart}
          currentAge={currentAge}
        />
      </div>

      {/*
        B4502 —— 引擎早就算好、前端此前**一个都没读**的四块（`audit:nested-fields` 实测 16 个键无读者）：
        流年/流月叠宫（本命→大限→流年三层 + 合并星曜）、流曜落宫、三组十二神落宫、借星安宫。
        用户反馈"紫微展示不够"，指的就是这些"盘面之外但已经在报告里的结论"。
      */}
      <ZiweiTransitOverlayCard transit={report.ziweiTransit as never} palaces={palaces} />
      <ZiweiTwelveGodCard transit={report.ziweiTransit as unknown as Record<string, unknown>} palaces={palaces} />
      <ZiweiBorrowStarCard borrow={(ziweiChart as unknown as { borrowStarResult?: unknown }).borrowStarResult} />

      {/* B1047b：时辰口径提示（仅在不一致时告警） */}
      {hourBasisCheck && !hourBasisCheck.consistent && (
        <div className="mx-2 rounded-md border border-amber-500/30 bg-amber-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-amber-300">
          {hourBasisCheck.message}
        </div>
      )}

      {/* 命主星/身主星信息 */}
      {(ziweiChart.mingzhuStar || ziweiChart.shenzhuStar) && (
        <div className="flex items-center gap-3 px-2 text-[11px]">
          <span className="text-slate-500">命主星：</span>
          <span className="font-bold text-amber-400">{ziweiChart.mingzhuStar ?? '未判定'}</span>
          <span className="text-slate-500 ml-2">身主星：</span>
          <span className="font-bold text-sky-400">{ziweiChart.shenzhuStar ?? '未判定'}</span>
        </div>
      )}

      {/* 格局识别列表 */}
      <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
        <h4 className="text-xs font-bold text-slate-300 mb-3 flex items-center gap-1.5">
          <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
          格局识别
        </h4>
        {/* B4613：清单锚点（此前面板侧无 testid，三面清单只能留空） */}
        <div data-testid="ziwei_patterns" className="contents" />
        {ziweiPatterns.length > 0 ? (
          <div className="flex flex-col gap-2">
            {ziweiPatterns.map((p, i) => (
              <div
                key={i}
                className={`rounded-lg border p-2.5 flex items-start gap-2 ${
                  p.isPure
                    ? "border-emerald-800/40 bg-emerald-950/20"
                    : "border-slate-800 bg-slate-900/30"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                    p.isPure ? "bg-emerald-400" : "bg-slate-600"
                  }`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-200">{p.ruleName}</span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded border ${
                        p.isPure
                          ? "text-emerald-400 border-emerald-800/40 bg-emerald-950/30"
                          : "text-slate-500 border-slate-700 bg-slate-800/30"
                      }`}
                    >
                      {p.isPure ? "成格" : "破格"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                    {p.evidence}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-slate-500 italic">
            暂未匹配到紫微专属格局，查看全局格局请转至验证面板
          </p>
        )}
        </CardContent>
      </Card>

      {/* B4484：夹照（前后两宫）——《全书》「合照不如夹」，此前只在导出区可见 */}
      <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-slate-300 mb-1 flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5 text-amber-400" />
            夹照（前后两宫）
            <span className="text-[11px] font-normal text-slate-500">《全书》：正照不如拱照，合照不如夹</span>
          </h4>
          {mingJiazhao ? (
            <div className="flex flex-col gap-1" data-testid="ziwei_jiazhao">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                <span className="text-slate-500">命宫受夹：</span>
                <span className="font-bold text-sky-400">{mingJiazhao.frontPalace?.name ?? '未知'}宫</span>
                <span className="text-slate-600">／</span>
                <span className="font-bold text-sky-400">{mingJiazhao.backPalace?.name ?? '未知'}宫</span>
                <span className="text-slate-500 ml-2">夹照分：</span>
                <span className="font-mono">{mingJiazhao.jiazhaoEffect?.score ?? '—'}</span>
                <span className="text-slate-500">三方分：</span>
                <span className="font-mono">{mingJiazhao.sanfangEffect?.score ?? '—'}</span>
                {mingJiazhao.dominant && (
                  <span className="text-[11px] px-1.5 py-0.5 rounded border border-slate-700 bg-slate-800/40 text-slate-400">
                    {mingJiazhao.dominant === 'jiazhao' ? '以夹照为主' : mingJiazhao.dominant === 'sanfang' ? '以三方为主' : '夹照三方相当'}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {String(mingJiazhao.summary ?? '').slice(0, 140)}
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 italic" data-testid="ziwei_jiazhao_missing">
              本次报告未包含夹照分析（旧报告或引擎未产出）——重新排盘可得
            </p>
          )}
        </CardContent>
      </Card>

      {/* 古籍依据 */}
      {classicResult.evidences.length > 0 && (
        <Card size="sm" className="bg-white/[0.02] ring-white/[0.06]">
          <CardContent className="flex flex-col gap-2">
          <ClassicEvidenceSection
            evidences={classicResult.evidences}
            title="古籍依据（赋文条文）"
            netAdjustment={classicResult.netAdjustment}
          />
          </CardContent>
        </Card>
      )}

      {/* 当前大限详批 */}
      {currentDaxian && currentDaxianScore && (
        <div data-testid="ziwei_dayun_current" className="contents" />
      )}
      {currentDaxian && currentDaxianScore && (
        <Card size="sm" className="bg-amber-400/[0.03] ring-amber-400/15">
          <CardContent className="flex flex-col gap-2">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              当前大限 · {currentDaxian.name}宫 ({currentDaxian.dizhi})
            </h4>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                LEVEL_STYLES[scoreToLevel(currentDaxianScore.finalScore)] || ""
              }`}
            >
              {currentDaxianScore.finalScore} · {scoreToLevel(currentDaxianScore.finalScore)}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {currentDaxian.mainStars.map((s) => (
              <span
                key={s}
                className="text-[11px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded"
              >
                {s}
              </span>
            ))}
            {currentDaxian.sihua.map((s) => (
              <span
                key={s}
                className="text-[11px] font-bold bg-violet-500/10 border border-violet-500/30 text-violet-300 px-1.5 py-0.5 rounded"
              >
                {s}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {DOMAIN_HINTS[currentDaxian.name] || currentDaxian.name}。主星{currentDaxian.mainStars.join("、") || "空宫"}
            {currentDaxian.brightness && currentDaxian.brightness !== "空宫" && `（${currentDaxian.brightness}）`}。
          </p>
          </CardContent>
        </Card>
      )}

      {/* 小限展示区域 */}
      {currentAge != null && (() => {
        const xiaoxian = getCurrentXiaoxian(ziweiChart, currentAge);
        if (!xiaoxian || xiaoxian.palaceIndex < 0) return null;
        const xPalace = ziweiChart.palaces[xiaoxian.palaceIndex];
        if (!xPalace) return null;
        return (
          <Card size="sm" className="bg-violet-400/[0.03] ring-violet-400/15">
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between mb-2" data-testid="ziwei_xiaoxian">
              <h4 className="text-xs font-bold text-violet-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                当前小限 · {xiaoxian.palaceName}宫 ({xPalace.dizhi})
              </h4>
              <span className="text-[11px] text-slate-500 font-mono">虚岁{currentAge}岁</span>
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {xiaoxian.mainStars.map((s) => (
                <span key={s} className="text-[11px] font-bold bg-violet-500/10 border border-violet-500/30 text-violet-300 px-1.5 py-0.5 rounded">
                  {s}
                </span>
              ))}
              <StarChipsRow list={xiaoxian.auxStars} cap={3} tone="sky" testId="ziwei_xiaoxian_aux_more" />
              <StarChipsRow list={xiaoxian.evilStars} cap={2} tone="rose" testId="ziwei_xiaoxian_evil_more" />
              {xPalace.sihua.map((s) => (
                <span key={s} className="text-[11px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded">
                  {s}
                </span>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">{xiaoxian.reading}</p>
            {/* B4587：小限全表（100 岁）—— 折叠态列前 12，展开给全量（导出侧只导前 12） */}
            {(() => {
              const xs = (report as unknown as { ziweiXiaoxian?: Record<string, { age?: number; palaceName?: string; mainStars?: string[]; evilStars?: string[] }> })?.ziweiXiaoxian;
              if (!xs) return null;
              const rows = Object.values(xs).filter((x) => typeof x?.age === 'number').sort((a, b) => (a.age ?? 0) - (b.age ?? 0));
              if (!rows.length) return null;
              const v = visibleReadings(rows, xiaoxianAll, 12);
              return (
                <div className="mt-2 pt-2 border-t border-violet-900/30" data-testid="ziwei_xiaoxian_all">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] text-violet-400 font-semibold">小限全表（虚岁 1–{rows.length}）</span>
                    <span className="text-[11px] text-slate-500">{v.note}</span>
                    <button
                      type="button"
                      onClick={() => setXiaoxianAll(!xiaoxianAll)}
                      className="ml-auto text-[11px] text-violet-300 hover:text-violet-200 underline underline-offset-2"
                    >
                      {xiaoxianAll ? '收起' : '展开全部'}
                    </button>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {v.list.map((x) => (
                      <div key={x.age} className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-slate-500 w-8 shrink-0">{(x.age ?? 0)}岁</span>
                        <span className="text-violet-300 w-12 shrink-0">{x.palaceName ?? '—'}宫</span>
                        <span className="text-slate-400 truncate">{(x.mainStars ?? []).join('、') || '空宫'}</span>
                        {(x.evilStars ?? []).length > 0 && (
                          <span className="text-rose-400/80 truncate">煞：{(x.evilStars ?? []).join('、')}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            {/* 小限与大限叠加影响 */}
            {currentDaxian && (
              <div className="mt-2 pt-2 border-t border-violet-900/30">
                <div className="text-[11px] text-violet-400 font-semibold mb-1">小限与大限叠加</div>
                <div className="text-[10px] text-slate-400 leading-relaxed">
                  小限行{xiaoxian.palaceName}宫，大限行{currentDaxian.name}宫。
                  {xiaoxian.palaceIndex === currentDaxianPalace
                    ? "小限与大限同宫，力量叠加，运势显著增强。"
                    : "小限与大限不同宫，需综合两宫星曜判断。"}
                </div>
              </div>
            )}
          </CardContent>
          </Card>
        );
      })()}

      {/* 飞星四化综合（深度模式；B1060：按 B952 P2 收尾——与其余四块一致按 modeConfig 门控，
          飞星派专属层不在三合/ sihua 模式显示，与引擎 runner 门控口径对齐） */}
      {isDeep && modeConfig.useFlyingStar && flyingStarResult && (
        <Card size="sm" className="bg-purple-400/[0.04] ring-purple-400/20">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-violet-400 mb-3 flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5" />
            飞星四化分析
          </h4>

          {/* 本命飞星 */}
          <div className="mb-3">
            <div className="text-[11px] font-bold text-violet-300 mb-1">
              {flyingStarResult.natal.sourceLabel}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(["化禄", "化权", "化科", "化忌"] as SihuaType[]).map((hua) => {
                const entry = flyingStarResult.natal.palaceMap[hua];
                if (entry.palace < 0) return null;
                const colorMap: Record<string, string> = {
                  "化禄": "#2ECC71", "化权": "#3498DB", "化科": "#9B59B6", "化忌": "#E74C3C",
                };
                return (
                  <div key={hua} className="text-[10px] font-mono flex items-center gap-1">
                    <span className="font-bold" style={{ color: colorMap[hua] }}>{hua}</span>
                    <span className="text-slate-400">（{entry.star}）</span>
                    <span className="text-slate-300">→ {entry.palaceName}宫</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 大限飞星 */}
          {flyingStarResult.daxian && (
            <div className="mb-3">
              <div className="text-[11px] font-bold text-amber-300 mb-1">
                {flyingStarResult.daxian.sourceLabel}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(["化禄", "化权", "化科", "化忌"] as SihuaType[]).map((hua) => {
                  const entry = flyingStarResult.daxian!.palaceMap[hua];
                  if (entry.palace < 0) return null;
                  const colorMap: Record<string, string> = {
                    "化禄": "#2ECC71", "化权": "#3498DB", "化科": "#9B59B6", "化忌": "#E74C3C",
                  };
                  return (
                    <div key={hua} className="text-[10px] font-mono flex items-center gap-1">
                      <span className="font-bold" style={{ color: colorMap[hua] }}>{hua}</span>
                      <span className="text-slate-400">（{entry.star}）</span>
                      <span className="text-slate-300">→ {entry.palaceName}宫</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 交互关系 */}
          {flyingStarResult.interactions.length > 0 && (
            <div className="mt-2 pt-2 border-t border-violet-900/30">
              <div className="text-[11px] font-bold text-violet-300 mb-1">飞星交互</div>
              {flyingStarResult.interactions.map((inter, i) => (
                <div key={i} className="text-[10px] mb-1 flex items-start gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${
                    inter.effect === "auspicious" ? "bg-emerald-400" :
                    inter.effect === "inauspicious" ? "bg-red-400" : "bg-slate-500"
                  }`} />
                  <span className="text-slate-300">{inter.description}</span>
                </div>
              ))}
            </div>
          )}

          {/* 综合摘要 */}
          <div className="mt-2 text-[10px] text-slate-400 italic">
            {flyingStarResult.summary}
          </div>
          </CardContent>
        </Card>
      )}

      {/* 深度分析视图切换 */}
      {isDeep && (
        <div className="flex gap-1 mb-2">
          <button onClick={() => setViewMode("chart")}
            className={`text-[10px] px-2 py-0.5 rounded border ${
              viewMode === "chart"
                ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
                : "border-slate-700 text-slate-500"
            }`}>
            图形
          </button>
          <button onClick={() => setViewMode("text")}
            className={`text-[10px] px-2 py-0.5 rounded border ${
              viewMode === "text"
                ? "border-amber-500/40 text-amber-400 bg-amber-950/30"
                : "border-slate-700 text-slate-500"
            }`}>
            文本
          </button>
        </div>
      )}

      {/* 排盘深析网格：先天/后天 + 自化/互化/交驰 并排，宫位飞化互涉 xl 整行紧随（用户要求三卡同区） */}
      {isDeep && (modeConfig.usePalaceFlying || modeConfig.useZiHua) && (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">

      {/* 先天/后天对比分析（深度模式） */}
      {isDeep && (
        <Card size="sm" className="bg-orange-400/[0.03] ring-orange-400/15">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-amber-400 mb-3 flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5" />
            先天/后天对比分析
          </h4>
          {viewMode === "chart" ? (
            <ZiweiXiantianHoutianCompare comparison={xiantianHoutian} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="rounded-lg border border-amber-800/30 bg-amber-950/20 p-2.5">
                  <div className="text-[10px] font-bold text-amber-300 mb-1">命宫（先天）</div>
                  <div className="text-[10px] text-slate-400">
                    {xiantianHoutian.minggongPalace.name} · {xiantianHoutian.minggongPalace.dizhi}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {xiantianHoutian.minggongPalace.mainStars.map((s) => (
                      <span key={s} className="text-[11px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded">{s}</span>
                    ))}
                  </div>
                  <div className="text-[10px] text-amber-400 font-mono mt-1">{xiantianHoutian.score.xiantian}分</div>
                </div>
                <div className="rounded-lg border border-sky-800/30 bg-sky-950/20 p-2.5">
                  <div className="text-[10px] font-bold text-sky-300 mb-1">身宫（后天）</div>
                  <div className="text-[10px] text-slate-400">
                    {xiantianHoutian.shengongPalace.name} · {xiantianHoutian.shengongPalace.dizhi}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {xiantianHoutian.shengongPalace.mainStars.map((s) => (
                      <span key={s} className="text-[11px] font-bold bg-sky-500/10 border border-sky-500/30 text-sky-300 px-1.5 py-0.5 rounded">{s}</span>
                    ))}
                  </div>
                  <div className="text-[10px] text-sky-400 font-mono mt-1">{xiantianHoutian.score.houtian}分</div>
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="text-[10px] text-slate-400 leading-relaxed">
                  <span className="text-amber-400 font-semibold">先天：</span>{xiantianHoutian.analysis.innateTalents}
                </div>
                <div className="text-[10px] text-slate-400 leading-relaxed">
                  <span className="text-sky-400 font-semibold">后天：</span>{xiantianHoutian.analysis.acquiredDevelopment}
                </div>
                <div className="text-[10px] text-slate-400 leading-relaxed">
                  <span className="text-violet-400 font-semibold">平衡：</span>{xiantianHoutian.analysis.balance}
                </div>
                <div className="text-[10px] text-slate-400 leading-relaxed">
                  <span className="text-emerald-400 font-semibold">建议：</span>{xiantianHoutian.analysis.advice}
                </div>
                <div className="flex gap-3 mt-1">
                  <span className="text-[10px] text-slate-500 font-mono">平衡度 <span className="text-amber-400 font-bold">{xiantianHoutian.score.balance}</span>/100</span>
                </div>
              </div>
            </>
          )}
          </CardContent>
        </Card>
      )}

      {/* 自化/互化/交驰分析（深度模式，飞星盘/四化盘） */}
      {isDeep && modeConfig.useZiHua && ziHuaResults.length > 0 && (
        <Card size="sm" className="bg-red-400/[0.04] ring-red-400/20">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-rose-400 mb-3 flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5" />
            自化/互化/交驰判定
          </h4>
          {viewMode === "chart" ? (
            <ZiweiZihuaDiagram results={ziHuaResults} />
          ) : (
            <>
              {/* 高严重度警告 */}
              {highSeverityZiHua.length > 0 && (
                <div className="mb-3 rounded-lg border border-rose-800/40 bg-rose-950/20 p-2.5">
                  <div className="text-[10px] font-bold text-rose-400 mb-1">⚠ 高影响自化</div>
                  {highSeverityZiHua.map((r, i) => (
                    <div key={i} className="text-[10px] text-rose-300 mb-1">
                      <span className="font-bold">{r.type}</span>
                      <span className="text-slate-400 ml-1">（{r.star}）</span>
                      <span className="text-slate-300 ml-1">— {r.effect}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* 自化列表 */}
              <div className="flex flex-col gap-1.5">
                {ziHuaResults.filter((r) => r.type.startsWith("自化")).map((r, i) => (
                  <div key={i} className="text-[10px] flex items-start gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${
                      r.auspicious === "inauspicious" ? "bg-rose-400" :
                      r.auspicious === "auspicious" ? "bg-emerald-400" : "bg-slate-500"
                    }`} />
                    <div>
                      <span className="font-bold text-slate-200">{r.type}</span>
                      <span className="text-slate-500 ml-1">（{r.palace}·{r.star}）</span>
                      <span className="text-slate-400 ml-1">{r.effect.split("：")[1] || r.effect}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* 互化列表 */}
              {ziHuaResults.filter((r) => r.type.startsWith("互化")).length > 0 && (
                <div className="mt-2 pt-2 border-t border-rose-900/30">
                  <div className="text-[10px] font-bold text-amber-300 mb-1">互化</div>
                  {ziHuaResults.filter((r) => r.type.startsWith("互化")).map((r, i) => (
                    <div key={i} className="text-[10px] mb-1 flex items-start gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${
                        r.auspicious === "inauspicious" ? "bg-rose-400" : "bg-emerald-400"
                      }`} />
                      <span className="text-slate-300">{r.effect}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* 交驰列表 */}
              {ziHuaResults.filter((r) => r.type.startsWith("交驰")).length > 0 && (
                <div className="mt-2 pt-2 border-t border-rose-900/30">
                  <div className="text-[10px] font-bold text-violet-300 mb-1">交驰</div>
                  {ziHuaResults.filter((r) => r.type.startsWith("交驰")).map((r, i) => (
                    <div key={i} className="text-[10px] mb-1 flex items-start gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full mt-1 shrink-0 ${
                        r.auspicious === "inauspicious" ? "bg-rose-400" : "bg-violet-400"
                      }`} />
                      <span className="text-slate-300">{r.effect}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-2 pt-2 border-t border-rose-900/30 text-[10px] text-slate-400 italic">
                {ziHuaSummary}
              </div>
            </>
          )}
          </CardContent>
        </Card>
      )}

      {/* 宫位飞化互涉（深度模式，飞星盘专有）——上移并入排盘深析网格（xl 占整行，紧随先天/后天、自化/互化/交驰） */}
      {isDeep && modeConfig.usePalaceFlying && keyFlyings.length > 0 && (
        <Card size="sm" className="xl:col-span-2 bg-violet-400/[0.04] ring-violet-400/20">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-violet-400 mb-3 flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5" />
            宫位飞化互涉
          </h4>
          {viewMode === "chart" ? (
            <ZiweiFlyingNetwork
              interactions={palaceFlyings}
              keyFlyings={keyFlyings}
              summary={flyingSummary}
            />
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {/* B4800：飞星引动只列前 8 条 —— 超出必须写出总数（B4571 同一口径） */}
                {keyFlyings.slice(0, 8).map((inter, i) => (
                  <div
                    key={i}
                    className={`rounded-lg border p-2.5 ${
                      inter.netEffect === "positive"
                        ? "border-emerald-800/40 bg-emerald-950/20"
                        : inter.netEffect === "negative"
                        ? "border-rose-800/40 bg-rose-950/20"
                        : "border-slate-800 bg-slate-900/30"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold text-slate-200">
                        {inter.palaceA} → {inter.palaceB}
                      </span>
                      <span className={`text-[11px] px-1.5 py-0.5 rounded border ${
                        inter.netEffect === "positive"
                          ? "text-emerald-400 border-emerald-800/40"
                          : inter.netEffect === "negative"
                          ? "text-rose-400 border-rose-800/40"
                          : "text-slate-400 border-slate-700"
                      }`}>
                        {inter.netEffect === "positive" ? "吉" : inter.netEffect === "negative" ? "凶" : "平"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-1">
                      {inter.flyings.map((f, j) => {
                        const colorMap: Record<string, string> = {
                          "禄": "#2ECC71", "权": "#3498DB", "科": "#9B59B6", "忌": "#E74C3C",
                        };
                        return (
                          <span key={j} className="text-[11px] font-mono px-1.5 py-0.5 rounded border" style={{ borderColor: `${colorMap[f.huaType]}40`, color: colorMap[f.huaType] }}>
                            化{f.huaType}({f.star})
                          </span>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-relaxed">{inter.analysis}</p>
                  </div>
                ))}
                {keyFlyings.length > 8 && (
                  <div className="text-[10px] text-slate-500 italic" data-testid="ziwei_key_flyings_more">
                    …共 {keyFlyings.length} 对，已列前 8 对
                  </div>
                )}
              </div>
              <div className="mt-2 pt-2 border-t border-violet-900/30 text-[10px] text-slate-400 italic">
                {flyingSummary}
              </div>
            </>
          )}
          </CardContent>
        </Card>
      )}
      </div>
      )}
      {/* grid 收尾：先天/后天 + 自化/互化/交驰 + 宫位飞化互涉（xl 整行）排盘深析网格完成 */}

      {/* 宫位转换法·太极点分析（深度模式，飞星盘专有） */}
      {isDeep && modeConfig.usePalaceTransform && keyTransforms.length > 0 && (
        <Card size="sm" className="bg-sky-400/[0.04] ring-sky-400/20">
        <CardContent className="flex flex-col gap-2">
          <h4 className="text-xs font-bold text-sky-400 mb-3 flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5" />
            宫位转换法·太极点分析
          </h4>
          <div className="flex flex-col gap-3">
            {keyTransforms.slice(1, 5).map((tr, ti) => (
              <div
                key={ti}
                className="rounded-lg border border-sky-800/30 bg-sky-950/20 p-2.5"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-sky-300">
                    以{tr.newTaiJi}为太极点
                  </span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded border border-sky-800/40 text-sky-400 bg-sky-950/30">
                    {tr.focusDomain}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  {tr.transformedPalaces.slice(0, 4).map((tp, pi) => (
                    <div key={pi} className="text-[10px] flex items-start gap-1">
                      <span className="text-sky-400 font-bold shrink-0 min-w-[80px]">{tp.palaceName}</span>
                      <span className="text-slate-400">
                        {tp.stars.length > 0 ? tp.stars.join("、") : "空宫"}
                        {tp.brightness && tp.brightness !== "空宫" && `(${tp.brightness})`}
                      </span>
                    </div>
                  ))}
                  {/* B4800：流年四化落宫同理 */}
                  {tr.transformedPalaces.length > 4 && (
                    <div className="text-[11px] text-slate-500 italic" data-testid="ziwei_zihua_palaces_more">
                      …共 {tr.transformedPalaces.length} 宫，已列前 4 宫
                    </div>
                  )}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 italic">{tr.summary}</div>
              </div>
            ))}
          </div>
          </CardContent>
        </Card>
      )}

      {/* 紫微六亲分析（折叠面板） */}
      {ziweiRelatives && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{
            backgroundColor: "rgba(46,204,113,0.03)",
            borderColor: "rgba(46,204,113,0.15)",
          }}
        >
          <button
            onClick={() => setRelativesOpen(!relativesOpen)}
            className="w-full flex items-center justify-between p-4 cursor-pointer hover:bg-white/[0.02] transition-colors"
          >
            <h4 className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              紫微六亲分析
            </h4>
            {relativesOpen
              ? <ChevronDown className="w-4 h-4 text-emerald-400" />
              : <ChevronRight className="w-4 h-4 text-emerald-400" />}
          </button>
          {relativesOpen && (
            <div className="px-4 pb-4 flex flex-col gap-2">
              {([
                { label: "父亲", data: ziweiRelatives.father },
                { label: "母亲", data: ziweiRelatives.mother },
                { label: "配偶", data: ziweiRelatives.spouse },
                { label: "子女", data: ziweiRelatives.children },
                { label: "兄弟姐妹", data: ziweiRelatives.siblings },
              ] as const).map((item, i) => (
                <div key={i} className="rounded-lg border border-emerald-800/30 bg-emerald-950/20 p-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-bold text-emerald-300">{item.label}</span>
                    <span className="text-[11px] font-mono text-emerald-400">{item.data.score}分</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mb-0.5">
                    主星：<span className="text-emerald-300 font-bold">{item.data.mainStar}</span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">{item.data.analysis}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 古籍断语：骨髓赋 + 太微赋（折叠面板） */}
      {(report.ziweiGusuiReadings || report.taiweiReadings || report.ziweiSanqiNotes || report.ziweiCareerNotes || report.ziweiGukeZaboNotes || report.ziweiXiaoshiNotes || report.ziweiBaiziNotes || report.ziweiNvmingGusui || report.ziweiNanmingJue) && (
        <div
          className="rounded-xl border overflow-hidden"
          style={{
            backgroundColor: "rgba(255,165,0,0.03)",
            borderColor: "rgba(255,165,0,0.15)",
          }}
        >
          <button
            onClick={() => setClassicsOpen(!classicsOpen)}
            className="w-full flex items-center justify-between p-4 cursor-pointer hover:bg-white/[0.02] transition-colors"
          >
            <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              古籍断语（骨髓赋 / 太微赋）
            </h4>
            {classicsOpen
              ? <ChevronDown className="w-4 h-4 text-amber-400" />
              : <ChevronRight className="w-4 h-4 text-amber-400" />}
          </button>
          {classicsOpen && (
            <div className="px-4 pb-4 flex flex-col gap-3">
              {/* 骨髓赋断语 */}
              {report.ziweiGusuiReadings && report.ziweiGusuiReadings.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-amber-300 mb-1.5">骨髓赋</div>
                  <div className="flex flex-col gap-1.5">
                    {visibleReadings(report.ziweiGusuiReadings, gusuiExpanded, 8).list.map((r: any, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-amber-400" />
                        <span>
                          {r.reading || r.text || r.modernInterpretation || r.originalText || '本次未产出'}
                          {r.originalText && (r.reading || r.text || r.modernInterpretation) && (
                            <span className="text-slate-600">（原文：{r.originalText}）</span>
                          )}
                        </span>
                      </div>
                    ))}
                    {visibleReadings(report.ziweiGusuiReadings, gusuiExpanded, 8).canExpand && (
                      <div className="flex items-center gap-2 mt-0.5" data-testid="ziwei_gusui_expand">
                        <span className="text-[11px] text-slate-500">
                          {visibleReadings(report.ziweiGusuiReadings, gusuiExpanded, 8).note}
                        </span>
                        <button
                          type="button"
                          onClick={() => setGusuiExpanded(!gusuiExpanded)}
                          className="text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-2"
                        >
                          {gusuiExpanded ? '收起' : '展开全部'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
              {/* 太微赋断语 */}
              {report.taiweiReadings && report.taiweiReadings.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-sky-300 mb-1.5">太微赋</div>
                  <div className="flex flex-col gap-1.5">
                    {report.taiweiReadings.slice(0, 8).map((r: any, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-sky-400" />
                        <span>
                          {r.reading || r.text || r.interpretation || r.detail || r.originalText || '本次未产出'}
                          {r.originalText && (r.reading || r.text || r.interpretation || r.detail) && (
                            <span className="text-slate-600">（原文：{r.originalText}）</span>
                          )}
                        </span>
                      </div>
                    ))}
                    {report.taiweiReadings.length > 8 && (
                      <div className="text-[11px] text-slate-600 italic">…共 {report.taiweiReadings.length} 条断语</div>
                    )}
                  </div>
                </div>
              )}
              {/* B2459：三奇禄权科 / 职业断诀 / 小失三段 / 百字千金诀（runner 产出贯通展示） */}
              {report.ziweiSanqiNotes && report.ziweiSanqiNotes.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-emerald-300 mb-1.5">三奇禄权科诸诀</div>
                  <div className="flex flex-col gap-1.5">
                    {report.ziweiSanqiNotes.slice(0, 8).map((r, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-emerald-400" />
                        <span>{r.rule}：{r.verdict}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {report.ziweiCareerNotes && report.ziweiCareerNotes.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-cyan-300 mb-1.5">职业断诀（商贾/术艺/僧道）</div>
                  <div className="flex flex-col gap-1.5">
                    {report.ziweiCareerNotes.slice(0, 8).map((r, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-cyan-400" />
                        <span>{r.career}：{r.verdict}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {report.ziweiGukeZaboNotes && report.ziweiGukeZaboNotes.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-cyan-300 mb-1.5">孤克杂断（三看/寿夭/残疾/破相）</div>
                  <div className="flex flex-col gap-1.5">
                    {report.ziweiGukeZaboNotes.slice(0, 8).map((r, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-cyan-400" />
                        <span>【{r.category}】{r.verdict}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {report.ziweiXiaoshiNotes && report.ziweiXiaoshiNotes.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-violet-300 mb-1.5">小失三段（定盘诀）</div>
                  <div className="flex flex-col gap-1.5">
                    {report.ziweiXiaoshiNotes.slice(0, 8).map((r, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-violet-400" />
                        <span>{r.duan}：{r.verdict}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {report.ziweiBaiziNotes && report.ziweiBaiziNotes.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-amber-300 mb-1.5">百字千金诀</div>
                  <div className="flex flex-col gap-1.5">
                    {report.ziweiBaiziNotes.slice(0, 11).map((r, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 bg-amber-400" />
                        <span>{r.quote}——{r.verdict}<span className="text-slate-600">（{r.evidence}）</span></span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* B2650：女命骨髓赋（性别=女时 runner 产出贯通展示，注记级古籍语境） */}
              {report.ziweiNvmingGusui && report.ziweiNvmingGusui.hits?.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-rose-300 mb-1.5">女命骨髓赋<span className="text-slate-600 font-normal">（{report.ziweiNvmingGusui.summary}）</span></div>
                  <div className="flex flex-col gap-1.5">
                    {report.ziweiNvmingGusui.hits.slice(0, 10).map((h, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${h.verdict === '吉' ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                        <span>「{h.quote}」——{h.verdict}<span className="text-slate-600">（{h.stars.join('、')}{h.stars.length ? '，' : ''}{h.where}）</span></span>
                      </div>
                    ))}
                    {report.ziweiNvmingGusui.hits.length > 10 && (
                      <div className="text-[11px] text-slate-600 italic">…共 {report.ziweiNvmingGusui.hits.length} 条赋文判定</div>
                    )}
                    <div className="text-[11px] text-slate-600 italic">古籍原文语境（明代伦理观），仅作赋文注记参考</div>
                  </div>
                </div>
              )}
              {report.ziweiNanmingJue && report.ziweiNanmingJue.hits?.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold text-amber-300 mb-1.5">男命天府诀<span className="text-slate-600 font-normal">（吉{report.ziweiNanmingJue.hits.filter(h => h.verdict === '吉').length}/凶{report.ziweiNanmingJue.hits.filter(h => h.verdict === '凶').length}）</span></div>
                  <div className="flex flex-col gap-1.5">
                    {report.ziweiNanmingJue.hits.slice(0, 10).map((h, i: number) => (
                      <div key={i} className="text-[10px] text-slate-400 leading-relaxed flex items-start gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${h.verdict === '吉' ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                        <span>「{h.quote}」——{h.verdict}<span className="text-slate-600">（{h.stars.join('、')}{h.stars.length ? '，' : ''}{h.where}）</span></span>
                      </div>
                    ))}
                    {/* B4604：男命天府诀此前**没有**截断提示（女命骨髓赋有）——同族补齐 */}
                    {report.ziweiNanmingJue.hits.length > 10 && (
                      <div className="text-[11px] text-slate-600 italic" data-testid="ziwei_nanming_more">
                        …共 {report.ziweiNanmingJue.hits.length} 条赋文判定
                      </div>
                    )}
                    <div className="text-[11px] text-slate-600 italic">《全书》天府入男命吉凶诀（注记级，古籍原文语境仅作参考）</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 十二宫逐宫 */}
      <div>
        <h4 className="text-xs font-bold text-slate-300 mb-3 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-sky-400" />
          十二宫逐宫解读
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {orderedPalaces.map((palace) => {
            const breakdown = palaceScores[palace.index];
            const level = scoreToLevel(breakdown.finalScore);
            const isMing = palace.index === mingGong;
            const isShen = palace.index === shenGong;
            const isCurrentDaxian = palace.index === currentDaxianPalace;
            const daxianInfo = daxianMap.get(palace.index);

            return (
              <div
                key={palace.index}
                className={`rounded-lg border p-3 transition-all ${
                  isCurrentDaxian ? "border-amber-500/30 shadow-lg shadow-amber-900/5" : "border-[#222244]"
                }`}
                style={{ backgroundColor: "rgba(255,255,255,0.02)" }}
              >
                <div className="flex justify-between items-start mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-200">{palace.name}宫</span>
                    <span className="text-[10px] text-slate-500 font-mono">{palace.dizhi}</span>
                    {isMing && (
                      <span className="text-[11px] font-bold text-amber-400 bg-amber-950/40 px-1 rounded">命</span>
                    )}
                    {isShen && !isMing && (
                      <span className="text-[11px] font-bold text-sky-400 bg-sky-950/40 px-1 rounded">身</span>
                    )}
                    {isCurrentDaxian && (
                      <span className="text-[11px] font-bold text-amber-400 bg-amber-950/40 px-1 rounded animate-pulse">限</span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                      LEVEL_STYLES[level] || ""
                    }`}
                  >
                    {breakdown.finalScore} · {level}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1 mb-1.5">
                  {palace.mainStars.slice(0, isDeep ? undefined : 2).map((s) => (
                    <span key={s} className="text-[11px] font-bold bg-amber-500/10 border border-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded">
                      {s}
                    </span>
                  ))}
                  {palace.auxStars.slice(0, isDeep ? undefined : 2).map((s) => (
                    <span key={s} className="text-[11px] bg-sky-500/10 border border-sky-500/30 text-sky-300 px-1.5 py-0.5 rounded">
                      {s}
                    </span>
                  ))}
                  <StarChipsRow list={palace.shaStars} cap={3} tone="rose" testId="ziwei_sha_more" />
                  {palace.sihua.map((s) => (
                    <span key={s} className="text-[11px] font-bold bg-violet-500/10 border border-violet-500/30 text-violet-300 px-1.5 py-0.5 rounded">
                      {s}
                    </span>
                  ))}
                </div>

                <p className="text-[10px] text-slate-400 leading-relaxed">
                  {DOMAIN_HINTS[palace.name] || palace.name}。主星{palace.mainStars.join("、") || "空宫"}
                  {palace.brightness && palace.brightness !== "空宫" && `（${palace.brightness}）`}。
                </p>

                {daxianInfo && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#1a1a3e] text-[10px] text-slate-500 font-mono">
                    大限：{daxianInfo.startAge}-{daxianInfo.endAge}岁
                    {isCurrentDaxian && <span className="ml-1 text-amber-400 font-bold">（当前）</span>}
                  </div>
                )}

                {/* 深度模式：飞星四化影响 */}
                {isDeep && flyingStarResult && (() => {
                  const influence = getPalaceHuaInfluence(ziweiChart, flyingStarResult, palace.index);
                  if (influence.influences.length === 0) return null;
                  return (
                    <div className="mt-1.5 pt-1.5 border-t border-[#1a1a3e]">
                      <div className="text-[11px] text-violet-400 font-semibold mb-0.5">飞星四化影响：</div>
                      {influence.influences.map((inf, i) => {
                        const colorMap: Record<string, string> = {
                          "化禄": "#2ECC71", "化权": "#3498DB", "化科": "#9B59B6", "化忌": "#E74C3C",
                        };
                        return (
                          <div key={i} className="text-[10px] font-mono flex items-center gap-1">
                            <span className="font-bold" style={{ color: colorMap[inf.huaType] || "#9B59B6" }}>
                              {inf.level}{inf.huaType}
                            </span>
                            <span className="text-slate-400">（{inf.star}）</span>
                          </div>
                        );
                      })}
                      <div className="text-[11px] mt-0.5" style={{
                        color: influence.netEffect === "auspicious" ? "#2ECC71" :
                               influence.netEffect === "inauspicious" ? "#E74C3C" : "#8a8aaa",
                      }}>
                        净效应：{influence.netEffect === "auspicious" ? "吉" :
                                influence.netEffect === "inauspicious" ? "凶" : "平"}
                      </div>
                    </div>
                  );
                })()}

                {/* 深度模式：本命四化 */}
                {isDeep && palace.sihua.length > 0 && (
                  <div className="mt-1.5 pt-1.5 border-t border-[#1a1a3e]">
                    <div className="text-[11px] text-violet-400 font-semibold mb-0.5">本命四化：</div>
                    {palace.sihua.map((s) => (
                      <div key={s} className="text-[10px] text-violet-300 font-mono">
                        {s} → 影响 {DOMAIN_HINTS[palace.name]?.split("、")[0] || palace.name}宫
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
