/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数命盘 SVG 可视化组件
 * 增强：星曜亮度光环 / 大限·流年·小限叠加Toggle / 三方四正统计 / 年龄滑块 / 详批整合
 * 优化：信息分层显示 / 星曜文字自适应 / 飞星线半透明 / Tooltip增强 / 响应式
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import type { ZiweiChart, ZiweiPalace } from "../../engine/ziwei/ziwei_engine.ts";
import { getWuxingJuName, getShenGongName, getBrightness } from "../../engine/ziwei/ziwei_engine.ts";
import {
  SIHUA_LABELS, MAIN_STAR_NAMES, BRIGHTNESS_SCORES,
  AUX_STAR_SCORES, SHA_STAR_SCORES, DIZHI_INDEX,
} from "../../engine/ziwei/ziwei_stars.ts";
import { SANFANG, DUIGONG, getSanFangSiZheng, TIANGAN, DIZHI } from "../../engine/ziwei/ziwei_palace_config.ts";
import { resolveLiunianGanZhi } from "../../engine/ziwei/ziwei_yearly_strength.ts"; // B512 立春口径流年干支
import {
  calcNatalFlyingStar,
  calcDaxianFlyingStar,
  calcLiunianFlyingStar,
  getPalaceGan,
} from "../../engine/ziwei/ziwei_flying_star.ts";
import type { SihuaType, FlyingStarLayer } from "../../engine/ziwei/ziwei_flying_star.ts";
import { getCurrentXiaoxian } from "../../engine/ziwei/ziwei_xiaoxian.ts";
import { getGusuiReading } from "../../engine/ziwei/ziwei_gusui_readings.ts";
import type { GusuiReading } from "../../engine/ziwei/ziwei_gusui_readings.ts";
import { getPalaceReading } from "../../engine/ziwei/ziwei_readings.ts";
import type { PalaceReading } from "../../engine/ziwei/ziwei_readings.ts";
import { analyzePalaceCombinations } from "../../engine/ziwei/ziwei_combinations.ts";
import type { CombinationResult } from "../../engine/ziwei/ziwei_combinations.ts";
import { organizeMiscStars } from "../../engine/ziwei/misc_star_presenter.ts";
import type { MiscGroup } from "../../engine/ziwei/misc_star_presenter.ts";
import { MISC_STAR_SCORES } from "../../engine/ziwei/ziwei_misc_stars.ts";
import { auditZiweiStars } from "../../engine/ziwei/audit_ziwei_stars.ts";

/** 引擎真实星曜集合（从engine导出，非硬编码） */
const MAIN_STAR_SET = new Set(MAIN_STAR_NAMES);
const SHA_STAR_SET = new Set(Object.keys(SHA_STAR_SCORES));

// ============================================================================
// Props & Types
// ============================================================================

export interface ZiweiChartProps {
  chartData: ZiweiChart;
  currentAge?: number;
  onPalaceClick?: (palaceIndex: number) => void;
  showDaxianSihua?: boolean;
  onToggleDaxianSihua?: (show: boolean) => void;
}

interface LayerToggles { natal: boolean; daxian: boolean; liunian: boolean; xiaoxian: boolean }

/** 信息分层 Toggle */
interface InfoLayerToggles {
  mainStar: boolean;   // 14主星
  auxSha: boolean;     // 辅星
  sha: boolean;        // 煞星
  sihua: boolean;      // 四化标记
  daxian: boolean;     // 大限四化叠加
  flyingStar: boolean; // 飞星弧线
}

// ============================================================================
// Colors
// ============================================================================

const C = {
  mainStar: "#D4AF37", auxStar: "#4A90D9", shaStar: "#E74C3C", sihua: "#9B59B6",
  mingBg: "rgba(212,175,55,0.12)", shenBorder: "#4A90D9", gridLine: "#3a3a5c",
  gridBorder: "#5a5a7c", textLight: "#e0e0e0", textMuted: "#8a8aaa", centerBg: "#0d0d1a",
  palaceBg: "#111128", palaceBgHover: "#1a1a3a", daxianBorder: "#D4AF37",
  sanfangBorder: "#4A90D9", duigongBorder: "#E8872A",
  flyingLu: "#2ECC71", flyingQuan: "#3498DB", flyingKe: "#9B59B6", flyingJi: "#E74C3C",
  liunianBorder: "#FF4444", xiaoxianBorder: "#44BB66", daxianDash: "#FFD700",
} as const;

/** 杂曜分组配色：吉绿/凶红/中天紫/空亡灰 */
const MISC_COLORS: Record<MiscGroup, string> = { ji: "#34d399", xiong: "#f87171", zhongtian: "#c084fc", kongwang: "#94a3b8", unknown: "#94a3b8" };

/** 依杂曜名取分组（供 tooltip / 详批着色） */
function groupOfMisc(stars: string[]): Map<string, MiscGroup> {
  const m = new Map<string, MiscGroup>();
  for (const g of organizeMiscStars(stars)) for (const s of g.stars) m.set(s, g.group);
  return m;
}

const SIHUA_DOT_COLOR: Record<string, string> = {
  "禄": C.flyingLu, "权": C.flyingQuan, "科": C.flyingKe, "忌": C.flyingJi,
};

const PALACE_GRID: { row: number; col: number }[] = [
  { row: 3, col: 2 }, { row: 3, col: 1 }, { row: 3, col: 0 },
  { row: 2, col: 0 }, { row: 1, col: 0 }, { row: 0, col: 0 },
  { row: 0, col: 1 }, { row: 0, col: 2 }, { row: 0, col: 3 },
  { row: 1, col: 3 }, { row: 2, col: 3 }, { row: 3, col: 3 },
];

const GRID = 800, CW = GRID / 4, CH = GRID / 4;
/** viewBox padding: 各边+15%，防止宫位标签溢出 */
const VB_PAD = Math.round(GRID * 0.15); // 120
const VB_X = -VB_PAD, VB_Y = -VB_PAD, VB_W = GRID + VB_PAD * 2, VB_H = GRID + VB_PAD * 2;

const SIHUA_SHORT: Record<string, string> = { "化禄": "禄", "化权": "权", "化科": "科", "化忌": "忌" };
const BRIGHTNESS_SYM: Record<string, string> = { "庙": "★", "旺": "◆", "利": "▲", "平": "", "闲": "▽", "陷": "▼" };
const FLY_HUA_C: Record<SihuaType, string> = { "化禄": C.flyingLu, "化权": C.flyingQuan, "化科": C.flyingKe, "化忌": C.flyingJi };

/** 四化飞星连线配色：禄绿、权红、科蓝、忌黑 */
const LINE_HUA_C: Record<SihuaType, string> = { "化禄": "#2ECC71", "化权": "#E74C3C", "化科": "#3498DB", "化忌": "#111111" };

/** 星名缩写映射（4+颗星时使用） */
const STAR_ABBREV: Record<string, string> = {
  "紫微": "紫", "天机": "机", "太阳": "日", "武曲": "武", "天同": "同",
  "廉贞": "廉", "天府": "府", "太阴": "月", "贪狼": "贪", "巨门": "巨",
  "天相": "相", "天梁": "梁", "七杀": "杀", "破军": "破",
  "文昌": "昌", "文曲": "曲", "左辅": "左", "右弼": "右",
  "天魁": "魁", "天钺": "钺", "禄存": "禄", "天马": "马",
  "擎羊": "羊", "陀罗": "陀", "火星": "火", "铃星": "铃",
  "地空": "空", "地劫": "劫",
};

// ============================================================================
// Helpers
// ============================================================================

function getSihuaLabel(star: string, _p: ZiweiPalace, sihua: ZiweiChart["sihua"]): string | null {
  const m: Record<string, string> = { [sihua.lu]: "禄", [sihua.quan]: "权", [sihua.ke]: "科", [sihua.ji]: "忌" };
  return m[star] ?? null;
}

function palCenter(i: number) {
  const p = PALACE_GRID[i]; if (!p) return { cx: 0, cy: 0 };
  return { cx: p.col * CW + CW / 2, cy: p.row * CH + CH / 2 };
}

/** 飞星弧线 - 更大曲率贝塞尔，避免穿过宫位格 */
function arcPath(a: number, b: number): string {
  const f = palCenter(a), t = palCenter(b);
  if (a === b) return `M ${f.cx} ${f.cy - 10} C ${f.cx - 70} ${f.cy - 90}, ${f.cx + 70} ${f.cy - 90}, ${f.cx} ${f.cy - 10}`;
  const mx = (f.cx + t.cx) / 2, my = (f.cy + t.cy) / 2;
  const dx = t.cx - f.cx, dy = t.cy - f.cy, len = Math.sqrt(dx * dx + dy * dy) || 1;
  // 增大曲率偏移量（0.75 vs 原来0.55，max 150px），控制点跟随率0.5，让弧线绕过宫位格
  const off = Math.min(len * 0.75, 150), nx = -dy / len, ny = dx / len;
  const cpx = mx + nx * off, cpy = my + ny * off;
  return `M ${f.cx} ${f.cy} C ${f.cx + (cpx - f.cx) * 0.5} ${f.cy + (cpy - f.cy) * 0.5}, ${t.cx + (cpx - t.cx) * 0.5} ${t.cy + (cpy - t.cy) * 0.5} ${t.cx} ${t.cy}`;
}

function bFilter(b: string): string | null { return b === "庙" ? "url(#glow-miao)" : b === "旺" ? "url(#glow-wang)" : null; }
/** 使用引擎BRIGHTNESS_SCORES计算opacity，显式分层 */
function bOpacity(b: string): number {
  if (b === "庙" || b === "旺") return 1;
  if (b === "利" || b === "得") return 1;
  if (b === "平") return 0.8;
  if (b === "闲") return 0.65;
  if (b === "陷" || b === "不") return 0.5;
  const score = BRIGHTNESS_SCORES[b] ?? 50;
  return Math.max(0.4, Math.min(1, score / 80));
}
function bColor(b: string, base: string): string { return b === "庙" ? "#FFD700" : b === "旺" ? "#F0C040" : b === "陷" ? "#777" : base; }
function palaceBrightnessColor(b: string): string {
  if (b === "庙") return "#FFD700";
  if (b === "旺") return "#F0C040";
  if (b === "利" || b === "得") return "#4A90D9";
  if (b === "平") return "#888888";
  return "#8B0000";
}

