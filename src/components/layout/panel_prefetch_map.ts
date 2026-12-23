/**
 * B2595 面板 key → 动态 import 映射（悬停预取用）
 *
 * 逐条对齐 App.tsx 顶层 lazyWithRetry(() => import(...)) 的同一 loader 表达式：
 * 悬停预取与点击挂载命中同一条 Vite 模块图边（dev 提前转换 / prod 提前 fetch chunk）。
 * App.tsx 的 lazy 定义保持不变（单一事实来源仍是 App 的 lazyWithRetry），
 * 本表仅服务预取——新增面板时两处同步登记。
 */
import type { PanelKey } from "../../hooks/useActivePanel.ts";

export const PANEL_PREFETCH_LOADERS: Record<PanelKey, () => Promise<unknown>> = {
  overview: () => import("../panels/OverviewPanel"),
  ziwei: () => import("../panels/ZiweiPanel"),
  bazi: () => import("../panels/BaziPanel"),
  reading: () => import("../panels/BaziPanel"),
  numerology: () => import("../panels/NumerologyPanel"),
  huangji: () => import("../panels/QizhengPanel"),
  dading: () => import("../panels/DadingPanel"),
  qimen: () => import("../panels/QimenPanel"),
  verification: () => import("../panels/VerificationPanel"),
  lifekline: () => import("../panels/LifeKlinePanel"),
  lifecycle: () => import("../panels/LifecyclePanel"),
  summary: () => import("../panels/SummaryReportPanel"),
  export: () => import("../panels/SummaryReportPanel"),
  comparison: () => import("../tools/CaseComparisonTool"),
  caselibrary: () => import("../panels/CaseLibraryPanel"),
  liuyao: () => import("../panels/LiuyaoPanel"),
  dailyfortune: () => import("../panels/DailyFortunePanel"),
  synastry: () => import("../panels/SynastryPanel"),
  nameAnalysis: () => import("../panels/NameAnalysisPanel"),
  aiChat: () => import("../panels/AIChatPanel"),
  fengshuiYang: () => import("../panels/FengshuiYangPanel"),
  fengshuiYin: () => import("../panels/FengshuiYinPanel"),
  graveRelocation: () => import("../panels/yin/GraveRelocationPanel"),
  fengshuiLibrary: () => import("../panels/FengshuiLibraryPanel"),
  fengshuiHomeLayout: () => import("../panels/FengshuiHomeLayoutPanel"),
  fengshuiStoreLayout: () => import("../panels/FengshuiStoreLayoutPanel"),
  fengshuiOpenDate: () => import("../panels/FengshuiOpenDatePanel"),
  cesarean: () => import("../panels/CesareanPlanningPanel"),
  dataManage: () => import("../panels/DataManagePanel"),
  account: () => import("../panels/AccountPanel"),
};
