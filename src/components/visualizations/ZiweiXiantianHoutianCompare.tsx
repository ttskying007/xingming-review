/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数·先天后天对比可视化
 * 左右两个简化宫格对比，评分条 + 星曜差异展示
 */

import React, { useMemo } from "react";
import type { XiantianHoutianComparison } from "../../engine/ziwei/ziwei_xiantian_houtian.ts";

interface Props {
  comparison: XiantianHoutianComparison;
  compact?: boolean;
}

const COLOR_XIANTIAN = "#ffd700";
const COLOR_HOUTIAN = "#4a9eff";
const COLOR_BALANCE = "#9b59b6";
const COLOR_COMMON = "#8a8aaa";
const COLOR_UNIQUE_MING = "#ffd700";
const COLOR_UNIQUE_SHEN = "#4a9eff";

export default function ZiweiXiantianHoutianCompare({ comparison, compact }: Props) {
  const { minggongPalace: ming, shengongPalace: shen, starDifference, score } = comparison;

  const maxScore = 100;

  const starList = useMemo(() => {
    const items: { name: string; color: string; label: string }[] = [];
    for (const s of starDifference.common) items.push({ name: s, color: COLOR_COMMON, label: "共有" });
    for (const s of starDifference.uniqueToMing) items.push({ name: s, color: COLOR_UNIQUE_MING, label: "先天" });
    for (const s of starDifference.uniqueToShen) items.push({ name: s, color: COLOR_UNIQUE_SHEN, label: "后天" });
    return items;
  }, [starDifference]);

  const mingAux = ming.auxStars.slice(0, 3); // trunc-ok: 先天/后天对比只取前 3 颗辅星（布局配额）
  const shenAux = shen.auxStars.slice(0, 3); // trunc-ok: 先天/后天对比只取前 3 颗辅星（布局配额）

  // SVG layout constants
  const cardW = 180;
  const cardH = 130;
  const gap = compact ? 30 : 80;
  const totalW = cardW * 2 + gap;
  const leftX = 10;
  const rightX = leftX + cardW + gap;
  const cardY = 10;
  const barY = cardY + cardH + 16;
  const barH = 10;
  const barW = totalW - 20;
  const totalH = barY + 60;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        width="100%"
        preserveAspectRatio="xMidYMid meet"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* 先天（命宫）卡片 */}
        <rect x={leftX} y={cardY} width={cardW} height={cardH} rx={6} fill="rgba(255,215,0,0.08)" stroke="rgba(255,215,0,0.25)" strokeWidth={1} />
        <text x={leftX + 8} y={cardY + 18} fontSize={11} fontWeight="bold" fill={COLOR_XIANTIAN}>命宫（先天）</text>
        <text x={leftX + 8} y={cardY + 34} fontSize={9} fill="#a0a0b0">{ming.name} · {ming.dizhi}</text>
        {/* 主星 */}
        {ming.mainStars.map((s, i) => (
          <g key={s}>
            <rect x={leftX + 8 + i * 36} y={cardY + 40} width={32} height={14} rx={3} fill="rgba(255,215,0,0.12)" stroke="rgba(255,215,0,0.3)" strokeWidth={0.5} />
            <text x={leftX + 24 + i * 36} y={cardY + 50} fontSize={8} fontWeight="bold" fill={COLOR_XIANTIAN} textAnchor="middle">{s}</text>
          </g>
        ))}
        {/* 辅星 */}
        {mingAux.map((s, i) => (
          <text key={s} x={leftX + 8 + i * 30} y={cardY + 70} fontSize={7} fill="#6ee7b7">{s}</text>
        ))}
        {/* 亮度分 */}
        <text x={leftX + 8} y={cardY + 86} fontSize={9} fill="#a0a0b0">亮度分: <tspan fill={COLOR_XIANTIAN} fontWeight="bold">{ming.brightnessScore}</tspan></text>
        {/* 评分 */}
        <text x={leftX + 8} y={cardY + 102} fontSize={9} fill={COLOR_XIANTIAN} fontFamily="monospace">先天分: {score.xiantian}</text>
        {/* 亮度等级 */}
        <text x={leftX + 8} y={cardY + 118} fontSize={8} fill="#8a8aaa">{ming.brightness}</text>

        {/* 后天（身宫）卡片 */}
        <rect x={rightX} y={cardY} width={cardW} height={cardH} rx={6} fill="rgba(74,158,255,0.08)" stroke="rgba(74,158,255,0.25)" strokeWidth={1} />
        <text x={rightX + 8} y={cardY + 18} fontSize={11} fontWeight="bold" fill={COLOR_HOUTIAN}>身宫（后天）</text>
        <text x={rightX + 8} y={cardY + 34} fontSize={9} fill="#a0a0b0">{shen.name} · {shen.dizhi}</text>
        {shen.mainStars.map((s, i) => (
          <g key={s}>
            <rect x={rightX + 8 + i * 36} y={cardY + 40} width={32} height={14} rx={3} fill="rgba(74,158,255,0.12)" stroke="rgba(74,158,255,0.3)" strokeWidth={0.5} />
            <text x={rightX + 24 + i * 36} y={cardY + 50} fontSize={8} fontWeight="bold" fill={COLOR_HOUTIAN} textAnchor="middle">{s}</text>
          </g>
        ))}
        {shenAux.map((s, i) => (
          <text key={s} x={rightX + 8 + i * 30} y={cardY + 70} fontSize={7} fill="#6ee7b7">{s}</text>
        ))}
        <text x={rightX + 8} y={cardY + 86} fontSize={9} fill="#a0a0b0">亮度分: <tspan fill={COLOR_HOUTIAN} fontWeight="bold">{shen.brightnessScore}</tspan></text>
        <text x={rightX + 8} y={cardY + 102} fontSize={9} fill={COLOR_HOUTIAN} fontFamily="monospace">后天分: {score.houtian}</text>
        <text x={rightX + 8} y={cardY + 118} fontSize={8} fill="#8a8aaa">{shen.brightness}</text>

        {/* 中间虚线连接 + 星曜差异 */}
        {!compact && (
          <>
            <line x1={leftX + cardW} y1={cardY + 20} x2={rightX} y2={cardY + 20} stroke="#444" strokeWidth={1} strokeDasharray="4,4" />
            <line x1={leftX + cardW} y1={cardY + 50} x2={rightX} y2={cardY + 50} stroke="#444" strokeWidth={1} strokeDasharray="4,4" />
            <line x1={leftX + cardW} y1={cardY + 80} x2={rightX} y2={cardY + 80} stroke="#444" strokeWidth={1} strokeDasharray="4,4" />
            {/* 星曜差异 */}
            {starList.map((s, i) => (
              <text key={i} x={leftX + cardW + 4} y={cardY + 36 + i * 11} fontSize={8} fill={s.color}>
                {s.label === "共有" ? "●" : s.label === "先天" ? "◆" : "◇"} {s.name}
              </text>
            ))}
          </>
        )}

        {/* 评分条 */}
        {/* 先天评分条 */}
        <rect x={leftX} y={barY} width={barW} height={barH} rx={3} fill="rgba(255,255,255,0.06)" />
        {/* B4497：空宫（null）⇒ 不画条、写"未判"，不再用 0/100 的编造刻度 */}
        {score.xiantian === null ? null : (
          <rect x={leftX} y={barY} width={barW * (score.xiantian / maxScore)} height={barH} rx={3} fill={COLOR_XIANTIAN} opacity={0.6} />
        )}
        <text x={leftX + 2} y={barY - 3} fontSize={8} fill={COLOR_XIANTIAN}>先天 {score.xiantian === null ? "未判" : score.xiantian}</text>
        {/* 后天评分条 */}
        <rect x={leftX} y={barY + 18} width={barW} height={barH} rx={3} fill="rgba(255,255,255,0.06)" />
        {score.houtian === null ? null : (
          <rect x={leftX} y={barY + 18} width={barW * (score.houtian / maxScore)} height={barH} rx={3} fill={COLOR_HOUTIAN} opacity={0.6} />
        )}
        <text x={leftX + 2} y={barY + 15} fontSize={8} fill={COLOR_HOUTIAN}>后天 {score.houtian === null ? "未判" : score.houtian}</text>
        {/* 平衡度条 */}
        <rect x={leftX} y={barY + 36} width={barW} height={barH} rx={3} fill="rgba(255,255,255,0.06)" />
        {score.balance === null ? null : (
          <rect x={leftX} y={barY + 36} width={barW * (score.balance / maxScore)} height={barH} rx={3} fill={COLOR_BALANCE} opacity={0.6} />
        )}
        <text x={leftX + 2} y={barY + 33} fontSize={8} fill={COLOR_BALANCE}>平衡度 {score.balance === null ? "未判" : score.balance}</text>
      </svg>

      {/* 底部摘要 */}
      <div className="flex flex-wrap gap-2 mt-1 px-1">
        {starDifference.uniqueToMing.map((s) => (
          <span key={s} className="text-[11px] text-amber-400 opacity-80">先天:{s}</span>
        ))}
        {starDifference.uniqueToShen.map((s) => (
          <span key={s} className="text-[11px] text-sky-400 opacity-80">后天:{s}</span>
        ))}
        {starDifference.common.map((s) => (
          <span key={s} className="text-[11px] text-slate-400 opacity-80">共有:{s}</span>
        ))}
      </div>
    </div>
  );
}