/** 根据亮度获取边框样式 */
function bStroke(b: string): { stroke: string; width: number; dash?: string; opacity?: number } {
  if (b === "庙") return { stroke: "#FFD700", width: 2.5 };
  if (b === "旺") return { stroke: "#F0C040", width: 2 };
  if (b === "利") return { stroke: "#D4AF3780", width: 1 };
  if (b === "平") return { stroke: "transparent", width: 0 };
  // 闲/陷
  return { stroke: "#666", width: 1, dash: "3 2", opacity: 0.5 };
}

/** 根据辅星/煞星引擎评分推导亮度（非硬编码） */
function scoreToBrightness(score: number): string {
  if (score >= 70) return "庙";
  if (score >= 55) return "旺";
  if (score >= 40) return "利";
  if (score >= 25) return "平";
  if (score >= 10) return "闲";
  return "陷";
}

/**
 * 逐年列表流年干支（公历年整口径）。
 * B512 诚实标注：逐年标签列表为全年窗展示，1/1~立春段与引擎立春口径差一年
 * （误差窗约 34 天）；当前流年标注走 getLiunianGanZhiNow（立春当日口径）。
 */
function getLiunianGanZhiList(year: number): { gan: string; zhi: string } {
  const ganIdx = ((year - 4) % 10 + 10) % 10;
  const zhiIdx = ((year - 4) % 12 + 12) % 12;
  return { gan: TIANGAN[ganIdx], zhi: DIZHI[zhiIdx] };
}

/** B512：当前流年干支（立春当日口径，复用 B487 引擎 resolveLiunianGanZhi，
 *  立春前自动回退一年——与流年四化表/流年命宫全链口径一致） */
