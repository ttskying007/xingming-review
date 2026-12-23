/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 顶栏：命主信息 | 综合评分 | 置信度 | 主题切换 | 设置
 */

import React from "react";
import { Settings, Loader2 } from "lucide-react";
import type { FullXMSYReport } from "../../engine/types.ts";
import { t } from "../../utils/i18n.ts";
import { Button } from "../ui/button.tsx";
import { THEME_ICONS, THEME_MODES } from "../../hooks/useThemeMode.ts";
import type { ThemeMode } from "../../hooks/useThemeMode.ts";

interface TopBarProps {
  report: FullXMSYReport | null;
  loading: boolean;
  themeMode: ThemeMode;
  onCycleTheme: () => void;
  onOpenSettings: () => void;
  birthDate?: string;
  birthTime?: string;
  gender?: string;
}

function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = clamped >= 70 ? "#51cf66" : clamped >= 50 ? "#ffd700" : "#ff6b6b";

  return (
    <div className="relative w-12 h-12 flex items-center justify-center">
      <svg className="absolute inset-0 -rotate-90" viewBox="0 0 40 40" width={48} height={48}>
        <circle cx={20} cy={20} r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={3} />
        <circle
          cx={20}
          cy={20}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <span className="text-sm font-mono font-bold" style={{ color }}>
        {clamped}
      </span>
    </div>
  );
}

function ConfidenceBadge({ score }: { score: number }) {
  let level = t('topbar.confidence.low');
  let color = "#ff6b6b";
  let bgColor = "rgba(255,107,107,0.1)";
  if (score >= 75) {
    level = t('topbar.confidence.high');
    color = "#51cf66";
    bgColor = "rgba(81,207,102,0.1)";
  } else if (score >= 50) {
    level = t('topbar.confidence.mid');
    color = "#ffd700";
    bgColor = "rgba(255,215,0,0.1)";
  }
  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono"
      style={{ color, backgroundColor: bgColor, borderColor: `${color}40` }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span>{t('topbar.confidence')} {level}</span>
      <span className="opacity-60">{score.toFixed(0)}%</span>
    </div>
  );
}

export default function TopBar({
  report,
  loading,
  themeMode,
  onCycleTheme,
  onOpenSettings,
  birthDate,
  birthTime,
  gender,
}: TopBarProps) {
  const rawScore = report?.rawScoreSummary;
  const finalScore = report?.synthesisScore ?? rawScore?.finalScore ?? 0;
  const confidence: number | null =
    report?.synthesisJudgement?.confidenceScore ??
    report?.diagnosis?.scores?.chart_stability ??
    null;   // B4495：null = 未测（此前回落 0，等于显示"最差"）

  const birthDisplay = birthDate
    ? `${birthDate} ${birthTime || ""}`
    : report?.inputData?.birthDateTime?.replace("T", " ") || t('status.noData');

  return (
    <header
      className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-theme topbar-gradient"
      style={{ minHeight: "56px" }}
    >
      {/* 左：命主信息 */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-sans">{t('topbar.subject')}</span>
          <span className="text-sm font-sans font-semibold text-slate-200">
            <span className="text-gradient-amber">{gender === "男" ? "♂" : gender === "女" ? "♀" : "○"}</span> {birthDisplay}
          </span>
        </div>
        {report?.astrometricData?.mingGongName && (
          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-500 font-mono">
            <span className="text-slate-600">|</span>
            <span>命宫 {report.astrometricData.mingGongName}</span>
            <span className="text-slate-600">|</span>
            <span>命度 {report.astrometricData.mingDuName || "—"}</span>
          </div>
        )}
      </div>

      {/* 右：评分 + 置信度 + 切换 */}
      <div className="flex items-center gap-3 shrink-0">
        {loading && <Loader2 className="w-4 h-4 accent-ico animate-spin" />}

        {report && (
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-xs text-slate-500 font-sans">{t('topbar.score')}</span>
            <ScoreRing score={finalScore} />
          </div>
        )}

        {/* B4495：置信度 null（未测）时不显示徽标 —— 显示 0 会被读成"零置信" */}
        {report && confidence !== null && confidence > 0 && <ConfidenceBadge score={confidence} />}

        {/* 主题切换（G7.4：原"概览/专业"切换改为主题切换） */}
        <Button
          variant="outline"
          size="sm"
          onClick={onCycleTheme}
          title={`主题：${t(`topbar.theme.${themeMode}`)}（点击切换：${THEME_MODES.map((m) => t(`topbar.theme.${m}`)).join(" → ")}）`}
        >
          {(() => {
            const Icon = THEME_ICONS[themeMode];
            return <Icon className="w-3.5 h-3.5 accent-ico" />;
          })()}
          <span className="text-slate-300">{t(`topbar.theme.${themeMode}`)}</span>
        </Button>

        {/* 设置 */}
        <Button
          variant="outline"
          size="icon-sm"
          onClick={onOpenSettings}
          title="设置"
        >
          <Settings className="w-4 h-4 text-slate-400" />
        </Button>
      </div>
    </header>
  );
}
