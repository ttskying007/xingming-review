/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 左侧导航：垂直图标+文字导航，每项旁有状态点
 * 支持 compact 模式（用于移动端底部Tab栏）
 */

import React, { useState } from "react";
import {
  LayoutDashboard,
  ChevronsLeft,
  ChevronsRight,
  Sparkles,
  Flame,
  Calculator,
  Compass,
  ShieldCheck,
  TrendingUp,
  Activity,
  FileText,
  Target,
  BookUser,
  Grid3X3,
  Dices,
  Calendar,
  Baby,
  Mountain,
  MoveRight,
  Home,
  BookOpen,
  Store,
  Database,
  UserCircle2,
  Lock,
} from "lucide-react";
import type { FullXMSYReport } from "../../engine/types.ts";
import type { PanelKey } from "../../hooks/useActivePanel.ts";
import { useLicenseStore } from "../../stores/licenseStore.ts";
import { isPanelAuthorized, PANEL_MODULE } from "../../config/app_access.ts";
import { hoverPrefetchProps, prefetchPanel } from "./panel_prefetch.ts"; // B2595 悬停预取：消功能页首次跳转瀑布

interface SideNavProps {
  activePanel: PanelKey;
  onPanelChange: (panel: PanelKey) => void;
  report: FullXMSYReport | null;
  loading: boolean;
  /** 紧凑模式：用于移动端底部Tab栏 */
  compact?: boolean;
}

interface NavItem {
  key: PanelKey;
  label: string;
  icon: React.ReactNode;
  checkData: (r: FullXMSYReport | null) => "green" | "yellow" | "gray";
}

const NAV_ITEMS: NavItem[] = [
  {
    key: "overview",
    label: "总览",
    icon: <LayoutDashboard className="w-4 h-4" />,
    checkData: (r) => (r ? "green" : "gray"),
  },
  {
    key: "ziwei",
    label: "紫微",
    icon: <Sparkles className="w-4 h-4" />,
    checkData: (r) => (r?.ziweiChart ? "green" : "gray"),
  },
  {
    key: "bazi",
    label: "八字",
    icon: <Flame className="w-4 h-4" />,
    checkData: (r) => (r?.astrometricData?.bazi ? "green" : "gray"),
  },
  {
    key: "numerology",
    label: "神数",
    icon: <Calculator className="w-4 h-4" />,
    checkData: (r) =>
      r?.tiebanResult || r?.shaoziResult ? "green" : r ? "yellow" : "gray",
  },
  {
    key: "huangji",
    label: "果老星宗",
    icon: <Compass className="w-4 h-4" />,
    checkData: (r) => (r?.astrometricData ? "green" : "gray"),
  },
  {
    key: "dading",
    label: "大定",
    icon: <Grid3X3 className="w-4 h-4" />,
    checkData: (r) => (r?.dadingResult ? "green" : r ? "yellow" : "gray"),
  },
  {
    key: "qimen",
    label: "奇门遁甲",
    icon: <Grid3X3 className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "verification",
    label: "验证",
    icon: <ShieldCheck className="w-4 h-4" />,
    checkData: (r) =>
      r?.backtest ? "green" : r ? "yellow" : "gray",
  },
  {
    key: "lifekline",
    label: "K线",
    icon: <TrendingUp className="w-4 h-4" />,
    checkData: (r) =>
      r?.huangjiResult || r?.baziScoring || r?.ziweiChart ? "green" : "gray",
  },
  {
    key: "lifecycle",
    label: "百年批算",
    icon: <Activity className="w-4 h-4" />,
    checkData: (r) => (r?.lifecycleReport ? "green" : "gray"),
  },
  {
    key: "summary",
    label: "综合报告",
    icon: <FileText className="w-4 h-4" />,
    checkData: (r) => (r ? "green" : "gray"),
  },
  {
    key: "export",
    label: "导出报告",
    icon: <span className="text-sm">📄</span>,
    checkData: (r) => (r ? "green" : "yellow"),
  },
  {
    key: "comparison",
    label: "案例对比",
    icon: <Target className="w-4 h-4" />,
    checkData: (r) => (r ? "green" : "gray"),
  },
  {
    key: "caselibrary",
    label: "命例库",
    icon: <BookUser className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "liuyao",
    label: "六爻",
    icon: <Dices className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "dailyfortune",
    label: "每日运势",
    icon: <Calendar className="w-4 h-4" />,
    checkData: (r) => (r?.ziweiChart ? "green" : "gray"),
  },
  {
    key: "synastry",
    label: "合盘配对",
    icon: <span className="text-base">💑</span>,
    checkData: () => "green",
  },
  {
    key: "nameAnalysis",
    label: "姓名学",
    icon: <span className="text-sm">📛</span>,
    checkData: () => "green",
  },
  {
    key: "aiChat",
    label: "AI对话",
    icon: <span className="text-base">🤖</span>,
    checkData: () => "green",
  },
  {
    key: "fengshuiYang",
    label: "阳宅风水",
    icon: <Home className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "fengshuiYin",
    label: "阴宅风水",
    icon: <Mountain className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "graveRelocation",
    label: "迁坟计算",
    icon: <MoveRight className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "fengshuiLibrary",
    label: "风水古籍",
    icon: <BookOpen className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "fengshuiHomeLayout",
    label: "住宅布局",
    icon: <Home className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "fengshuiStoreLayout",
    label: "门店布局",
    icon: <Store className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "fengshuiOpenDate",
    label: "开业择日",
    icon: <Calendar className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "cesarean",
    label: "剖腹产择日",
    icon: <Baby className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "dataManage",
    label: "数据管理",
    icon: <Database className="w-4 h-4" />,
    checkData: () => "green",
  },
  {
    key: "account",
    label: "账户",
    icon: <UserCircle2 className="w-4 h-4" />,
    checkData: () => "green",
  },
];