function getLiunianGanZhiNow(): { gan: string; zhi: string } {
  const now = new Date();
  return resolveLiunianGanZhi(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** 根据星曜数量获取字体大小 */
function getStarFontSize(totalCount: number, isMain: boolean): number {
  if (isMain) {
    if (totalCount <= 2) return 12;
    if (totalCount <= 4) return 10;
    return 9;
  }
  // 辅煞星
  if (totalCount <= 2) return 10;
  if (totalCount <= 4) return 9;
  return 8;
}

/** 获取显示名称（星数多时缩写） */
function getDisplayName(name: string, totalCount: number): string {
  if (totalCount >= 4) return STAR_ABBREV[name] ?? (name.length >= 2 ? name.slice(-1) : name);
  return name;
}

// ============================================================================
// SVG Defs (增强光环)
// ============================================================================

function SvgDefs() {
  return (
    <>
    <style>{`
      @keyframes drawArc { from { stroke-dashoffset: 200; } to { stroke-dashoffset: 0; } }
      @keyframes pulseLu { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }
      @keyframes pulseQuan { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }
      @keyframes pulseKe { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }
      @keyframes pulseJi { 0%,100% { opacity: 0.6; } 50% { opacity: 1; } }
      .fly-arc { stroke-dasharray: 200; animation: drawArc 1.5s ease-out forwards; }
      .fly-arrow-lu { animation: pulseLu 2s ease-in-out infinite; }
      .fly-arrow-quan { animation: pulseQuan 2s ease-in-out 0.3s infinite; }
      .fly-arrow-ke { animation: pulseKe 2s ease-in-out 0.6s infinite; }
      .fly-arrow-ji { animation: pulseJi 2s ease-in-out 0.9s infinite; }
      .star-xian-border { stroke-dasharray: 3 2; stroke: #666; stroke-width: 1; fill: none; opacity: 0.5; }
    `}</style>
    <defs>
      {/* 庙：双层光环 - 外圈金色DropShadow + 内圈白色高光 */}
      <filter id="glow-miao" x="-60%" y="-60%" width="220%" height="220%">
        <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#FFD700" floodOpacity="0.9" />
        <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#FFFFFF" floodOpacity="0.5" />
      </filter>
      {/* 旺：单层金色光环 */}
      <filter id="glow-wang" x="-50%" y="-50%" width="200%" height="200%">
        <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#F0C040" floodOpacity="0.7" />
      </filter>
      {(["化禄","化权","化科","化忌"] as SihuaType[]).map(h => (
        <marker key={h} id={`arrow-${h}`} markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M0,0 L6,3 L0,6 Z" fill={LINE_HUA_C[h]} stroke={h === "化忌" ? "#aaaaaa" : "none"} strokeWidth={0.5} />
        </marker>
      ))}
    </defs>
    </>
  );
}

// ============================================================================
// Tooltip Overlay (HTML overlay for rich tooltip)
// ============================================================================

interface TooltipData {
  palace: ZiweiPalace;
  x: number; y: number;
  isMing: boolean; isShen: boolean; isLaiyin: boolean;
  sihua: ZiweiChart["sihua"];
  dxLabel?: string;
  isSanfang: boolean; isDuigong: boolean;
  liunianYears?: string;
  borrowInfo?: { duigongName: string; borrowedStars: string[] };
}

function PalaceTooltip({ data, containerRect }: { data: TooltipData; containerRect: DOMRect | null }) {
  if (!containerRect) return null;
  const { palace, x, y, isMing, isShen, isLaiyin, sihua, dxLabel, isSanfang, isDuigong, liunianYears, borrowInfo } = data;

  // 计算tooltip位置，避免遮挡
  // viewBox含padding，需用VB_W计算缩放并偏移VB_X/VB_Y
  const svgScale = containerRect.width / VB_W;
  let tipX = containerRect.left + (x - VB_X) * svgScale;
  let tipY = containerRect.top + (y - VB_Y) * svgScale - 8;

  // 如果太靠右，向左显示
  const tipWidth = 240;
  if (tipX + tipWidth > window.innerWidth - 10) tipX = window.innerWidth - tipWidth - 10;
  if (tipX < 10) tipX = 10;
  if (tipY < 10) tipY = containerRect.top + (y + CH - VB_Y) * svgScale + 8;

  const allStars = [...palace.mainStars, ...palace.auxStars, ...palace.shaStars, ...(palace.miscStars ?? [])];

  return (
    <div
      className="fixed z-[9999] pointer-events-none"
      style={{
        left: tipX, top: tipY,
        transform: "translateY(-100%)",
        maxWidth: 260,
      }}
    >
      <div className="rounded-lg px-3 py-2 shadow-xl border" style={{
        background: "rgba(16,16,40,0.96)",
        borderColor: isMing ? C.mainStar : isShen ? C.shenBorder : C.gridBorder,
        backdropFilter: "blur(8px)",
      }}>
        <div className="flex items-center gap-2 mb-1">
          <span className="font-bold text-sm" style={{ color: isMing ? C.mainStar : C.textLight, fontFamily: "serif" }}>
            {palace.name}
          </span>
          <span className="text-xs" style={{ color: C.textMuted }}>（{palace.dizhi}）</span>
          {isMing && <span className="text-[10px] px-1 rounded" style={{ background: `${C.mainStar}30`, color: C.mainStar }}>命宫</span>}
          {isShen && <span className="text-[10px] px-1 rounded" style={{ background: `${C.shenBorder}30`, color: C.shenBorder }}>身宫</span>}
          {isLaiyin && <span className="text-[10px] px-1 rounded" style={{ background: "rgba(147,51,234,0.2)", color: "#A855F7" }}>来因</span>}
          {isSanfang && <span className="text-[10px]" style={{ color: C.sanfangBorder }}>三合</span>}
          {isDuigong && <span className="text-[10px]" style={{ color: C.duigongBorder }}>对宫</span>}
        </div>
        <div className="text-[10px] flex flex-col gap-0.5">
          <div><span style={{ color: C.textMuted }}>主星：</span>
            {palace.mainStars.length > 0 ? palace.mainStars.map(s => {
              const brt = getBrightness(s, palace.index);
              const sym = BRIGHTNESS_SYM[brt] ?? "";
              const tag = getSihuaLabel(s, palace, sihua);
              return (
                <span key={s} className="mr-1" style={{ color: bColor(brt, C.mainStar) }}>
                  {s}{sym && <sup style={{ fontSize: 7 }}>{sym}</sup>}{tag && <span style={{ color: C.sihua, fontSize: 9 }}>({tag})</span>}
                </span>
              );
            }) : <span style={{ color: C.textMuted }}>空宫</span>}
          </div>
          {palace.auxStars.length > 0 && (
            <div><span style={{ color: C.textMuted }}>辅星：</span>
              {palace.auxStars.map(s => <span key={s} className="mr-1" style={{ color: C.auxStar }}>{s}</span>)}
            </div>
          )}
          {palace.shaStars.length > 0 && (
            <div><span style={{ color: C.textMuted }}>煞星：</span>
              {palace.shaStars.map(s => <span key={s} className="mr-1" style={{ color: C.shaStar }}>{s}</span>)}
            </div>
          )}
          {(palace.miscStars ?? []).length > 0 && (() => {
            const gMap = groupOfMisc(palace.miscStars);
            return (
              <div><span style={{ color: C.textMuted }}>杂曜：</span>
                {palace.miscStars.map(s => {
                  const g = gMap.get(s) ?? "unknown";
                  const sc = MISC_STAR_SCORES[s];
                  return (
                    <span key={s} className="mr-1" style={{ color: MISC_COLORS[g] }}>
                      {s}{sc !== undefined && <span style={{ fontSize: 8, opacity: 0.75 }}>({sc > 0 ? "+" : ""}{sc})</span>}
                    </span>
                  );
                })}
              </div>
            );
          })()}
          <div><span style={{ color: C.textMuted }}>亮度：</span><span style={{ color: C.textLight }}>{palace.brightness}</span></div>
          {palace.sihua.length > 0 && <div><span style={{ color: C.textMuted }}>四化：</span><span style={{ color: C.sihua }}>{palace.sihua.join("、")}</span></div>}
          {dxLabel && <div><span style={{ color: C.textMuted }}>大限：</span><span style={{ color: C.daxianBorder }}>{dxLabel}</span></div>}
          {liunianYears && <div><span style={{ color: C.textMuted }}>流年经过：</span><span style={{ color: C.liunianBorder, fontSize: 9 }}>{liunianYears}</span></div>}
          {borrowInfo && borrowInfo.borrowedStars.length > 0 && (
            <div><span style={{ color: C.textMuted }}>借对宫({borrowInfo.duigongName})：</span>
              <span style={{ color: "#A855F7", fontSize: 9 }}>{borrowInfo.borrowedStars.join("、")}</span>
            </div>
          )}
        </div>
        {allStars.length > 4 && (
          <div className="mt-1 pt-1 border-t border-[#2a2a4e] text-[11px]" style={{ color: C.textMuted }}>
            共 {allStars.length} 颗星曜
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// Palace Cell (优化: 信息分层 + 字体自适应 + 布局优化)
// ============================================================================

interface CellProps {
  palace: ZiweiPalace; x: number; y: number; w: number; h: number;
  isMing: boolean; isShen: boolean; isDaxian: boolean; isLaiyin: boolean;
  isHover: boolean; isSel: boolean; isSanfang: boolean; isDuigong: boolean;
  isLiunianMing: boolean; isXiaoxian: boolean;
  sihua: ZiweiChart["sihua"]; dxLabels: Map<string, string> | null; showDx: boolean;
  layers: LayerToggles; dxLabel?: string;
  liunianSihuaLabels: Map<string, string> | null;
  infoLayers: InfoLayerToggles;
  isEmpty: boolean; borrowStars: string[]; duigongName: string;
  onHover: (i: number | null) => void; onClick: (i: number) => void;
}

const PalaceCell: React.FC<CellProps> = ({
  palace, x, y, w, h, isMing, isShen, isDaxian, isLaiyin, isHover, isSel, isSanfang, isDuigong,
  isLiunianMing, isXiaoxian, sihua, dxLabels, showDx, layers, dxLabel, liunianSihuaLabels,
  infoLayers, isEmpty, borrowStars, duigongName, onHover, onClick,
}) => {
  const bg = isHover || isSel ? C.palaceBgHover : C.palaceBg;
  let bc: string = C.gridLine, bw = 0.8, bd: string | undefined;

  if (isSel) { bc = "#fff"; bw = 2; }
  else if (isSanfang) { bc = C.sanfangBorder; bw = 2; bd = "4 2"; }
  else if (isDuigong) { bc = C.duigongBorder; bw = 2; bd = "4 2"; }
  else if (isLiunianMing && layers.liunian) { bc = C.liunianBorder; bw = 2; bd = "5 3"; }
  else if (isXiaoxian && layers.xiaoxian) { bc = C.xiaoxianBorder; bw = 2; bd = "5 3"; }
  else if (isDaxian && layers.daxian) { bc = C.daxianDash; bw = 2.5; bd = "6 3"; }
  else if (isLaiyin) { bc = "#A855F7"; bw = 2.2; }
  else if (isShen) { bc = C.shenBorder; bw = 2.2; }
  else if (isMing) { bc = C.mainStar; bw = 2.5; }

  const pad = 3, hdrH = 18;

  // 分类星曜
  const mainStarItems: { name: string; color: string; tag: string | null; dxTag: string | null; lyTag: string | null; brt: string }[] = [];
  const auxShaItems: { name: string; color: string; tag: string | null; dxTag: string | null; lyTag: string | null; brt: string; isSha: boolean }[] = [];
  const sihuaItems: { star: string; label: string; isDx: boolean }[] = [];

  for (const s of palace.mainStars) {
    const starBrt = getBrightness(s, palace.index);
    const tag = getSihuaLabel(s, palace, sihua);
    const dxTag = dxLabels?.get(s) ?? null;
    const lyTag = liunianSihuaLabels?.get(s) ?? null;
    mainStarItems.push({ name: s, color: bColor(starBrt, C.mainStar), tag, dxTag, lyTag, brt: starBrt });
    if (tag) sihuaItems.push({ star: s, label: tag, isDx: false });
    if (dxTag && showDx) sihuaItems.push({ star: s, label: `⊙${dxTag}`, isDx: true });
  }
  for (const s of palace.auxStars) {
    const auxScore = AUX_STAR_SCORES[s] ?? 30;
    const tag = getSihuaLabel(s, palace, sihua);
    const dxTag = dxLabels?.get(s) ?? null;
    const lyTag = liunianSihuaLabels?.get(s) ?? null;
    auxShaItems.push({ name: s, color: C.auxStar, tag, dxTag, lyTag, brt: scoreToBrightness(auxScore), isSha: false });
    if (tag) sihuaItems.push({ star: s, label: tag, isDx: false });
    if (dxTag && showDx) sihuaItems.push({ star: s, label: `⊙${dxTag}`, isDx: true });
  }
  for (const s of palace.shaStars) {
    const shaScore = SHA_STAR_SCORES[s] ?? 20;
    const tag = getSihuaLabel(s, palace, sihua);
    const dxTag = dxLabels?.get(s) ?? null;
    const lyTag = liunianSihuaLabels?.get(s) ?? null;
    auxShaItems.push({ name: s, color: C.shaStar, tag, dxTag, lyTag, brt: scoreToBrightness(shaScore), isSha: true });
    if (tag) sihuaItems.push({ star: s, label: tag, isDx: false });
    if (dxTag && showDx) sihuaItems.push({ star: s, label: `⊙${dxTag}`, isDx: true });
  }

  const renderAuxShaItems = auxShaItems.filter(s => infoLayers.sha || !s.isSha);
  const totalStarCount = mainStarItems.length + renderAuxShaItems.length;

  // 杂曜分组（吉青/凶红/中天紫/空亡灰），星多时缩写
  const miscGroups = organizeMiscStars(palace.miscStars ?? []);
  const miscAll = miscGroups.flatMap(g => g.stars.map(s => ({ s, group: g.group })));
  const miscAbbrev = (name: string) => miscAll.length > 4 && name.length > 2 ? name.slice(0, 2) + "…" : name;
  const sym = BRIGHTNESS_SYM[palace.brightness] ?? "";

  // 字体大小自适应：星曜数量>4时，字号缩小20%防止遮挡
  const fontScale = totalStarCount > 4 ? 0.8 : 1;
  const mainFontSize = getStarFontSize(totalStarCount, true) * fontScale;
  const auxFontSize = getStarFontSize(totalStarCount, false) * fontScale;

  // 布局计算
  const contentY = y + pad + hdrH;
  const mainRowH = mainFontSize + 4;
  const auxRowH = auxFontSize + 3;
  const sihuaRowH = 12;

  // 可用高度
  const availH = h - hdrH - pad * 2 - (dxLabel ? 14 : 0);
  // 主星行高预算
  const mainBlockH = infoLayers.mainStar ? Math.min(mainStarItems.length > 0 ? mainRowH + 2 : 0, availH * 0.4) : 0;
  const auxBlockH = infoLayers.auxSha ? Math.min(renderAuxShaItems.length > 0 ? auxRowH * Math.ceil(renderAuxShaItems.length / 2) + 2 : 0, availH * 0.35) : 0;
  const sihuaBlockH = infoLayers.sihua && sihuaItems.length > 0 ? sihuaRowH + 2 : 0;

  const tip = [
    `${palace.name}（${palace.dizhi}）`, `主星：${palace.mainStars.join("、") || "空宫"}`,
    `辅星：${palace.auxStars.join("、") || "无"}`, `煞星：${palace.shaStars.join("、") || "无"}`,
    `亮度：${palace.brightness}`,
    palace.sihua.length > 0 ? `四化：${palace.sihua.join("、")}` : "",
    dxLabel ? `大限：${dxLabel}` : "",
    isSanfang ? "◆ 三合宫" : "", isDuigong ? "◆ 对宫（冲）" : "",
  ].filter(Boolean).join("\n");

  // 截断标记
  const maxMainShow = Math.max(1, Math.floor(mainBlockH / mainRowH));
  const maxAuxShow = Math.max(1, Math.floor(auxBlockH / auxRowH) * 2);
  const mainShow = mainStarItems.slice(0, maxMainShow);
  const auxShow = renderAuxShaItems.slice(0, maxAuxShow);
  const mainOverflow = mainStarItems.length - mainShow.length;
  const auxOverflow = renderAuxShaItems.length - auxShow.length;

  return (
    <g className="cursor-pointer" onMouseEnter={() => onHover(palace.index)} onMouseLeave={() => onHover(null)} onClick={() => onClick(palace.index)}>
      {/* 空宫虚线背景 */}
      {isEmpty && <rect x={x + 2} y={y + 2} width={w - 4} height={h - 4} fill="none" stroke="#555" strokeWidth={0.8} strokeDasharray="4 3" rx={2} opacity={0.4} />}
      <rect x={x} y={y} width={w} height={h} fill={isMing ? C.mingBg : bg} stroke={bc} strokeWidth={bw} strokeDasharray={bd} rx={2} opacity={isEmpty ? 0.85 : 1} />
      {/* 头部：宫名 + 地支 + 亮度符号 */}
      {isDuigong && <text x={x + w / 2} y={y + 11} textAnchor="middle" fill={C.duigongBorder} fontSize={8} fontWeight="bold">冲</text>}
      <text x={x + pad + 2} y={y + pad + 11} fill={isMing ? C.mainStar : C.textLight} fontSize={11} fontWeight="bold" fontFamily="serif">{palace.name}</text>
      <text x={x + w - pad - 2} y={y + pad + 11} textAnchor="end" fill={C.textMuted} fontSize={9} fontFamily="serif">
        {palace.dizhi}{sym && <tspan fill={C.mainStar} fontSize={8}>{" "}{sym}</tspan>}
      </text>

      {/* 第1层：主星（独占行，较大字体）+ 陷星虚线框 */}
      {infoLayers.mainStar && mainShow.length > 0 && mainShow.map((star, si) => {
        const sx = x + pad + 4 + si * ((w - pad * 2) / Math.max(mainShow.length, 2));
        const sy = contentY + mainFontSize;
        const filt = bFilter(star.brt), op = bOpacity(star.brt);
        const displayName = getDisplayName(star.name, totalStarCount);
        const isXian = star.brt === "陷" || star.brt === "不";
        return (
          <g key={`m-${palace.index}-${star.name}`} opacity={op}>
            {isXian && <rect x={sx - 2} y={sy - mainFontSize + 1} width={displayName.length * mainFontSize * 0.65 + 4} height={mainFontSize + 2} rx={2} className="star-xian-border" />}
            <text x={sx} y={sy} fill={star.color} fontSize={mainFontSize} fontFamily="serif" fontWeight="bold" filter={filt ?? undefined}>
              <title>{star.name}</title>
              {displayName}
            </text>
            {/* 亮度符号上标 */}
            {BRIGHTNESS_SYM[star.brt] && (
              <text x={sx + displayName.length * mainFontSize * 0.6 + 2} y={sy - mainFontSize * 0.4} fill={star.color} fontSize={mainFontSize * 0.6} opacity={0.8}>
                {BRIGHTNESS_SYM[star.brt]}
              </text>
            )}
          </g>
        );
      })}
      {infoLayers.mainStar && mainOverflow > 0 && (
        <text x={x + w - pad - 2} y={contentY + mainFontSize} textAnchor="end" fill={C.textMuted} fontSize={7}>
          <title>{mainStarItems.slice(maxMainShow).map(s => s.name).join("、")}</title>
          ...
        </text>
      )}

      {/* 第2层：辅煞星（较小字体） */}
      {infoLayers.auxSha && auxShow.length > 0 && (() => {
        const rows: typeof auxShow[] = [];
        for (let i = 0; i < auxShow.length; i += 2) rows.push(auxShow.slice(i, i + 2));
        return rows.map((row, ri) => row.map((star, si) => {
          const sx = x + pad + 4 + si * ((w - pad * 2) / 2);
          const sy = contentY + mainBlockH + ri * auxRowH + auxFontSize;
          const op = bOpacity(star.brt);
          const displayName = getDisplayName(star.name, totalStarCount);
          return (
            <g key={`a-${palace.index}-${star.name}`} opacity={op}>
              <text x={sx} y={sy} fill={star.color} fontSize={auxFontSize} fontFamily="serif">
                <title>{star.name}</title>
                {displayName}
              </text>
            </g>
          );
        }));
      })()}
      {infoLayers.auxSha && auxOverflow > 0 && (
        <text x={x + w - pad - 2} y={contentY + mainBlockH + auxBlockH - 2} textAnchor="end" fill={C.textMuted} fontSize={7}>
          <title>{renderAuxShaItems.slice(maxAuxShow).map(s => s.name).join("、")}</title>
          ...
        </text>
      )}

      {/* 第3层：四化标签（小色块，不用文字） */}
      {infoLayers.sihua && sihuaItems.length > 0 && (() => {
        const showItems = sihuaItems.slice(0, 4);
        return (
          <g>
            {showItems.map((item, i) => {
              const bx = x + pad + 4 + i * 18;
              const by = contentY + mainBlockH + auxBlockH + 2;
              const dotColor = SIHUA_DOT_COLOR[item.label.replace("⊙", "")] ?? C.sihua;
              return (
                <g key={`s-${palace.index}-${item.star}-${item.label}`}>
                  <rect x={bx} y={by} width={15} height={10} rx={2} fill={dotColor} opacity={item.isDx ? 0.4 : 0.25} />
                  <text x={bx + 7.5} y={by + 8} textAnchor="middle" fill={item.isDx ? "#FF8C00" : dotColor} fontSize={7} fontWeight="bold">
                    {item.label.replace("⊙", "")}
                  </text>
                </g>
              );
            })}
            {sihuaItems.length > 4 && (
              <text x={x + pad + 4 + 4 * 18 + 2} y={contentY + mainBlockH + auxBlockH + 10} fill={C.textMuted} fontSize={7}>+{sihuaItems.length - 4}</text>
            )}
          </g>
        );
      })()}

      {/* 第4层：杂曜（每行2颗，最多6颗，超出折叠+N） */}
      {infoLayers.auxSha && miscAll.length > 0 && (() => {
        const showMisc = miscAll.slice(0, 6);
        const miscStartY = contentY + mainBlockH + auxBlockH + sihuaBlockH + 2;
        const rows: typeof showMisc[] = [];
        for (let i = 0; i < showMisc.length; i += 2) rows.push(showMisc.slice(i, i + 2));
        return (
          <g>
            {rows.map((row, ri) => row.map((m, si) => {
              const sx = x + pad + 4 + si * ((w - pad * 2) / 2);
              const sy = miscStartY + ri * 11 + 8;
              const sc = MISC_STAR_SCORES[m.s];
              return (
                <text key={`m-${palace.index}-${m.s}`} x={sx} y={sy} fill={MISC_COLORS[m.group]} fontSize={8} fontFamily="serif">
                  <title>{m.s}{sc !== undefined ? `（${sc > 0 ? "+" : ""}${sc}分）` : ""}</title>
                  {miscAbbrev(m.s)}
                </text>
              );
            }))}
            {miscAll.length > 6 && (
              <text x={x + w - pad - 2} y={miscStartY + 8} textAnchor="end" fill="#64748b" fontSize={7}>
                <title>{miscAll.slice(6).map(m => m.s).join("、")}</title>
                +{miscAll.length - 6}
              </text>
            )}
          </g>
        );
      })()}

      {/* 流年四化标记（叠加显示） */}
      {layers.liunian && mainStarItems.concat(auxShaItems).filter(s => s.lyTag && !s.tag).map((star, i) => {
        const bx = x + pad + 4 + i * 16;
        const by = y + h - pad - (dxLabel ? 16 : 4) - 12;
        return (
          <g key={`ly-${palace.index}-${star.name}`}>
            <circle cx={bx + 4} cy={by + 4} r={2.5} fill={C.liunianBorder} opacity={0.7} />
            <text x={bx + 9} y={by + 8} fill={C.liunianBorder} fontSize={7} fontWeight="bold">◎{star.lyTag}</text>
          </g>
        );
      })}

      {/* 空宫借对宫标识 */}
      {isEmpty && borrowStars.length > 0 && (
        <g>
          <text x={x + w / 2} y={contentY + mainBlockH + 4} textAnchor="middle" fill="#A855F7" fontSize={7} opacity={0.8}>借对宫:{duigongName}</text>
          {borrowStars.slice(0, 3).map((s, i) => {
            const bx = x + pad + 4 + i * ((w - pad * 2) / Math.min(borrowStars.length, 3));
            const by = contentY + mainBlockH + 16;
            return (
              <g key={`bw-${palace.index}-${s}`}>
                <circle cx={bx + 6} cy={by - 3} r={8} fill="none" stroke="#A855F7" strokeWidth={0.8} strokeDasharray="3 2" opacity={0.6} />
                <text x={bx + 6} y={by} textAnchor="middle" fill="#A855F7" fontSize={8} fontFamily="serif" opacity={0.7}>{STAR_ABBREV[s] ?? s}</text>
              </g>
            );
          })}
        </g>
      )}

      {/* 底部：大限年龄 + 特殊宫位角标 */}
      {dxLabel && <text x={x + pad + 2} y={y + h - pad - 2} fill={isDaxian ? C.daxianBorder : C.textMuted} fontSize={8} fontWeight={isDaxian ? "bold" : "normal"}>{dxLabel}</text>}
      {isMing && (
        <g>
          <rect x={x + w - 18} y={y + h - 14} width={16} height={12} rx={2} fill={`${C.mainStar}25`} stroke={C.mainStar} strokeWidth={0.6} />
          <text x={x + w - 10} y={y + h - 4} textAnchor="middle" fill={C.mainStar} fontSize={8} fontWeight="bold">命</text>
        </g>
      )}
      {isShen && !isMing && (
        <g>
          <rect x={x + w - 18} y={y + h - 14} width={16} height={12} rx={2} fill={`${C.shenBorder}25`} stroke={C.shenBorder} strokeWidth={0.6} />
          <text x={x + w - 10} y={y + h - 4} textAnchor="middle" fill={C.shenBorder} fontSize={8} fontWeight="bold">身</text>
        </g>
      )}
      {isLaiyin && (
        <g>
          <rect x={x + 2} y={y + h - 14} width={22} height={12} rx={2} fill="rgba(168,85,247,0.15)" stroke="#A855F7" strokeWidth={0.6} />
          <text x={x + 13} y={y + h - 4} textAnchor="middle" fill="#A855F7" fontSize={7} fontWeight="bold">来因</text>
        </g>
      )}
      <title>{tip}</title>
    </g>
  );
};

// ============================================================================
// Flying Star Lines (优化: 半透明 + 悬停高亮)
// ============================================================================

function FlyingLines({ layer, chart, baseOpacity, hoveredPalace, selectedPalace, lineColors = LINE_HUA_C }: { layer: FlyingStarLayer; chart: ZiweiChart; baseOpacity: number; hoveredPalace: number | null; selectedPalace?: number | null; lineColors?: Record<SihuaType, string> }) {
  const yg = chart.mingGanzhi[0] || "甲";
  let src = -1;
  for (let i = 0; i < 12; i++) if (getPalaceGan(yg, i) === layer.sourceGan) { src = i; break; }
  if (src < 0) return null;
  const huas: SihuaType[] = ["化禄","化权","化科","化忌"];

  return (
    <g>
      {huas.map(h => {
        const e = layer.palaceMap[h]; if (e.palace < 0) return null;
        if (selectedPalace != null && src !== selectedPalace && e.palace !== selectedPalace) return null;
        const isJi = h === "化忌", d = arcPath(src, e.palace);
        const f = palCenter(src), t = palCenter(e.palace);
        const mx = (f.cx + t.cx) / 2, my = (f.cy + t.cy) / 2;
        const dx = t.cx - f.cx, dy = t.cy - f.cy, len = Math.sqrt(dx * dx + dy * dy) || 1;
        const off = Math.min(len * 0.75, 150) * 0.5, nx = -dy / len, ny = dx / len;
        // 悬停宫位时：相关线1.0，不相关线0.15；无悬停时：使用baseOpacity
        const isRelated = hoveredPalace === e.palace || hoveredPalace === src;
        const lineOpacity = hoveredPalace != null ? (isRelated ? 1.0 : 0.15) : baseOpacity;
        const color = lineColors[h];
        const labelColor = h === "化忌" ? "#888888" : color;
        return (
          <g key={h} opacity={lineOpacity} style={{ transition: "opacity 0.2s ease" }}>
            {isJi && <path d={d} fill="none" stroke="#888888" strokeWidth={3.5} />}
            <path d={d} fill="none" stroke={color} strokeWidth={isJi ? 2.5 : 1.2} className="fly-arc" markerEnd={`url(#arrow-${h})`} />
            {/* 半透明底色背景避免与星名文字重叠不可读 */}
            <rect x={mx + nx * off - 9} y={my + ny * off - 8} width={18} height={16} rx={3} fill="rgba(8,8,26,0.72)" stroke={color} strokeWidth={0.4} opacity={0.85} />
            <text x={mx + nx * off} y={my + ny * off} textAnchor="middle" dominantBaseline="middle" fill={labelColor} fontSize={9} fontWeight="bold" className={`fly-arrow-${h === "化禄" ? "lu" : h === "化权" ? "quan" : h === "化科" ? "ke" : "ji"}`} opacity={isRelated || hoveredPalace == null ? 0.8 : 0.3}>{SIHUA_SHORT[h]}</text>
          </g>
        );
      })}
    </g>
  );
}

// ============================================================================
// 三方四正统计面板
// ============================================================================

function SanfangStats({ chart, palaceIdx }: { chart: ZiweiChart; palaceIdx: number }) {
  const pal = chart.palaces[palaceIdx];
  if (!pal) return null;
  const sanfang = SANFANG[palaceIdx] || [];
  const duigong = DUIGONG[palaceIdx] ?? 0;
  const all = getSanFangSiZheng(palaceIdx);

  let jiCount = 0, shaCount = 0;
  const jiNames: string[] = [], shaNames: string[] = [];
  const huaCounts: Record<string, number> = { "化禄": 0, "化权": 0, "化科": 0, "化忌": 0 };
  let totalBrightnessScore = 0;

  for (const idx of all) {
    const p = chart.palaces[idx]; if (!p) continue;
    for (const s of p.mainStars) {
      const brtScore = BRIGHTNESS_SCORES[getBrightness(s, p.index)] ?? 50;
      totalBrightnessScore += brtScore;
      if (brtScore >= 50) { jiCount++; jiNames.push(s); } else { shaCount++; shaNames.push(s + "(陷)"); }
    }
    for (const s of p.auxStars) {
      const auxScore = AUX_STAR_SCORES[s] ?? 0;
      totalBrightnessScore += auxScore;
      jiCount++; jiNames.push(s);
    }
    for (const s of p.shaStars) {
      const shaScore = SHA_STAR_SCORES[s] ?? 0;
      totalBrightnessScore += shaScore;
      shaCount++; shaNames.push(s);
    }
    for (const h of p.sihua) { if (huaCounts[h] !== undefined) huaCounts[h]++; }
  }

  const huaTotal = Object.values(huaCounts).reduce((a, b) => a + b, 0);
  const strength = Math.min(100, Math.max(0, Math.round(totalBrightnessScore / Math.max(1, all.length) + huaTotal * 5)));
  const stars = "★".repeat(Math.round(strength / 20)) + "☆".repeat(5 - Math.round(strength / 20));

  const renderPalaceStars = (idx: number, label: string) => {
    const p = chart.palaces[idx]; if (!p) return null;
    const allS = [...p.mainStars, ...p.auxStars, ...p.shaStars];
    if (allS.length === 0) return <div key={idx} className="text-[10px] text-slate-500">{label}：空宫</div>;
    return (
      <div key={idx} className="text-[10px]">
        <span className="text-slate-500">{label}：</span>
        {allS.map((s, si) => (
          <span key={`${s}-${si}`} className="mr-1" style={{ color: SHA_STAR_SET.has(s) ? C.shaStar : MAIN_STAR_SET.has(s) ? C.mainStar : C.auxStar }}>{s}</span>
        ))}
      </div>
    );
  };

  return (
    <div className="mt-2 pt-2 border-t border-[#2a2a4e]">
      <div className="text-[11px] font-bold mb-1" style={{ color: C.mainStar, fontFamily: "serif" }}>三方四正统计</div>
      {renderPalaceStars(palaceIdx, `本宫`)}
      {sanfang.map(i => renderPalaceStars(i, `三合宫(${chart.palaces[i]?.name})`))}
      {renderPalaceStars(duigong, `对宫(${chart.palaces[duigong]?.name})`)}
      <div className="mt-1.5 pt-1.5 border-t border-[#2a2a4e] text-[10px] flex flex-wrap gap-x-4 gap-y-0.5">
        <span className="text-emerald-400">吉星：{jiCount}颗 ({jiNames.slice(0, 4).join("/")})</span>
        <span className="text-red-400">煞星：{shaCount}颗 ({shaNames.slice(0, 3).join("/")})</span>
      </div>
      <div className="text-[10px] flex flex-wrap gap-x-3 mt-0.5">
        {Object.entries(huaCounts).filter(([, v]) => v > 0).map(([k, v]) => (
          <span key={k} style={{ color: FLY_HUA_C[k as SihuaType] }}>{k}×{v}</span>
        ))}
      </div>
      <div className="text-[10px] mt-1" style={{ color: C.mainStar }}>
        综合强度：<span className="text-amber-400">{stars}</span> ({strength}/100)
      </div>
    </div>
  );
}
// ============================================================================
// 宫位详批整合面板 (骨髓赋 + readings + 组合效应)
// ============================================================================

function PalaceDetailReading({ chart, palaceIdx }: { chart: ZiweiChart; palaceIdx: number }) {
  const pal = chart.palaces[palaceIdx]; if (!pal) return null;

  const gusuiList: GusuiReading[] = useMemo(() => getGusuiReading(pal.name, pal.mainStars), [pal.name, pal.mainStars]);
  const gusui = gusuiList.length > 0 ? gusuiList[0] : null;
  const reading: PalaceReading | null = useMemo(() => getPalaceReading(chart, palaceIdx), [chart, palaceIdx]);
  const combos: CombinationResult = useMemo(() => analyzePalaceCombinations(chart, palaceIdx), [chart, palaceIdx]);

  const sections: { title: string; color: string; content: React.ReactNode }[] = [];

  if (combos.samePalace.length > 0 || combos.sihuaEffects.length > 0 || combos.shaEffects.length > 0) {
    sections.push({
      title: "星曜组合效应", color: "#E8872A",
      content: (
        <div className="flex flex-col gap-1">
          {combos.samePalace.map((c, i) => (
            <div key={i} className="text-[10px]" style={{ color: c.effect === "auspicious" ? "#2ECC71" : c.effect === "inauspicious" ? "#E74C3C" : "#8a8aaa" }}>
              【{c.stars.join("+")}】{c.description}
            </div>
          ))}
          {combos.sihuaEffects.map((c, i) => (
            <div key={`s${i}`} className="text-[10px]" style={{ color: c.effect === "auspicious" ? "#2ECC71" : c.effect === "inauspicious" ? "#E74C3C" : "#8a8aaa" }}>
              {c.star}{c.huaType}：{c.description}
            </div>
          ))}
          {combos.shaEffects.map((c, i) => (
            <div key={`sh${i}`} className="text-[10px]" style={{ color: c.effect === "auspicious" ? "#2ECC71" : c.effect === "inauspicious" ? "#E74C3C" : "#8a8aaa" }}>
              {c.mainStar}+{c.shaStar}：{c.description}
            </div>
          ))}
        </div>
      ),
    });
  }

  if (gusui) {
    sections.push({
      title: "骨髓赋", color: C.sihua,
      content: (
        <div>
          <div className="text-[10px] text-amber-300 italic mb-1">「{gusui.originalText}」</div>
          <div className="text-[10px] text-slate-300">{gusui.modernInterpretation}</div>
          {(gusui.domains.career || gusui.domains.wealth) && (
            <div className="mt-1 text-[10px] text-slate-400 flex flex-wrap gap-x-3">
              {gusui.domains.career && <span>事业：{gusui.domains.career}</span>}
              {gusui.domains.wealth && <span>财运：{gusui.domains.wealth}</span>}
              {gusui.domains.marriage && <span>婚姻：{gusui.domains.marriage}</span>}
            </div>
          )}
        </div>
      ),
    });
  }

  if (reading) {
    sections.push({
      title: `${reading.mainStar}（${reading.brightness}）详批`, color: C.mainStar,
      content: (
        <div className="text-[10px] text-slate-300 flex flex-col gap-0.5">
          <div>{reading.reading.general}</div>
          <div className="text-slate-400">事业：{reading.reading.career}</div>
          <div className="text-slate-400">财运：{reading.reading.wealth}</div>
          <div className="text-slate-400">婚姻：{reading.reading.marriage}</div>
        </div>
      ),
    });
  }

  if (pal.auxStars.length > 0 || pal.shaStars.length > 0 || (pal.miscStars ?? []).length > 0) {
    const gMap = groupOfMisc(pal.miscStars ?? []);
    sections.push({
      title: "辅星/煞星/杂曜影响", color: C.auxStar,
      content: (
        <div className="text-[10px] flex flex-wrap gap-1">
          {pal.auxStars.map(s => <span key={s} className="px-1.5 py-0.5 rounded border border-sky-800/40 bg-sky-950/20 text-sky-300">{s}</span>)}
          {pal.shaStars.map(s => <span key={s} className="px-1.5 py-0.5 rounded border border-rose-800/40 bg-rose-950/20 text-rose-300">{s}</span>)}
          {pal.miscStars?.map(s => <span key={s} className="px-1.5 py-0.5 rounded border" style={{ borderColor: `${MISC_COLORS[gMap.get(s) ?? "unknown"]}66`, color: MISC_COLORS[gMap.get(s) ?? "unknown"] }}>{s}</span>)}
        </div>
      ),
    });
  }

  if (sections.length === 0) return <div className="text-[10px] text-slate-500 mt-1">暂无详批数据</div>;

  return (
    <div className="mt-2 pt-2 border-t border-[#2a2a4e]">
      <div className="text-[11px] font-bold mb-1.5" style={{ color: C.sihua, fontFamily: "serif" }}>宫位详批</div>
      {sections.map((sec, i) => (
        <div key={i} className="mb-2">
          <div className="text-[10px] font-bold mb-0.5" style={{ color: sec.color }}>{sec.title}</div>
          {sec.content}
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export default function ZiweiChartSVG({
  chartData, currentAge: extAge, onPalaceClick, showDaxianSihua: extDX, onToggleDaxianSihua,
}: ZiweiChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [intDX, setIntDX] = useState(false);
  const [layers, setLayers] = useState<LayerToggles>({ natal: true, daxian: false, liunian: false, xiaoxian: false });
  const [sliderAge, setSliderAge] = useState<number>(extAge ?? 30);
  const [infoLayers, setInfoLayers] = useState<InfoLayerToggles>({
    mainStar: true, auxSha: true, sha: false, sihua: false, daxian: false, flyingStar: false,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerRect, setContainerRect] = useState<DOMRect | null>(null);
  const [isCompact, setIsCompact] = useState(false);
  const [viewMode, setViewMode] = useState<"simplified" | "full">("full");

  useEffect(() => {
    const update = () => {
      if (containerRef.current) {
        setContainerRect(containerRef.current.getBoundingClientRect());
        setIsCompact(containerRef.current.clientWidth < 600);
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);

  const showDaxian = extDX ?? intDX;
  const toggleDX = onToggleDaxianSihua ? (v: boolean) => onToggleDaxianSihua(v) : (v: boolean) => setIntDX(v);
  const age = sliderAge;

  const { mingGong, shenGong, palaces, daxian, sihua } = chartData;

  // 安星完整性校验（对照引擎杂曜全集）
  const audit = auditZiweiStars(chartData);
  const currentYear = new Date().getFullYear();

  const daxianMap = useMemo(() => { const m = new Map<number, { startAge: number; endAge: number }>(); for (const d of daxian) m.set(d.palace, { startAge: d.startAge, endAge: d.endAge }); return m; }, [daxian]);
  const curDxPalace = useMemo(() => { for (const d of daxian) if (age >= d.startAge && age <= d.endAge) return d.palace; return -1; }, [daxian, age]);
  const curDxIdx = useMemo(() => { for (let i = 0; i < daxian.length; i++) if (age >= daxian[i].startAge && age <= daxian[i].endAge) return i; return -1; }, [daxian, age]);
  const { sfSet, dgIdx } = useMemo(() => { if (selected == null) return { sfSet: new Set<number>(), dgIdx: -1 }; return { sfSet: new Set(SANFANG[selected] || []), dgIdx: DUIGONG[selected] ?? -1 }; }, [selected]);
  const natalFly = useMemo(() => calcNatalFlyingStar(chartData), [chartData]);
  const dxFly = useMemo(() => curDxIdx < 0 ? null : calcDaxianFlyingStar(chartData, curDxIdx), [chartData, curDxIdx]);
  const dxLabels = useMemo(() => { if (!dxFly) return null; const m = new Map<string, string>(); const s = dxFly.sihua; m.set(s.lu, "禄"); m.set(s.quan, "权"); m.set(s.ke, "科"); m.set(s.ji, "忌"); return m; }, [dxFly]);

  const liunianGZ = useMemo(() => getLiunianGanZhiNow(), []); // B512 立春当日口径
  const liunianMingGong = useMemo(() => {
    const natalZhiIdx = mingGong;
    const lzIdx = DIZHI_INDEX[liunianGZ.zhi] ?? 0;
    return ((mingGong + (lzIdx - natalZhiIdx)) % 12 + 12) % 12;
  }, [mingGong, liunianGZ.zhi]);
  const liunianFly = useMemo(() => calcLiunianFlyingStar(chartData, liunianGZ.gan), [chartData, liunianGZ.gan]);
  const lyLabels = useMemo(() => { const m = new Map<string, string>(); const s = liunianFly.sihua; m.set(s.lu, "禄"); m.set(s.quan, "权"); m.set(s.ke, "科"); m.set(s.ji, "忌"); return m; }, [liunianFly]);

  const xiaoxian = useMemo(() => getCurrentXiaoxian(chartData, age), [chartData, age]);

  const laiyinGong = useMemo(() => {
    const yearGan = chartData.yearGanzhi?.[0];
    if (!yearGan) return -1;
    for (let i = 0; i < 12; i++) {
      if (getPalaceGan(yearGan, i) === yearGan) return i;
    }
    return -1;
  }, [chartData.yearGanzhi]);

  const borrowResult = chartData.borrowStarResult;

  const liunianYearsMap = useMemo(() => {
    const m = new Map<number, string[]>();
    const birthYear = chartData.birthYear ?? (currentYear - age);
    for (let pIdx = 0; pIdx < 12; pIdx++) {
      const years: string[] = [];
      for (let a = 1; a <= 100; a++) {
        const yr = birthYear + a;
        const gz = getLiunianGanZhiList(yr);
        const lzIdx = DIZHI_INDEX[gz.zhi] ?? 0;
        const lnMing = ((mingGong + (lzIdx - mingGong)) % 12 + 12) % 12;
        if (lnMing === pIdx && years.length < 5) {
          years.push(`${gz.gan}${gz.zhi}(${a}岁)`);
        }
      }
      if (years.length > 0) m.set(pIdx, years);
    }
    return m;
  }, [chartData.birthYear, currentYear, age, mingGong]);

  const activeFly = showDaxian && dxFly ? dxFly : natalFly;
  const handleHover = useCallback((i: number | null) => setHovered(i), []);
  const handleClick = useCallback((i: number) => { setSelected(p => p === i ? null : i); onPalaceClick?.(i); }, [onPalaceClick]);
  const toggleLayer = useCallback((key: keyof LayerToggles) => setLayers(prev => ({ ...prev, [key]: !prev[key] })), []);
  const toggleInfoLayer = useCallback((key: keyof InfoLayerToggles) => setInfoLayers(prev => ({ ...prev, [key]: !prev[key] })), []);

  useEffect(() => {
    if (viewMode === "simplified") {
      setInfoLayers({ mainStar: true, auxSha: true, sha: false, sihua: false, daxian: false, flyingStar: false });
    } else {
      setInfoLayers({ mainStar: true, auxSha: true, sha: true, sihua: true, daxian: true, flyingStar: true });
    }
  }, [viewMode]);

  const wuxingJu = getWuxingJuName(chartData);
  const shenGN = getShenGongName(chartData);
  const selPal = selected != null ? palaces[selected] : null;
  const curDxInfo = curDxPalace >= 0 ? daxianMap.get(curDxPalace) : null;

  const tooltipData: TooltipData | null = useMemo(() => {
    if (hovered == null) return null;
    const palace = palaces[hovered];
    if (!palace) return null;
    const pos = PALACE_GRID[hovered];
    if (!pos) return null;
    const di = daxianMap.get(hovered);
    const lyYears = liunianYearsMap.get(hovered);
    const br = borrowResult?.borrowResults?.[hovered];
    return {
      palace,
      x: pos.col * CW + CW / 2,
      y: pos.row * CH,
      isMing: hovered === mingGong,
      isShen: hovered === shenGong,
      isLaiyin: hovered === laiyinGong,
      sihua,
      dxLabel: di ? `${di.startAge}-${di.endAge}岁` : undefined,
      isSanfang: sfSet.has(hovered),
      isDuigong: dgIdx === hovered,
      liunianYears: lyYears ? lyYears.slice(0, 4).join("、") + (lyYears.length > 4 ? "..." : "") : undefined,
      borrowInfo: br?.isBorrowed ? { duigongName: br.duigongName, borrowedStars: br.borrowedStars.map(s => s.starName) } : undefined,
    };
  }, [hovered, palaces, mingGong, shenGong, laiyinGong, sihua, daxianMap, sfSet, dgIdx, liunianYearsMap, borrowResult]);

  return (
    <div className="w-full" ref={containerRef}>
      {/* 信息分层 Toggle */}
      <div className="flex items-center justify-center mb-1 gap-1 px-1 flex-wrap">
        {([
          ["mainStar", "主星", C.mainStar, true],
          ["auxSha", "辅星", C.auxStar, true],
          ["sha", "煞星", C.shaStar, false],
          ["sihua", "四化", C.sihua, false],
          ["daxian", "大限", C.daxianBorder, false],
          ["flyingStar", "飞星", C.flyingLu, false],
        ] as const).map(([key, label, color, _defaultOn]) => (
          <button key={key} onClick={() => toggleInfoLayer(key as keyof InfoLayerToggles)}
            className="text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer"
            style={{
              borderColor: infoLayers[key as keyof InfoLayerToggles] ? color : "#333",
              backgroundColor: infoLayers[key as keyof InfoLayerToggles] ? `${color}18` : "transparent",
              color: infoLayers[key as keyof InfoLayerToggles] ? color : "#666",
            }}>
            {infoLayers[key as keyof InfoLayerToggles] ? "✓" : "□"} {label}
          </button>
        ))}
        <span className="text-[11px] text-slate-600 mx-1">|</span>
        {([
          ["natal", "本命", C.mainStar],
          ["daxian", "大限", C.daxianBorder],
          ["liunian", "流年", C.liunianBorder],
          ["xiaoxian", "小限", C.xiaoxianBorder],
        ] as const).map(([key, label, color]) => (
          <button key={key} onClick={() => toggleLayer(key as keyof LayerToggles)}
            className="text-[10px] px-1.5 py-0.5 rounded border transition-colors cursor-pointer"
            style={{
              borderColor: layers[key as keyof LayerToggles] ? color : "#333",
              backgroundColor: layers[key as keyof LayerToggles] ? `${color}18` : "transparent",
              color: layers[key as keyof LayerToggles] ? color : "#666",
            }}>
            {layers[key as keyof LayerToggles] ? "☑" : "□"} {label}
          </button>
        ))}
      </div>

      {/* 四化切换 */}
      <div className="flex items-center justify-center mb-1 gap-1.5 px-1">
        <button onClick={() => toggleDX(false)} className={`text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${!showDaxian ? "border-violet-500/50 bg-violet-900/30 text-violet-300" : "border-slate-700 bg-slate-900/30 text-slate-500"}`}>本命四化</button>
        <button onClick={() => toggleDX(true)} disabled={curDxIdx < 0} className={`text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${showDaxian ? "border-amber-500/50 bg-amber-900/30 text-amber-300" : "border-slate-700 bg-slate-900/30 text-slate-500"} ${curDxIdx < 0 ? "opacity-40 cursor-not-allowed" : ""}`}>
          大限四化{curDxIdx >= 0 ? `（${daxian[curDxIdx]?.startAge}-${daxian[curDxIdx]?.endAge}岁）` : ""}
        </button>
      </div>

      {/* SVG 命盘 + 飞星Toggle叠层 */}
      <div style={{ position: 'relative' }}>
      <svg viewBox={`${VB_X} ${VB_Y} ${VB_W} ${VB_H}`} data-report-capture="ml_ziwei:紫微斗数十二宫命盘" className="w-full h-auto select-none" style={{ background: "#08081a", borderRadius: 8 }} preserveAspectRatio="xMidYMid meet">
        <SvgDefs />
        <rect x={VB_X} y={VB_Y} width={VB_W} height={VB_H} fill="#08081a" rx={8} />
        <rect x={VB_X + 1} y={VB_Y + 1} width={VB_W - 2} height={VB_H - 2} fill="none" stroke={C.gridBorder} strokeWidth={1.5} rx={6} />
        {/* 宫位渲染：hover时该宫移至最后渲染（SVG后渲染=顶层显示） */}
        {[...palaces].sort((a, b) => {
          const aTop = a.index === hovered ? 1 : 0;
          const bTop = b.index === hovered ? 1 : 0;
          return aTop - bTop;
        }).map(palace => {
          const pos = PALACE_GRID[palace.index]; if (!pos) return null;
          const cx = pos.col * CW, cy = pos.row * CH;
          const di = daxianMap.get(palace.index);
          return (
            <PalaceCell key={`p-${palace.index}`} palace={palace} x={cx} y={cy} w={CW} h={CH}
              isMing={palace.index === mingGong} isShen={palace.index === shenGong} isDaxian={palace.index === curDxPalace} isLaiyin={palace.index === laiyinGong}
              isHover={hovered === palace.index} isSel={selected === palace.index}
              isSanfang={sfSet.has(palace.index)} isDuigong={dgIdx === palace.index}
              isLiunianMing={palace.index === liunianMingGong} isXiaoxian={palace.index === xiaoxian.palaceIndex}
              sihua={sihua} dxLabels={showDaxian ? dxLabels : null} showDx={showDaxian}
              layers={layers} dxLabel={di ? `${di.startAge}-${di.endAge}岁` : undefined}
              liunianSihuaLabels={layers.liunian ? lyLabels : null}
              infoLayers={infoLayers}
              isEmpty={palace.mainStars.length === 0}
              borrowStars={borrowResult?.borrowResults?.[palace.index]?.isBorrowed ? borrowResult.borrowResults[palace.index].borrowedStars.map(s => s.starName) : []}
              duigongName={borrowResult?.borrowResults?.[palace.index]?.duigongName ?? ""}
              onHover={handleHover} onClick={handleClick} />
          );
        })}
        {/* 飞星线 - 简化模式下仅显示选中宫位的四化关系线；全部模式下显示所有 */}
        {(viewMode === "full" && infoLayers.flyingStar) || (viewMode === "simplified" && selected != null) ? (
          <>
            <FlyingLines layer={activeFly} chart={chartData} baseOpacity={viewMode === "simplified" ? 0.7 : 0.3} hoveredPalace={hovered} selectedPalace={viewMode === "simplified" ? selected : null} lineColors={LINE_HUA_C} />
            {layers.liunian && <FlyingLines layer={liunianFly} chart={chartData} baseOpacity={viewMode === "simplified" ? 0.55 : 0.2} hoveredPalace={hovered} selectedPalace={viewMode === "simplified" ? selected : null} lineColors={LINE_HUA_C} />}
          </>
        ) : null}
        <rect x={CW} y={CH} width={CW * 2} height={CH * 2} fill={C.centerBg} stroke={C.gridBorder} strokeWidth={1} rx={4} />
        <text x={GRID / 2} y={CH + 30} textAnchor="middle" fill={C.mainStar} fontSize={isCompact ? 14 : 18} fontWeight="bold" fontFamily="serif">紫微斗数命盘</text>
        <text x={GRID / 2} y={CH + 58} textAnchor="middle" fill={C.textLight} fontSize={isCompact ? 10 : 13} fontFamily="serif">{chartData.mingGanzhi}</text>
        <text x={GRID / 2} y={CH + 80} textAnchor="middle" fill={C.mainStar} fontSize={isCompact ? 9 : 12} fontFamily="serif">{wuxingJu}</text>
        <text x={GRID / 2} y={CH + 100} textAnchor="middle" fill={C.textLight} fontSize={10}>命主：{chartData.mingzhuStar ?? "—"} 身主：{chartData.shenzhuStar ?? "—"}</text>
        <text x={GRID / 2} y={CH + 120} textAnchor="middle" fill={C.textMuted} fontSize={10}>命宫：{palaces[mingGong]?.dizhi ?? ""}宫 | 身宫：{shenGN}（{palaces[shenGong]?.dizhi ?? ""}宫）</text>
        <text x={GRID / 2} y={CH + 140} textAnchor="middle" fill={C.textMuted} fontSize={10}>纳音：{chartData.nayin}</text>
        <text x={GRID / 2} y={CH + 162} textAnchor="middle" fill={C.sihua} fontSize={10} fontWeight="bold">
          {showDaxian && dxFly
            ? `大限四化：${SIHUA_LABELS.map((l, i) => `${l}:${dxFly.sihua[(["lu","quan","ke","ji"] as const)[i]]}`).join("  ")}`
            : SIHUA_LABELS.map((l, i) => `${l}:${sihua[(["lu","quan","ke","ji"] as const)[i]]}`).join("  ")}
        </text>
        <text x={GRID / 2} y={CH + 185} textAnchor="middle" fill={C.textMuted} fontSize={9}>
          {curDxPalace >= 0
            ? `当前大限：${palaces[curDxPalace]?.name ?? ""}（${curDxInfo?.startAge}-${curDxInfo?.endAge}岁）`
            : "未在"}
        </text>
        {layers.liunian && <text x={GRID / 2} y={CH + 200} textAnchor="middle" fill={C.liunianBorder} fontSize={9} fontWeight="bold">流年命宫：{palaces[liunianMingGong]?.name}（{liunianGZ.gan}{liunianGZ.zhi}年）</text>}
        {layers.xiaoxian && <text x={GRID / 2} y={CH + (layers.liunian ? 215 : 200)} textAnchor="middle" fill={C.xiaoxianBorder} fontSize={9}>小限：{xiaoxian.palaceName}宫（虚岁{age}岁）</text>}
        <text x={GRID / 2} y={CH * 3 - 18} textAnchor="middle" fill="#2a2a4a" fontSize={9} fontFamily="serif">星命易学平台 · 紫微排盘引擎</text>
        <g transform={`translate(${CW + 12}, ${CH * 3 - 55})`}>
          <rect x={0} y={0} width={8} height={8} fill={C.mainStar} rx={1} /><text x={12} y={8} fill={C.textMuted} fontSize={8}>主星</text>
          <rect x={40} y={0} width={8} height={8} fill={C.auxStar} rx={1} /><text x={52} y={8} fill={C.textMuted} fontSize={8}>辅星</text>
          <rect x={80} y={0} width={8} height={8} fill={C.shaStar} rx={1} /><text x={92} y={8} fill={C.textMuted} fontSize={8}>煞星</text>
          <rect x={120} y={0} width={8} height={8} fill={C.sihua} rx={1} /><text x={132} y={8} fill={C.textMuted} fontSize={8}>四化</text>
          <circle cx={4} cy={20} r={3} fill={LINE_HUA_C["化禄"]} /><text x={12} y={23} fill={C.textMuted} fontSize={7}>禄</text>
          <circle cx={34} cy={20} r={3} fill={LINE_HUA_C["化权"]} /><text x={42} y={23} fill={C.textMuted} fontSize={7}>权</text>
          <circle cx={64} cy={20} r={3} fill={LINE_HUA_C["化科"]} /><text x={72} y={23} fill={C.textMuted} fontSize={7}>科</text>
          <circle cx={94} cy={20} r={3} fill={LINE_HUA_C["化忌"]} stroke="#888" strokeWidth={0.5} /><text x={102} y={23} fill={C.textMuted} fontSize={7}>忌</text>
          <rect x={125} y={14} width={10} height={8} fill="none" stroke={C.sanfangBorder} strokeWidth={1} strokeDasharray="3 1" /><text x={139} y={22} fill={C.textMuted} fontSize={7}>三合</text>
          <rect x={160} y={14} width={10} height={8} fill="none" stroke={C.duigongBorder} strokeWidth={1} strokeDasharray="3 1" /><text x={174} y={22} fill={C.textMuted} fontSize={7}>对宫</text>
          <text x={0} y={36} fill={C.textMuted} fontSize={8}>杂曜：</text>
          <rect x={32} y={28} width={8} height={8} fill={MISC_COLORS.ji} rx={1} /><text x={44} y={36} fill={C.textMuted} fontSize={8}>吉曜</text>
          <rect x={72} y={28} width={8} height={8} fill={MISC_COLORS.xiong} rx={1} /><text x={84} y={36} fill={C.textMuted} fontSize={8}>凶曜</text>
          <rect x={112} y={28} width={8} height={8} fill={MISC_COLORS.zhongtian} rx={1} /><text x={124} y={36} fill={C.textMuted} fontSize={8}>中天</text>
          <rect x={152} y={28} width={8} height={8} fill={MISC_COLORS.kongwang} rx={1} /><text x={164} y={36} fill={C.textMuted} fontSize={8}>空亡</text>
        </g>
      </svg>
      {/* 全部/简化视图切换按钮 - 盘面右上角 */}
      <button
        onClick={() => setViewMode(v => v === "simplified" ? "full" : "simplified")}
        className="absolute top-2 right-2 z-10 text-xs px-2 py-1 rounded transition-colors cursor-pointer font-bold"
        style={{
          backgroundColor: viewMode === "full" ? `${C.mainStar}22` : 'rgba(30,30,50,0.8)',
          color: viewMode === "full" ? C.mainStar : '#9ca3af',
          border: `1px solid ${viewMode === "full" ? C.mainStar : '#3a3a5c'}`,
          backdropFilter: 'blur(4px)',
          fontSize: '10px',
        }}
      >
        {viewMode === "simplified" ? "简化视图" : "全部视图"}
      </button>
      </div>

      {/* 安星校验提示条 */}
      <div className="mt-1.5 px-3 py-1 rounded-md flex items-center justify-between text-[11px]" style={{ background: audit.missingCount > 0 ? 'rgba(251,191,36,0.08)' : 'rgba(52,211,153,0.06)', border: `1px solid ${audit.missingCount > 0 ? '#f59e0b55' : '#34d39933'}` }}>
        {audit.missingCount > 0 ? (
          <span className="text-amber-400">⚠ 安星校验：{audit.missingCount} 颗杂曜未安（{audit.missingStars.slice(0, 8).join('、')}{audit.missingCount > 8 ? "…" : ""}），属已知引擎缺口</span>
        ) : (
          <span className="text-emerald-500">✓ 安星校验：{audit.totalMisc} 颗杂曜全部安星</span>
        )}
        <span className="text-slate-500">已安 {audit.placed.length} 颗</span>
      </div>

      {/* HTML Tooltip 浮层 */}
      {tooltipData && <PalaceTooltip data={tooltipData} containerRect={containerRect} />}

      {/* 年龄滑块 */}
      <div className="mt-2 px-2 py-2 rounded-md" style={{ background: 'var(--bg-inset, #0d0d1a)', border: `1px solid ${C.gridBorder}` }}>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-400 whitespace-nowrap">年龄：</span>
          <input type="range" min={1} max={100} value={age}
            onChange={e => setSliderAge(Number(e.target.value))}
            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer"
            style={{ accentColor: C.daxianBorder, background: `linear-gradient(to right, ${C.daxianBorder} ${age}%, #333 ${age}%)` }} />
          <span className="text-[12px] font-bold min-w-[40px] text-right" style={{ color: C.mainStar }}>{age}岁</span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1 text-[10px]">
          <span className="text-slate-500">大限：<span className="text-amber-400 font-bold">{curDxPalace >= 0 ? `[${curDxInfo?.startAge}-${curDxInfo?.endAge}] ${palaces[curDxPalace]?.name}宫` : "无"}</span></span>
          <span className="text-slate-500">流年：<span style={{ color: C.liunianBorder }} className="font-bold">{palaces[liunianMingGong]?.name}宫（{liunianGZ.gan}{liunianGZ.zhi}）</span></span>
          <span className="text-slate-500">小限：<span style={{ color: C.xiaoxianBorder }} className="font-bold">{xiaoxian.palaceName}宫</span></span>
        </div>
      </div>

      {/* 选中宫位详情 */}
      {selPal && selected != null && (
        <div className="mt-2 p-3 rounded-md text-sm" style={{ background: "#111128", border: `1px solid ${C.gridBorder}`, color: C.textLight }}>
          <div className="font-bold mb-1" style={{ color: C.mainStar, fontFamily: "serif" }}>
            {selPal.name}宫（{selPal.dizhi}）
            {selected === mingGong && <span className="ml-2 text-xs" style={{ color: C.mainStar }}>● 命宫</span>}
            {selected === shenGong && <span className="ml-2 text-xs" style={{ color: C.shenBorder }}>● 身宫</span>}
          </div>
          <div className="text-[10px] mb-1.5 flex flex-wrap gap-2">
            <span style={{ color: C.textMuted }}>三合宫：</span>
            {(SANFANG[selected] || []).map(i => <span key={i} style={{ color: C.sanfangBorder }}>{palaces[i]?.name}（{palaces[i]?.dizhi}）</span>)}
            <span style={{ color: C.textMuted }} className="ml-2">对宫（冲）：</span>
            <span style={{ color: C.duigongBorder }}>{palaces[DUIGONG[selected] ?? 0]?.name}（{palaces[DUIGONG[selected] ?? 0]?.dizhi}）</span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <div><span style={{ color: C.textMuted }}>主星：</span>{selPal.mainStars.length > 0 ? selPal.mainStars.map(s => <span key={s} style={{ color: C.mainStar }} className="mr-1">{s}{(() => { const t = getSihuaLabel(s, selPal, sihua); return t ? <span style={{ color: C.sihua, fontSize: 10 }}>（{t}）</span> : null; })()}</span>) : <span style={{ color: C.textMuted }}>空宫</span>}</div>
            <div><span style={{ color: C.textMuted }}>辅星：</span>{selPal.auxStars.map(s => <span key={s} style={{ color: C.auxStar }} className="mr-1">{s}</span>)}{selPal.auxStars.length === 0 && <span style={{ color: C.textMuted }}>无</span>}</div>
            <div><span style={{ color: C.textMuted }}>煞星：</span>{selPal.shaStars.map(s => <span key={s} style={{ color: C.shaStar }} className="mr-1">{s}</span>)}{selPal.shaStars.length === 0 && <span style={{ color: C.textMuted }}>无</span>}</div>
            <div><span style={{ color: C.textMuted }}>亮度：</span><span>{selPal.brightness || "—"}</span></div>
            {(selPal.miscStars ?? []).length > 0 && (() => {
              const gMap = groupOfMisc(selPal.miscStars);
              return (
                <div className="col-span-2"><span style={{ color: C.textMuted }}>杂曜：</span>{selPal.miscStars.map(s => <span key={s} style={{ color: MISC_COLORS[gMap.get(s) ?? "unknown"] }} className="mr-1">{s}{MISC_STAR_SCORES[s] !== undefined && <span style={{ fontSize: 9, opacity: 0.7 }}>({MISC_STAR_SCORES[s] > 0 ? "+" : ""}{MISC_STAR_SCORES[s]})</span>}</span>)}</div>
              );
            })()}
            {daxianMap.has(selected) && <div className="col-span-2"><span style={{ color: C.textMuted }}>大限：</span><span>{daxianMap.get(selected)!.startAge}-{daxianMap.get(selected)!.endAge}岁{selected === curDxPalace && <span className="ml-1 font-bold" style={{ color: C.daxianBorder }}>（当前）</span>}</span></div>}
            <div className="col-span-2 mt-1 pt-1 border-t border-[#2a2a4e]">
              <div className="text-[10px] font-bold mb-0.5" style={{ color: C.sihua }}>本命飞星四化：</div>
              {(["化禄","化权","化科","化忌"] as SihuaType[]).map(h => { const e = natalFly.palaceMap[h]; if (e.palace < 0) return null; const act = e.palace === selected; return <div key={h} className="text-[10px] font-mono" style={{ color: FLY_HUA_C[h], opacity: act ? 1 : 0.5, fontWeight: act ? "bold" : "normal" }}>{h}（{e.star}）→{e.palaceName}宫{act && " ← 飞入本宫"}</div>; })}
              {dxFly && <>
                <div className="text-[10px] font-bold mt-1 mb-0.5" style={{ color: C.daxianBorder }}>大限飞星四化：</div>
                {(["化禄","化权","化科","化忌"] as SihuaType[]).map(h => { const e = dxFly.palaceMap[h]; if (e.palace < 0) return null; const act = e.palace === selected; return <div key={h} className="text-[10px] font-mono" style={{ color: FLY_HUA_C[h], opacity: act ? 1 : 0.5, fontWeight: act ? "bold" : "normal" }}>{h}（{e.star}）→{e.palaceName}宫{act && " ← 飞入本宫"}</div>; })}
              </>}
            </div>
          </div>

          {/* 三方四正统计 */}
          <SanfangStats chart={chartData} palaceIdx={selected} />

          {/* 宫位详批整合 */}
          <PalaceDetailReading chart={chartData} palaceIdx={selected} />
        </div>
      )}
    </div>
  );
}
