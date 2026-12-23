/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ScoreDisplay — 统一评分显示组件
 * 支持：数字+进度条 / 星级 / 颜色编码
 */

import React from "react";

export type ScoreMode = "bar" | "stars" | "color";

interface ScoreDisplayProps {
  score: number;          // 0-100
  label?: string;
  mode?: ScoreMode;
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
}

const gradeColor = (score: number): string => {
  if (score >= 70) return "#51cf66";   // 绿
  if (score >= 40) return "#ffd43b";   // 黄
  return "#ff6b6b";                     // 红
};

const gradeLabel = (score: number): string => {
  if (score >= 85) return "极佳";
  if (score >= 70) return "良好";
  if (score >= 55) return "中等";
  if (score >= 40) return "偏弱";
  return "凶";
};

const toStars = (score: number): number => {
  return Math.round((score / 100) * 5 * 2) / 2; // 半星精度
};

export default function ScoreDisplay({
  score,
  label,
  mode = "bar",
  size = "md",
  showValue = true,
}: ScoreDisplayProps) {
  const color = gradeColor(score);
  const stars = toStars(score);

  const heightMap = { sm: "h-1", md: "h-1.5", lg: "h-2" };
  const textMap = { sm: "text-[10px]", md: "text-xs", lg: "text-sm" };

  if (mode === "stars") {
    return (
      <div className="flex items-center gap-1.5">
        {label && <span className={`text-slate-400 ${textMap[size]}`}>{label}</span>}
        <span className={`tracking-wide ${textMap[size]}`} style={{ color }}>
          {"★".repeat(Math.floor(stars))}
          {stars % 1 !== 0 ? "⯪" : ""}
          {"☆".repeat(5 - Math.ceil(stars))}
        </span>
        {showValue && (
          <span className={`text-slate-500 font-mono ${textMap[size]}`}>{score.toFixed(0)}</span>
        )}
      </div>
    );
  }

  if (mode === "color") {
    return (
      <div className="flex items-center gap-1.5">
        {label && <span className={`text-slate-400 ${textMap[size]}`}>{label}</span>}
        <span
          className={`font-bold font-mono ${textMap[size]}`}
          style={{ color }}
        >
          {score.toFixed(0)}
        </span>
        <span className={`text-slate-500 ${textMap[size]}`}>{gradeLabel(score)}</span>
      </div>
    );
  }

  // bar mode
  return (
    <div className="flex flex-col gap-0.5 w-full">
      {(label || showValue) && (
        <div className="flex items-center justify-between">
          {label && <span className={`text-slate-400 ${textMap[size]}`}>{label}</span>}
          {showValue && (
            <span className={`font-mono font-semibold ${textMap[size]}`} style={{ color }}>
              {score.toFixed(0)}
            </span>
          )}
        </div>
      )}
      <div className={`w-full ${heightMap[size]} bg-slate-900 rounded-full overflow-hidden`}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${Math.max(2, Math.min(100, score))}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