function StatusDot({ status }: { status: "green" | "yellow" | "gray" }) {
  const colors = {
    green: "#51cf66",
    yellow: "#ffd700",
    gray: "#555570",
  };
  return (
    <span
      className="w-2 h-2 rounded-full shrink-0"
      style={{ backgroundColor: colors[status] }}
    />
  );
}

export default function SideNav({ activePanel, onPanelChange, report, loading, compact }: SideNavProps) {
  const [collapsed, setCollapsed] = useState(false);
  const { enforce, hasModule, isModuleHidden } = useLicenseStore();
  // enforce===true 时未授权模块置灰上锁（仍可点击 → 进入 ModuleGate 激活卡）；
  // enforce!==true（dev）时 hasModule 恒 true，全模块正常显示。
  const isLocked = (key: PanelKey) => enforce === true && !isPanelAuthorized(key, hasModule);

  // 后台模块隐藏：① 面板 id 被直接隐藏（前台功能模块：奇门/六爻/合婚等）→ 隐藏；
  // ② 授权映射模块全部 hidden → 隐藏。overview 永显；仅控入口可见性，不影响直接访问。
  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.key === 'overview') return true;
    if (isModuleHidden(item.key)) return false;
    const mod = PANEL_MODULE[item.key];
    if (!mod) return true;
    const mods = Array.isArray(mod) ? mod : [mod];
    return !mods.every((m) => isModuleHidden(m));
  });
  // 当前激活面板被隐藏时回退总览（避免停留在不可见页面）
  React.useEffect(() => {
    if (activePanel !== 'overview' && !visibleItems.some((i) => i.key === activePanel)) {
      onPanelChange('overview');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePanel]);

  // 紧凑模式（移动端底部Tab栏）
  if (compact) {
    return (
      <nav className="flex items-center gap-0.5 px-2 py-1.5 border-t border-theme bg-theme-elevated overflow-x-auto" style={{ minHeight: "56px" }}>
        {visibleItems.map((item) => {
          const isActive = activePanel === item.key;
          const status = loading && item.key !== "overview" ? "yellow" : item.checkData(report);
          const locked = isLocked(item.key);
          return (
            <button
              key={item.key}
              onClick={() => onPanelChange(item.key)}
              {...hoverPrefetchProps(item.key)}
              title={locked ? "该模块需激活授权" : undefined}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer shrink-0 ${
                isActive
                  ? "nav-item-active text-slate-100"
                  : "text-slate-400 hover:bg-[#15152a] hover:text-slate-300"
              } ${locked ? "opacity-45" : ""}`}
            >
              <span className={isActive ? "text-amber-400 nav-icon" : ""}>{locked ? <Lock className="w-4 h-4" /> : item.icon}</span>
              <span className="text-[11px] font-sans font-medium leading-none">{item.label}</span>
              <StatusDot status={status} />
            </button>
          );
        })}
      </nav>
    );
  }

  // 标准模式（桌面/平板侧栏）
  return (
    <nav
      className={`flex md:flex-col gap-1 md:gap-0.5 p-2 border-r border-theme bg-theme-elevated md:overflow-y-auto overflow-x-auto md:overflow-x-hidden ${
        collapsed ? "md:w-16" : "md:w-16 lg:w-44"
      }`}
      style={{ minHeight: "100%" }}
    >
      {/* 折叠/展开按钮（仅桌面显示） */}
      <button
        onClick={() => setCollapsed(c => !c)}
        title={collapsed ? "展开侧栏" : "收起侧栏"}
        className="hidden md:flex items-center justify-center w-full py-1.5 mb-0.5 rounded-lg text-slate-500 hover:bg-[#15152a] hover:text-slate-300 cursor-pointer transition-colors shrink-0"
      >
        {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
      </button>
      {visibleItems.map((item) => {
        const isActive = activePanel === item.key;
        const status = loading && item.key !== "overview" ? "yellow" : item.checkData(report);
        const locked = isLocked(item.key);

        return (
          <button
            key={item.key}
            onClick={() => onPanelChange(item.key)}
            {...hoverPrefetchProps(item.key)}
            title={locked ? "该模块需激活授权" : undefined}
            className={`flex items-center rounded-lg transition-all cursor-pointer py-2.5 shrink-0 ${
              collapsed ? "justify-center px-1" : "gap-2.5 px-3 text-left"
            } ${
              isActive
                ? "nav-item-active text-slate-100"
                : "text-slate-400 hover:bg-[#15152a] hover:text-slate-300"
            } ${locked ? "opacity-45" : ""}`}
          >
            <span className={isActive ? "text-amber-400 nav-icon" : ""}>{locked ? <Lock className="w-4 h-4" /> : item.icon}</span>
            <span className={`${collapsed ? "hidden" : "hidden lg:inline"} text-[13px] font-sans font-medium`}>
              {item.label}
            </span>
            <span className={`${collapsed ? "hidden" : "hidden lg:inline"} ml-auto`}>
              <StatusDot status={status} />
            </span>
            {/* Mobile: show dot inline */}
            <span className={`${collapsed ? "hidden" : "lg:hidden"} ml-1`}>
              <StatusDot status={status} />
            </span>
          </button>
        );
      })}
    </nav>
  );
}
