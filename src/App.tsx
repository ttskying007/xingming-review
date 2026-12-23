/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 星命易学平台 — 全新仪表板布局
 * 顶栏 + 左侧导航 + 主内容区 + 底栏
 */

import React, { useState, useEffect, useCallback, Suspense } from "react";
import LoadingSkeleton from "./components/visualizations/LoadingSkeleton.tsx";
import { LazyPanelBoundary, lazyWithRetry } from "./components/common/LazyPanelLoader.tsx";
import { Compass, ShieldAlert, RotateCcw, X, Sparkles, Star, Settings, PanelLeft } from "lucide-react";
import { getActiveYear } from "./utils/timing.ts";
import { initPageStayTracking } from "./services/telemetry.ts";
// Existing Hooks
import { useBirthInput } from "./hooks/useBirthInput.ts";
import { useBirthInputStore } from "./stores/birthInputStore.ts";
import { useVersionConfig } from "./hooks/useVersionConfig.ts";
import { useRealityContext } from "./hooks/useRealityContext.ts";
import { useAnalysis } from "./hooks/useAnalysis.ts";
import { useChartDisplay } from "./hooks/useChartDisplay.ts";
import { useChartInteraction } from "./hooks/useChartInteraction.ts";
import { useSavedCharts } from "./hooks/useSavedCharts.ts";
import { useLifespanAnimation } from "./hooks/useLifespanAnimation.ts";
import { useCoupleAnalysis } from "./hooks/useCoupleAnalysis.ts";
import { useAiInterpretation } from "./hooks/useAiInterpretation.ts";
// New Hooks
import { useDepthMode } from "./hooks/useDepthMode.ts";
import { useThemeMode } from "./hooks/useThemeMode.ts";
import { useUISettings } from "./hooks/useUISettings.ts";
import { useActivePanel } from "./hooks/useActivePanel.ts";
// R5：自定义条文注入初始化（静态全集 + 用户自定义条文合并注入条文引擎）
import { initCustomPassageInjection } from "./utils/customPassageInjection.ts";
// Layout
import AppLayout from "./components/layout/AppLayout.tsx";
import TopBar from "./components/layout/TopBar.tsx";
const AnnouncementModalLazy = React.lazy(() => import("./components/common/AnnouncementModal.tsx"));
import SideNav from "./components/layout/SideNav.tsx";
import { prefetchPanels, setPrefetchPaused } from "./components/layout/panel_prefetch.ts"; // B2595 首页空闲预热面板 chunk；B3734 分析期暂停
import BottomBar from "./components/layout/BottomBar.tsx";
import { Button } from "./components/ui/button.tsx";
import { motion, AnimatePresence } from "motion/react";
// New Panels (lazy-loaded)
const OverviewPanel = lazyWithRetry(() => import('./components/panels/OverviewPanel'));
const ZiweiPanel = lazyWithRetry(() => import('./components/panels/ZiweiPanel'));
const BaziPanel = lazyWithRetry(() => import('./components/panels/BaziPanel'));
const NumerologyPanel = lazyWithRetry(() => import('./components/panels/NumerologyPanel'));
const QizhengPanel = lazyWithRetry(() => import('./components/panels/QizhengPanel'));
const DadingPanel = lazyWithRetry(() => import('./components/panels/DadingPanel'));
const VerificationPanel = lazyWithRetry(() => import('./components/panels/VerificationPanel'));
const LifeKlinePanel = lazyWithRetry(() => import('./components/panels/LifeKlinePanel'));
const LifecyclePanel = lazyWithRetry(() => import('./components/panels/LifecyclePanel'));
const SummaryReportPanel = lazyWithRetry(() => import('./components/panels/SummaryReportPanel'));
const CaseComparisonTool = lazyWithRetry(() => import('./components/tools/CaseComparisonTool'));
const CaseLibraryPanel = lazyWithRetry(() => import('./components/panels/CaseLibraryPanel'));
const QimenPanel = lazyWithRetry(() => import('./components/panels/QimenPanel'));
const LiuyaoPanel = lazyWithRetry(() => import('./components/panels/LiuyaoPanel'));
const DailyFortunePanel = lazyWithRetry(() => import('./components/panels/DailyFortunePanel'));
const SynastryPanel = lazyWithRetry(() => import('./components/panels/SynastryPanel'));
const NameAnalysisPanel = lazyWithRetry(() => import('./components/panels/NameAnalysisPanel'));
const AIChatPanel = lazyWithRetry(() => import('./components/panels/AIChatPanel'));
const FengshuiYangPanel = lazyWithRetry(() => import('./components/panels/FengshuiYangPanel'));
const FengshuiYinPanel = lazyWithRetry(() => import('./components/panels/FengshuiYinPanel'));
const GraveRelocationPanel = lazyWithRetry(() => import('./components/panels/yin/GraveRelocationPanel'));
const FengshuiLibraryPanel = lazyWithRetry(() => import('./components/panels/FengshuiLibraryPanel'));
const FengshuiHomeLayoutPanel = lazyWithRetry(() => import('./components/panels/FengshuiHomeLayoutPanel'));
const FengshuiStoreLayoutPanel = lazyWithRetry(() => import('./components/panels/FengshuiStoreLayoutPanel'));
const FengshuiOpenDatePanel = lazyWithRetry(() => import('./components/panels/FengshuiOpenDatePanel'));
const CesareanPlanningPanel = lazyWithRetry(() => import('./components/panels/CesareanPlanningPanel'));
const DataManagePanel = lazyWithRetry(() => import('./components/panels/DataManagePanel'));
const AccountPanel = lazyWithRetry(() => import('./components/panels/AccountPanel'));
const ModuleGate = lazyWithRetry(() => import('./components/panels/ModuleGate'));
const LoginGate = lazyWithRetry(() => import('./components/panels/LoginGate'));
// R14 用户鉴权模式：App 级登录门控依赖 licenseStore（userEnforce / user）
import { useLicenseStore, decodeTokenPayload } from './stores/licenseStore.ts';
import { saveInputDraft, loadInputDraft, buildDraftKey } from './services/input_draft.ts';
// Existing Components (reused)
import BirthInputForm from "./components/forms/BirthInputForm.tsx";
// B2970：ExportPanel→report_section_content→cross_system(335KB)、SettingsDrawer→clear_cache→fengshui dem、
// ReportLayout→sections→huangji/bazi——三者均为低频入口，改 lazy 剔出首屏 eager（与面板同机制）。
const ExportPanel = lazyWithRetry(() => import("./components/panels/ExportPanel.tsx"));
const SettingsDrawer = lazyWithRetry(() => import("./components/forms/SettingsDrawer.tsx"));
const ReportLayout = lazyWithRetry(() => import("./components/report/ReportLayout.tsx"));
import VersionConfigPanel from "./components/panels/VersionConfigPanel.tsx";
import SavedChartsPanel from "./components/panels/SavedChartsPanel.tsx";
import AiInterpretationPanel from "./components/panels/AiInterpretationPanel.tsx";
import CalibrationDashboard from "./components/panels/CalibrationDashboard.tsx";
// B2970：AstroChartSVG 静态引 bazi_engine(2041行)+processor(9runner全图)——顶层图只能进首屏 eager。
// 改 lazyWithRetry（与面板同机制，含 3 次指数退避重试），首屏 eager 集剔除 engine-bazi/engine-fengshui/三大神数。
const AstroChartSVG = lazyWithRetry(() => import("./components/astro/AstroChartSVG.tsx"));
import FullscreenChartModal from "./components/modals/FullscreenChartModal.tsx";
import CacheStatusBadge from "./components/panels/CacheStatusBadge.tsx";

export default function App() {
  // ============ Existing Hooks ============
  const birthInput = useBirthInput();
  const {
    birthDate, setBirthDate, birthTime, setBirthTime,
    selectedCity, setSelectedCity, customLng, setCustomLng,
    customLat, setCustomLat, timeZone, setTimeZone,
    gender, setGender, maritalStatus, setMaritalStatus, handleCityChange,
    birthPlace, setBirthPlace,
    lifeEvents, addLifeEvent, removeLifeEvent, updateLifeEvent,
    kinship, updateKinship,
  } = birthInput;
  const versionConfig = useVersionConfig();
  const {
    mansionSystem, setMansionSystem, siyuAlgorithm, setSiyuAlgorithm,
    sourceEdition, setSourceEdition, dayNightPrecision, setDayNightPrecision,
    limitMode, setLimitMode, ziweiMode, setZiweiMode,
  } = versionConfig;
  const realityContext = useRealityContext();
  const {
    kidsCount, setKidsCount, pregnancyLossRisk, setPregnancyLossRisk,
    priorLossYearsText, setPriorLossYearsText, biochemicalYearsText, setBiochemicalYearsText,
    careerSector, setCareerSector, knownEventsText, setKnownEventsText,
  } = realityContext;
  const { report, setReport, loading, loadingText, loadingStep, progress, errorStatus, errorDetail, inputHint, triggerAnalysis, lastParams, cacheHit, qualityReport } = useAnalysis();
  const chartDisplay = useChartDisplay();
  const {
    showConn, setShowConn, showBounds, setShowBounds, showEnergy, setShowEnergy,
    showClassicalOriginal, setShowClassicalOriginal, isFullscreenChart, setIsFullscreenChart,
    rightPanelTab, setRightPanelTab, selectedShensha, setSelectedShensha,
  } = chartDisplay;
  const chartInteraction = useChartInteraction();
  const {
    hoveredStar, setHoveredStar, hoveredPalace, setHoveredPalace,
    selectedRelationFilter, setSelectedRelationFilter, selectedRelationPair, setSelectedRelationPair,
    aspectOrbLimit, setAspectOrbLimit,
  } = chartInteraction;
  const savedChartsHook = useSavedCharts();
  const {
    savedCharts, comparisonChartId, setComparisonChartId,
    isComparisonMode, setIsComparisonMode, newChartSaveName, setNewChartSaveName,
  } = savedChartsHook;
  const lifespanAnimation = useLifespanAnimation(report);
  const {
    activeLifespanIndex, setActiveLifespanIndex, isPlayingLifespan, setIsPlayingLifespan,
    selectedPeriodDomain, setSelectedPeriodDomain, selectedPeriodLimitIdx, setSelectedPeriodLimitIdx,
    expandedAnnualCards, setExpandedAnnualCards,
  } = lifespanAnimation;
  const coupleAnalysis = useCoupleAnalysis({
    report, savedCharts,
    birthDate, birthTime, customLng, customLat, timeZone, gender, maritalStatus,
    kidsCount, pregnancyLossRisk, priorLossYearsText, biochemicalYearsText, careerSector,
  });
  const aiHook = useAiInterpretation(report);
  const {
    aiInterpretation, setAiInterpretation, aiLoading, showAibook, setShowAibook,
    getGeminiInterpretation,
  } = aiHook;

  // ============ New Hooks ============
  const { isDeep } = useDepthMode(); // G7.4：深度模式不再提供切换入口，恒为专业模式
  const { activePanel, setActivePanel } = useActivePanel();

  // B883：页面停留上报接线（R15 stay 类型；面板切换时上报上一面板停留时长）
  useEffect(() => {
    return initPageStayTracking(activePanel || "main");
  }, [activePanel]);
  // B2595 首页空闲预热：导航高频面板 chunk 逐个错峰预取（悬停预取之外的第
  // 二道网——用户直接点击不悬停/触屏直达时也命中已转换模块，消首次跳转瀑布）
  // B2987：补全 fengshuiStoreLayout/graveRelocation/fengshuiOpenDate（B2986 实测
  // store 首开 1347ms 中含 chunk 网络等待，三面板 loader 已在 map 中未进清单）；stagger 600→400
  useEffect(() => {
    prefetchPanels([
      "ziwei", "bazi", "fengshuiYin", "fengshuiYang", "numerology",
      "synastry", "summary", "aiChat", "dading", "lifecycle",
      "fengshuiStoreLayout", "graveRelocation", "fengshuiOpenDate",
      "fengshuiHomeLayout", // B2990：B2989 实测 home 竞态轮 1232-2756ms（idle 清单缺此 key，悬停未命中时首开等 chunk）；面板 chunk 46KB 低成本
    ], 400);
  }, []);
  // B3734：**分析期暂停空闲预热**（B3704 实测：分析 12–18s 里大半时间在等网络，
  // 而预热正在同时下 64 个 chunk —— 抢同一条链路）。分析结束自动恢复，预热队列不丢。
  useEffect(() => {
    setPrefetchPaused(loading);
    return () => setPrefetchPaused(false);
  }, [loading]);
  // R14 用户鉴权模式：App 级登录门控（userEnforce 开启且未登录 → LoginGate）
  const { userEnforce, user } = useLicenseStore();

  // ============ Local State ============
  const [showSettings, setShowSettings] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [viewMode, setViewMode] = useState<"report" | "panel">("panel");

  // ============ Handlers ============
  const handleAnalyze = useCallback(() => {
    triggerAnalysis({
      birthDate, birthTime, customLng, customLat, timeZone, gender, maritalStatus,
      sourceEdition, siyuAlgorithm, mansionSystem, dayNightPrecision, limitMode,
      ziweiMode,
      kidsCount, pregnancyLossRisk, priorLossYearsText, biochemicalYearsText, careerSector, knownEventsText,
      kinship,
    });
  }, [triggerAnalysis, birthDate, birthTime, customLng, customLat, timeZone, gender, maritalStatus,
      sourceEdition, siyuAlgorithm, mansionSystem, dayNightPrecision, limitMode, ziweiMode,
      kidsCount, pregnancyLossRisk, priorLossYearsText, biochemicalYearsText, careerSector, knownEventsText, kinship]);

  // R（需求7）定盘修正一键应用：将 rectificationReport.bestTimeOffset 叠加到出生时间并全量重算。
  // 所有输出面（验证/人生K线/百年批算/综合报告/导出报告/报告模式）均读取全局 report，重算后自动联动刷新。
  const applyRectification = useCallback((): boolean => {
    const rr = report?.rectificationReport;
    if (!rr || !rr.isConclusive || !rr.bestTimeOffset) return false;
    const base = new Date(`${birthDate}T${birthTime}:00`);
    if (Number.isNaN(base.getTime())) return false;
    base.setMinutes(base.getMinutes() + Math.round(rr.bestTimeOffset));
    const pad = (n: number) => String(n).padStart(2, "0");
    const nd = `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`;
    const nt = `${pad(base.getHours())}:${pad(base.getMinutes())}`;
    setBirthDate(nd);
    setBirthTime(nt);
    useBirthInputStore.getState().setBirthData({
      year: base.getFullYear(), month: base.getMonth() + 1, day: base.getDate(),
      hour: base.getHours(), minute: base.getMinutes(),
    });
    triggerAnalysis({
      birthDate: nd, birthTime: nt, customLng, customLat, timeZone, gender, maritalStatus,
      sourceEdition, siyuAlgorithm, mansionSystem, dayNightPrecision, limitMode,
      ziweiMode,
      kidsCount, pregnancyLossRisk, priorLossYearsText, biochemicalYearsText, careerSector, knownEventsText,
      kinship,
    });
    return true;
  }, [report, birthDate, birthTime, customLng, customLat, timeZone, gender, maritalStatus,
      triggerAnalysis, sourceEdition, siyuAlgorithm, mansionSystem, dayNightPrecision, limitMode,
      ziweiMode, kidsCount, pregnancyLossRisk, priorLossYearsText, biochemicalYearsText, careerSector, knownEventsText, kinship]);

  const saveCurrentChart = useCallback(() => {
    savedChartsHook.saveCurrentChart({
      report, newChartSaveName, gender, birthDate, birthTime, customLng, customLat, timeZone, maritalStatus,
      birthPlace, lifeEvents, kinship,
    });
  }, [savedChartsHook, report, newChartSaveName, gender, birthDate, birthTime, customLng, customLat, timeZone, maritalStatus, birthPlace, lifeEvents, kinship]);

  const loadSavedChartParams = useCallback((sc: any) => {
    savedChartsHook.loadSavedChartParams(sc, {
      setBirthDate, setBirthTime, setCustomLng, setCustomLat, setTimeZone, setGender, setMaritalStatus, setReport,
      setBirthPlace, setLifeEvents: birthInput.setLifeEvents,
      setKinship: birthInput.setKinship,
    });
  }, [savedChartsHook, setBirthDate, setBirthTime, setCustomLng, setCustomLat, setTimeZone, setGender, setMaritalStatus, setReport, setBirthPlace, birthInput.setLifeEvents, birthInput.setKinship]);

  const deleteSavedChart = useCallback((id: string, e: React.MouseEvent) => {
    savedChartsHook.deleteSavedChart(id, e);
  }, [savedChartsHook]);

  // limitMode/ziweiMode 变化不再自动触发全量重算
  // 改为由 VersionConfigPanel 中的“开始分析”按钮显式触发
  const prevLimitModeRef = React.useRef(limitMode);
  const prevZiweiModeRef = React.useRef(ziweiMode);
  React.useEffect(() => { prevLimitModeRef.current = limitMode; }, [limitMode]);
  React.useEffect(() => { prevZiweiModeRef.current = ziweiMode; }, [ziweiMode]);

  // R5：应用启动时注入自定义条文（静态全集 + 用户自定义合并；仅首挂载执行一次）
  useEffect(() => { initCustomPassageInjection(); }, []);

  // ═══ C2：输入草稿服务端缓存（跟账号走，跨设备恢复）═══
  // B3328：最近一次成功提交的草稿指纹（去重）
  const lastDraftKeyRef = React.useRef<string>('');
  // 1. 报告生成后自动保存当前输入（登录用户；静默失败不影响主流程）
  useEffect(() => {
    if (!report || !user) return;
    const token = useLicenseStore.getState().token;
    // B2520：仅用户态令牌（payload.userId）才保存——设备令牌必得 401 噪音
    if (!token || !decodeTokenPayload(token)?.userId) return;
    const draft = {
      birthDate, birthTime, customLng, customLat, timeZone, gender, maritalStatus,
      birthPlace: birthPlace ?? '',
    };
    // B3328：内容指纹去重——同一草稿不重复 PUT（实机日志见 23ms/58ms 连续重复写）
    const key = buildDraftKey(draft as never);
    if (key === lastDraftKeyRef.current) return;
    lastDraftKeyRef.current = key;
    void saveInputDraft(draft as any, token).then((r) => {
      // 失败清空指纹，允许下次重试；401 额外留一行 warn（B4918：令牌过期时草稿全白存）
      if (!r.ok) {
        lastDraftKeyRef.current = '';
        if (r.status === 401) console.warn('[input-draft] 令牌已过期，草稿未保存（重新登录后才会同步）');
      }
    });
  }, [report, user, birthDate, birthTime, customLng, customLat, timeZone, gender, maritalStatus, birthPlace]);

  // 2. 登录后首次挂载：若有服务端草稿且与本地默认值不同 → 提示恢复（换设备自动恢复输入）
  const draftRestoredRef = React.useRef(false);
  useEffect(() => {
    if (draftRestoredRef.current || !user) return;
    const token = useLicenseStore.getState().token;
    // B2520：同款用户态令牌校验（设备令牌不发 GET，消 401 噪音）
    if (!token || !decodeTokenPayload(token)?.userId) return;
    draftRestoredRef.current = true; // 只尝试一次，避免每次挂载弹窗
    void loadInputDraft(token).then((draft) => {
      if (!draft) return;
      const { birthDate: d, birthTime: t } = draft as { birthDate?: string; birthTime?: string };
      if (!d || !t || d === birthDate && t === birthTime) return; // 与当前一致则无需恢复
      if (window.confirm(`检测到服务端输入草稿（${d} ${t}），是否恢复？（换设备自动同步）`)) {
        if (d) setBirthDate(d);
        if (t) setBirthTime(t);
        if (typeof draft.customLng === 'number') setCustomLng(draft.customLng);
        if (typeof draft.customLat === 'number') setCustomLat(draft.customLat);
        if (draft.gender === 'male' || draft.gender === 'female') setGender(draft.gender);
        if (typeof draft.maritalStatus === 'string') setMaritalStatus(draft.maritalStatus);
        if (typeof draft.timeZone === 'string') setTimeZone(draft.timeZone);
        if (typeof draft.birthPlace === 'string') setBirthPlace(draft.birthPlace);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // ============ Data Extraction ============
  const activePeriod = activeLifespanIndex !== null && report?.timeline && activeLifespanIndex < report.timeline.length
    ? report.timeline[activeLifespanIndex] : null;
  const activeYear = getActiveYear(report, activeLifespanIndex);
  const activeYearEvidence = report?.annualEvidence?.find((ae: any) => ae.year === activeYear);
  const activeYearShensha = activeYearEvidence?.annualShensha || [];

  const ziweiChart = report?.ziweiChart;
  const tiebanResult = report?.tiebanResult;
  const shaoziResult = report?.shaoziResult;
  const huangjiResult = report?.huangjiResult;
  const dadingResult = report?.dadingResult;
  const baziScoring = report?.baziScoring;

  const birthDateTime = report?.inputData?.birthDateTime || report?.astrometricData?.birthTime;
  const birthYear = birthDateTime ? new Date(birthDateTime).getFullYear() : undefined;
  const currentAge = birthYear ? activeYear - birthYear : undefined;

  // ============ AstroChart Props ============
  const astroChartProps = {
    report, activeLifespanIndex, savedCharts, comparisonChartId, isComparisonMode,
    showBounds, showConn, showEnergy, aspectOrbLimit,
    hoveredStar, setHoveredStar, hoveredPalace, setHoveredPalace,
    selectedRelationPair, setSelectedRelationPair, selectedRelationFilter, selectedShensha,
    setActiveTab: (tab: string) => {
      if (tab === "ziwei") setActivePanel("ziwei");
      else if (tab === "bazi") setActivePanel("bazi");
      else if (tab === "reading") setActivePanel("reading");
      else if (tab === "numerology") setActivePanel("numerology");
      else setActivePanel("overview");
    },
  };

  // ============ Settings Drawer Props ============
  const birthInputProps = {
    birthDate, setBirthDate, birthTime, setBirthTime,
    selectedCity, handleCityChange, customLng, setCustomLng, customLat, setCustomLat,
    gender, setGender, maritalStatus, setMaritalStatus, timeZone, setTimeZone,
    kidsCount, setKidsCount, pregnancyLossRisk, setPregnancyLossRisk,
    priorLossYearsText, setPriorLossYearsText, biochemicalYearsText, setBiochemicalYearsText,
    careerSector, setCareerSector, knownEventsText, setKnownEventsText,
    report, birthPlace, setBirthPlace, lifeEvents, addLifeEvent, removeLifeEvent, updateLifeEvent,
    kinship, updateKinship,
  };
  const versionConfigPanelProps = {
    mansionSystem, setMansionSystem, siyuAlgorithm, setSiyuAlgorithm,
    sourceEdition, setSourceEdition, dayNightPrecision, setDayNightPrecision,
    limitMode, setLimitMode, ziweiMode, setZiweiMode,
    triggerAnalysis: handleAnalyze, loading,
  };
  const savedChartsPanelProps = {
    savedCharts, newChartSaveName, setNewChartSaveName,
    comparisonChartId, setComparisonChartId, isComparisonMode, setIsComparisonMode,
    report, saveCurrentChart, loadSavedChartParams, deleteSavedChart,
  };

  // ============ Render Main Panel ============
  // 不依赖 report 的独立面板集合
  const standalonePanels = new Set(["synastry", "nameAnalysis", "fengshuiYang", "fengshuiYin", "fengshuiLibrary", "fengshuiHomeLayout", "fengshuiStoreLayout", "fengshuiOpenDate", "aiChat", "caselibrary", "liuyao", "qimen", "dataManage", "account"]);

  // 空状态输入表单（嵌入到需要数据的面板中）
  const renderEmptyStateWithInput = (panelLabel: string) => (
    <div className="flex flex-col gap-4">
      <div className="glass-card glow-border rounded-xl p-6 text-center">
        <Compass className="w-10 h-10 text-amber-500/40 mx-auto mb-3" />
        <p className="text-sm text-slate-300 font-semibold mb-1">「{panelLabel}」面板需要命盘数据</p>
        <p className="text-[11px] text-slate-500 mb-4">请填写出生信息并点击「开始分析」生成报告后查看</p>
      </div>
      {/* B3716：入参提示同样出现在"面板需要命盘数据"的空态表单上方 */}
      {inputHint && (
        <div className="rounded-lg p-3 flex items-start gap-2.5 border border-amber-700/60 bg-amber-950/30">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-200">{inputHint}</p>
        </div>
      )}
      <BirthInputForm
        birthDate={birthDate} setBirthDate={setBirthDate}
        birthTime={birthTime} setBirthTime={setBirthTime}
        selectedCity={selectedCity} handleCityChange={handleCityChange}
        customLng={customLng} setCustomLng={setCustomLng}
        customLat={customLat} setCustomLat={setCustomLat}
        gender={gender} setGender={setGender}
        maritalStatus={maritalStatus} setMaritalStatus={setMaritalStatus}
        timeZone={timeZone} setTimeZone={setTimeZone}
        kidsCount={kidsCount} setKidsCount={setKidsCount}
        pregnancyLossRisk={pregnancyLossRisk} setPregnancyLossRisk={setPregnancyLossRisk}
        priorLossYearsText={priorLossYearsText} setPriorLossYearsText={setPriorLossYearsText}
        biochemicalYearsText={biochemicalYearsText} setBiochemicalYearsText={setBiochemicalYearsText}
        careerSector={careerSector} setCareerSector={setCareerSector}
        knownEventsText={knownEventsText} setKnownEventsText={setKnownEventsText}
        report={report}
        birthPlace={birthPlace} setBirthPlace={setBirthPlace}
        lifeEvents={lifeEvents} addLifeEvent={addLifeEvent}
        removeLifeEvent={removeLifeEvent} updateLifeEvent={updateLifeEvent}
        kinship={kinship} updateKinship={updateKinship}
      />
      <VersionConfigPanel
        mansionSystem={mansionSystem} setMansionSystem={setMansionSystem}
        siyuAlgorithm={siyuAlgorithm} setSiyuAlgorithm={setSiyuAlgorithm}
        sourceEdition={sourceEdition} setSourceEdition={setSourceEdition}
        dayNightPrecision={dayNightPrecision} setDayNightPrecision={setDayNightPrecision}
        limitMode={limitMode} setLimitMode={setLimitMode}
        ziweiMode={ziweiMode} setZiweiMode={setZiweiMode}
        triggerAnalysis={handleAnalyze} loading={loading}
      />
    </div>
  );

  const PANEL_LABELS: Record<string, string> = {
    overview: "总览", ziwei: "紫微斗数", bazi: "八字", reading: "详批",
    numerology: "神数", huangji: "果老星宗（七政四余）", dading: "大定", verification: "验证",
    lifekline: "K线", lifecycle: "百年批算", summary: "综合报告",
    comparison: "案例对比", export: "导出", dailyfortune: "每日运势",
    dataManage: "数据管理",
  };

  const renderMainPanel = () => {
    // R14 用户鉴权模式门控：开启且未登录 → 仅「账户」面板可用（登录/注册入口），其余全部显示登录引导
    if (userEnforce === true && !user && activePanel !== 'account') {
      return <LoginGate onGoAccount={() => setActivePanel('account')} panelLabel={PANEL_LABELS[activePanel] || activePanel} />;
    }
    // 无 report 时：独立面板正常渲染，数据依赖面板显示空状态+输入表单
    if (!report && !standalonePanels.has(activePanel)) {
      return renderEmptyStateWithInput(PANEL_LABELS[activePanel] || activePanel);
    }

    switch (activePanel) {
      case "overview":
        return (
          <ModuleGate module="qizheng">
          <div className="flex flex-col gap-4">
            {/* Error / Banner */}
            {errorStatus && (
              <div className="bg-red-950/40 border border-red-900 text-red-200 rounded-lg p-3 flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">星野推算发生致命中断</p>
                  <p className="text-xs text-red-400 font-mono mt-1">{errorStatus}</p>
                  {errorDetail && (
                    <p className="text-[10px] text-red-500/70 mt-1">{errorDetail}</p>
                  )}
                  <button type="button" onClick={handleAnalyze} className="text-xs text-red-300 font-bold underline mt-2 flex items-center gap-1 cursor-pointer">
                    <RotateCcw className="w-3 h-3" /> 重试定位
                  </button>
                </div>
              </div>
            )}
            {/* Star Chart Quick Access */}
            <div className="flex items-center gap-2 flex-wrap">
              <CacheStatusBadge cacheHit={cacheHit} showStats />
              <button
                onClick={() => setIsFullscreenChart(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/30 bg-amber-950/20 text-amber-300 hover:bg-amber-950/30 transition-colors text-xs cursor-pointer"
              >
                <Star className="w-3.5 h-3.5" />
                星盘全屏
              </button>
              <button
                onClick={() => setShowCalibration(s => !s)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-theme bg-theme-card text-slate-300 hover:bg-[#222244] transition-colors text-xs cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                校准面板
              </button>
              <button
                onClick={() => { setShowAiPanel(s => !s); if (!aiInterpretation) getGeminiInterpretation(); }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-500/30 bg-indigo-950/20 text-indigo-300 hover:bg-indigo-950/30 transition-colors text-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI解盘
              </button>
            </div>
            {/* Inline Star Chart */}
            <div className="glass-card glow-border rounded-xl p-3">
              <div className="flex justify-center">
                <div className="w-full max-w-[600px] aspect-square">
                  <AstroChartSVG {...astroChartProps} />
                </div>
              </div>
            </div>
            {/* Overview Panel */}
            <OverviewPanel report={report!} isDeep={isDeep} />
            {/* Calibration Dashboard (collapsible) */}
            {showCalibration && <CalibrationDashboard report={report!} onApplyCorrection={applyRectification} />}
            {/* AI Interpretation (collapsible) */}
            {showAiPanel && (
              <AiInterpretationPanel
                showAibook={showAibook}
                setShowAibook={setShowAibook}
                aiLoading={aiLoading}
                aiInterpretation={aiInterpretation}
                getGeminiInterpretation={getGeminiInterpretation}
              />
            )}
          </div>
          </ModuleGate>
        );
      case "ziwei":
        return ziweiChart ? (
          <ModuleGate module="ziwei">
            <ZiweiPanel
              report={report!}
              ziweiChart={ziweiChart}
              currentAge={currentAge}
              isDeep={isDeep}
              onJumpToVerification={() => setActivePanel("verification")}
            />
          </ModuleGate>
        ) : (
          <NoData message="紫微斗数数据暂不可用" />
        );
      case "bazi":
        return <ModuleGate module="bazi"><BaziPanel report={report!} baziScoring={baziScoring} isDeep={isDeep} /></ModuleGate>;
      case "reading":
        return report && baziScoring ? (
          <ModuleGate module="bazi"><BaziPanel report={report} baziScoring={baziScoring} isDeep={true} /></ModuleGate>
        ) : null;
      case "numerology":
        return (
          <ModuleGate module="shenshu">
            <NumerologyPanel
              tiebanResult={tiebanResult}
              shaoziResult={shaoziResult}
              huangjiResult={huangjiResult}
              isDeep={isDeep}
            />
          </ModuleGate>
        );
      case "huangji":
        return (
          <ModuleGate module="qizheng">
            <QizhengPanel astroChart={report?.astrometricData} isDeep={isDeep} report={report} />
          </ModuleGate>
        );
      case "dading":
        return <ModuleGate module="shenshu"><DadingPanel dadingResult={dadingResult} dadingError={report?.dadingError} /></ModuleGate>;
      case "qimen":
        return <QimenPanel birthDate={birthDate} birthTime={birthTime} reportQimenChart={report?.qimenChart} />;
      case "verification":
        return <VerificationPanel report={report!} isDeep={isDeep} qualityReport={qualityReport} />;
      case "lifekline":
        return (
          <LifeKlinePanel
            huangjiResult={huangjiResult}
            baziScoring={baziScoring}
            ziweiChart={ziweiChart}
            tiebanResult={tiebanResult}
            shaoziResult={shaoziResult}
            dadingResult={dadingResult}
            astroChart={report?.astrometricData}
            birthYear={birthYear}
            isDeep={isDeep}
          />
        );
      case "lifecycle":
        return <LifecyclePanel report={report!} birthYear={birthYear} isDeep={isDeep} />;
      case "summary":
        return <SummaryReportPanel report={report!} birthYear={birthYear} />;
      case "comparison":
        return <CaseComparisonTool report={report!} birthYear={birthYear} />;
      case "caselibrary":
        return <CaseLibraryPanel />;
      case "liuyao":
        return <LiuyaoPanel reportLiuyaoChart={report?.liuyaoChart} />;
      case "dailyfortune":
        return <DailyFortunePanel report={report} birthYear={birthYear} />;
      case "export":
        return (
          <ModuleGate module={["bazi", "ziwei", "qizheng", "shenshu"]}>
            <ExportPanel
              report={report}
              birthData={{
                birthDate,
                birthTime,
                gender,
                birthPlace,
              }}
            />
          </ModuleGate>
        );
      case "synastry":
        return <ModuleGate module={["bazi", "ziwei", "qizheng", "shenshu"]}><SynastryPanel /></ModuleGate>;
      case "nameAnalysis":
        return <NameAnalysisPanel />;
      case "aiChat":
        return (
          <ModuleGate module={["bazi", "ziwei", "qizheng", "shenshu"]}>
            <AIChatPanel
              report={report}
              birthData={{
                birthDate,
                birthTime,
                gender,
                birthPlace,
              }}
            />
          </ModuleGate>
        );
      case "fengshuiYang":
        return <ModuleGate module="fs_yang"><FengshuiYangPanel /></ModuleGate>;
      case "fengshuiYin":
        return <ModuleGate module="fs_yin"><FengshuiYinPanel /></ModuleGate>;
      case "graveRelocation":
        return <ModuleGate module="fs_yin"><GraveRelocationPanel /></ModuleGate>;
      case "fengshuiLibrary":
        return <ModuleGate module="fs_tools"><FengshuiLibraryPanel /></ModuleGate>;
      case "fengshuiHomeLayout":
        return <ModuleGate module="fs_yang"><FengshuiHomeLayoutPanel /></ModuleGate>;
      case "fengshuiStoreLayout":
        return <ModuleGate module="fs_yang"><FengshuiStoreLayoutPanel /></ModuleGate>;
      case "fengshuiOpenDate":
        return <ModuleGate module="fs_tools"><FengshuiOpenDatePanel /></ModuleGate>;
      case "cesarean":
        return <ModuleGate module="fs_tools"><CesareanPlanningPanel /></ModuleGate>;
      case "dataManage":
        return <DataManagePanel />;
      case "account":
        return <AccountPanel />;
      default:
        return <OverviewPanel report={report!} isDeep={isDeep} />;
    }
  };

  // ============ Theme (G7.4: useThemeMode) ============
  const { themeMode, cycleTheme, themeLabel, ThemeIcon, themeClass } = useThemeMode();
  // ============ 全局显示设置（全局字号/强调色，审计缺项补全）——挂载即应用 CSS 变量 ============
  useUISettings();

  // ============ Report Mode ============
  if (viewMode === "report") {
    return (
      <>
        {/* 顶部操作栏：设置 + 模式切换 */}
        <div className={`no-print fixed top-0 left-0 right-0 z-50 bg-slate-900/95 backdrop-blur border-b border-slate-800 ${themeClass}`}>
          <div className="flex items-center justify-between px-4 py-2 max-w-[1400px] mx-auto">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-500" />
              <span className="text-sm font-bold text-slate-200">星命易学平台</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={cycleTheme}
                title={`主题：${themeLabel}（点击切换）`}
              >
                <ThemeIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{themeLabel}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSettings(true)}
              >
                <Settings className="w-3.5 h-3.5" />
                设置
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setViewMode("panel")}
                title="切换到面板模式"
              >
                <PanelLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">面板模式</span>
              </Button>
            </div>
          </div>
        </div>

        {/* 无报告时：内联显示输入表单 + 配置面板 */}
        {!report && (
          <div className={`pt-14 max-w-[700px] mx-auto px-4 py-6 flex flex-col gap-4 ${themeClass}`}>
            {loading && (
              <div className="flex flex-col items-center justify-center py-12 text-center gap-4 text-slate-400">
                <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm text-slate-300">{loadingText || "正在依照《星命易学》高精度测算中…"}</p>
                <div className="w-full max-w-xs flex flex-col gap-1.5">
                  <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500 bg-amber-500 progress-glow" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600 font-mono">
                    <span>{loadingStep || "启动"}</span>
                    <span>{progress}%</span>
                  </div>
                </div>
              </div>
            )}
            {/* B3716：入参提示（琥珀色轻提示）——与"致命中断"错误横幅区分开 */}
            {inputHint && (
              <div className="rounded-lg p-3 flex items-start gap-2.5 border border-amber-700/60 bg-amber-950/30">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-200">{inputHint}</p>
              </div>
            )}
            {!loading && (
              <div className="flex items-center gap-2 py-3">
                <Compass className="w-5 h-5 text-amber-500" />
                <div>
                  <h1 className="text-base font-bold text-slate-200">星命易学平台</h1>
                  <p className="text-[10px] text-slate-500">请填写出生信息，点击下方「开始分析」生成完整命理报告</p>
                </div>
              </div>
            )}
            <BirthInputForm
              birthDate={birthDate} setBirthDate={setBirthDate}
              birthTime={birthTime} setBirthTime={setBirthTime}
              selectedCity={selectedCity} handleCityChange={handleCityChange}
              customLng={customLng} setCustomLng={setCustomLng}
              customLat={customLat} setCustomLat={setCustomLat}
              gender={gender} setGender={setGender}
              maritalStatus={maritalStatus} setMaritalStatus={setMaritalStatus}
              timeZone={timeZone} setTimeZone={setTimeZone}
              kidsCount={kidsCount} setKidsCount={setKidsCount}
              pregnancyLossRisk={pregnancyLossRisk} setPregnancyLossRisk={setPregnancyLossRisk}
              priorLossYearsText={priorLossYearsText} setPriorLossYearsText={setPriorLossYearsText}
              biochemicalYearsText={biochemicalYearsText} setBiochemicalYearsText={setBiochemicalYearsText}
              careerSector={careerSector} setCareerSector={setCareerSector}
              knownEventsText={knownEventsText} setKnownEventsText={setKnownEventsText}
              report={report}
              birthPlace={birthPlace} setBirthPlace={setBirthPlace}
              lifeEvents={lifeEvents} addLifeEvent={addLifeEvent}
              removeLifeEvent={removeLifeEvent} updateLifeEvent={updateLifeEvent}
              kinship={kinship} updateKinship={updateKinship}
            />
            <VersionConfigPanel
              mansionSystem={mansionSystem} setMansionSystem={setMansionSystem}
              siyuAlgorithm={siyuAlgorithm} setSiyuAlgorithm={setSiyuAlgorithm}
              sourceEdition={sourceEdition} setSourceEdition={setSourceEdition}
              dayNightPrecision={dayNightPrecision} setDayNightPrecision={setDayNightPrecision}
              limitMode={limitMode} setLimitMode={setLimitMode}
              ziweiMode={ziweiMode} setZiweiMode={setZiweiMode}
              triggerAnalysis={handleAnalyze} loading={loading}
            />
          </div>
        )}

        {/* 有报告时：显示完整报告布局 */}
        {report && (
          <div className={themeClass}>
          <ReportLayout
            report={report}
            birthData={{ birthDate, birthTime, gender, birthPlace }}
            kinship={kinship}
            lifeEvents={lifeEvents}
            loading={loading}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />
          </div>
        )}

        {/* Settings Drawer (shared)
            B3733：**只在打开时渲染**。原来一直以 open=false 挂载 → lazyWithRetry 在首次渲染就 import，
            于是 `SettingsDrawer → clear_cache → dem-cache-admin / fengshui dem` 这串在每次首页加载都被拉。 */}
        {showSettings && (
        <SettingsDrawer
          open={showSettings}
          onClose={() => setShowSettings(false)}
          zIndex={60}
          birthInputProps={birthInputProps}
          versionConfigProps={versionConfigPanelProps}
        />
        )}
      </>
    );
  }

  // ============ Panel Mode (original layout) ============
  return (
    <div className={themeClass}>
      <AnnouncementModalLazy />
      <AppLayout
        topbar={
          <TopBar
            report={report}
            loading={loading}
            themeMode={themeMode}
            onCycleTheme={cycleTheme}
            onOpenSettings={() => setShowSettings(true)}
            birthDate={birthDate}
            birthTime={birthTime}
            gender={gender}
          />
        }
        sidebar={
          <SideNav
            activePanel={activePanel}
            onPanelChange={setActivePanel}
            report={report}
            loading={loading}
          />
        }
        mobileTabBar={
          <SideNav
            activePanel={activePanel}
            onPanelChange={setActivePanel}
            report={report}
            loading={loading}
            compact
          />
        }
        main={
          <div className="flex flex-col gap-4 w-full min-h-0">
            {loading && !report && (
              <div className="flex flex-col items-center justify-center py-20 text-center gap-4 text-slate-400">
                <Compass className="w-12 h-12 text-amber-500 animate-spin" />
                <div className="font-sans font-medium text-sm text-slate-300">{loadingText || "正在依照《星命易学》高精度测算中…"}</div>
                {/* 进度条 */}
                <div className="w-full max-w-xs flex flex-col gap-1.5">
                  <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500 bg-amber-500 progress-glow"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600 font-mono">
                    <span>{loadingStep || "启动"}</span>
                    <span>{progress}%</span>
                  </div>
                </div>
              </div>
            )}
            <Suspense fallback={
              <div className="flex flex-col gap-4 py-6 px-4">
                <LoadingSkeleton variant="bar" height={160} label="加载面板中…" />
                <LoadingSkeleton variant="table" height={120} />
                <LoadingSkeleton variant="grid" height={200} />
              </div>
            }>
              {/* P5.5：面板切换 fade/slide 动画；外层 LazyPanelBoundary 兼住动态 import 失败（偶发渲染错误治理） */}
              {/* B2987：原串行 wait 模式改 popLayout——旧模式先播完 300ms 退场才挂载新面板
                  （B2986 实测退场占用 236-360ms/切换）；popLayout 让 exit 元素脱流重叠淡出，新面板立即挂载 */}
              <LazyPanelBoundary key={activePanel} resetKey={activePanel} label={PANEL_LABELS[activePanel] || activePanel}>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={activePanel}
                  initial={{ opacity: 0, y: 12, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.99 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                >
                  {renderMainPanel()}
                </motion.div>
              </AnimatePresence>
              </LazyPanelBoundary>
            </Suspense>
            {/* Safety shield */}
            {report && (
              <div className="bg-slate-950/40 border border-slate-900 rounded-lg p-3 flex items-start gap-2 text-[10px] text-slate-500">
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{report.meta?.securityDisclaimer || "命理测算仅供学术研究，切勿沉迷迷信。"}</p>
              </div>
            )}
          </div>
        }
        bottombar={
          <BottomBar
            report={report}
            loading={loading}
            aiLoading={aiLoading}
            onJumpToVerification={() => setActivePanel("verification")}
          />
        }
      />

      {/* Settings Drawer（B3733：同上一处，按需挂载） */}
      {showSettings && (
      <SettingsDrawer
        open={showSettings}
        onClose={() => setShowSettings(false)}
        zIndex={50}
        birthInputProps={birthInputProps}
        versionConfigProps={versionConfigPanelProps}
        savedChartsProps={savedChartsPanelProps}
      />
      )}

      {/* Fullscreen Chart Modal */}
      <FullscreenChartModal isOpen={isFullscreenChart} onClose={() => setIsFullscreenChart(false)}>
        <div className="w-full max-w-[880px] aspect-square flex items-center justify-center bg-black/40 rounded-xl border border-slate-950 p-2">
          <div className="w-full h-full max-w-[860px] aspect-square">
            <AstroChartSVG {...astroChartProps} />
          </div>
        </div>
      </FullscreenChartModal>

      {/* 面板模式切换到报告模式浮动按钮 */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setViewMode("report")}
        className="fixed bottom-14 right-4 z-30 flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-600/50 bg-amber-950/60 backdrop-blur text-amber-300 hover:bg-amber-900/60 transition-colors cursor-pointer text-[11px] shadow-lg"
        title="切换到报告模式"
      >
        <span>📄</span>
        <span>报告模式</span>
      </Button>

      {/* 主题切换浮动按钮（G7.4） */}
      <Button
        variant="outline"
        size="sm"
        onClick={cycleTheme}
        className="fixed bottom-14 right-28 z-30 flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700/50 bg-slate-900/80 backdrop-blur text-slate-300 hover:bg-slate-800/80 transition-colors cursor-pointer text-[11px] shadow-lg"
        title={`主题：${themeLabel}（点击切换）`}
      >
        <ThemeIcon className="w-3.5 h-3.5" />
        <span>{themeLabel}</span>
      </Button>
    </div>
  );
}

// ============ No Data Placeholder ============
function NoData({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
      <Compass className="w-8 h-8 opacity-30" />
      <p className="text-xs">{message}</p>
    </div>
  );
}
