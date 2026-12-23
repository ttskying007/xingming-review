/**
 * 「水法四步」汇总（B1038）
 *
 * 目的：把分散在四处的水法判读**汇总为一张卡**，便于用户与报告导出统一呈现：
 *   ① **水口**（DEM 汇流出口估值：方位 + 汇水面积）
 *   ② **互参**（形法/要素口径 ⇔ DEM 汇流口径的一致性，B1032）
 *   ③ **关拦**（水口砂类 + 形法关锁，B1033）
 *   ④ **坐向**（水口相对向首的方位关系，B1037）
 *
 * ⚠️ 诚实标注：四步结论均为**判读提示**，不改变任何既有评分；
 *   其依据均为 DEM/要素几何推算，最终须以**实地踏勘**为准。
 */

import type { WaterGateEstimate } from './hydrology_flow';
import type { WaterGateCrossCheck } from './water_gate_crosscheck';
import type { WaterGateLockAdvisory } from './water_gate_crosscheck';
import type { OrientationWaterResult } from './orientation_water_relation';

export type WaterStepTone = 'good' | 'caution' | 'bad' | 'neutral';

export interface WaterStepItem {
  /** 步骤序号 1–4 */
  step: 1 | 2 | 3 | 4;
  /** 步骤名 */
  title: '水口' | '互参' | '关拦' | '坐向';
  /** 一句话结论（短） */
  headline: string;
  /** 详细提示（可较长） */
  detail: string;
  tone: WaterStepTone;
}

export interface WaterMethodSummaryInput {
  demGate?: WaterGateEstimate | null;
  crossCheck?: WaterGateCrossCheck | null;
  lockAdvisory?: WaterGateLockAdvisory | null;
  orientation?: OrientationWaterResult | null;
}

export interface WaterMethodSummary {
  items: WaterStepItem[];
  /** 是否有任一步有数据 */
  hasData: boolean;
  /** 面向报告/导出的纯文本（多行） */
  text: string;
}

/** 8 方位词（0°=北） */
const DIR8 = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'];
function dir8(deg: number): string {
  return DIR8[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** 汇总「水法四步」（缺项自动省略；全部缺省时 hasData=false） */
export function summarizeWaterMethod(input: WaterMethodSummaryInput): WaterMethodSummary {
  const items: WaterStepItem[] = [];

  // ① 水口
  if (input.demGate) {
    items.push({
      step: 1,
      title: '水口',
      headline: `${dir8(input.demGate.bearingDeg)}方 · 汇水 ${input.demGate.areaKm2.toFixed(2)}km²`,
      detail:
        `DEM 汇流出口（推测口径）：方位 ${input.demGate.bearingDeg.toFixed(1)}°，` +
        `距穴约 ${input.demGate.distanceM}m，汇水面积 ${input.demGate.areaKm2.toFixed(2)}km²。` +
        '（地形汇流推算，非实测水系；宜与 OSM/实地比对。）',
      tone: 'neutral',
    });
  }

  // ② 互参
  if (input.crossCheck) {
    const c = input.crossCheck;
    const tone: WaterStepTone =
      c.status === 'mutual' ? 'good' : c.status === 'diverge' ? 'bad' : 'caution';
    const head =
      c.status === 'mutual' ? '两口径互为印证'
        : c.status === 'diverge' ? '两口径分岐'
          : c.status === 'dem_only' ? '仅 DEM 汇流口径'
            : c.status === 'osm_only' ? '仅形法/要素口径' : '无水口数据';
    items.push({
      step: 2,
      title: '互参',
      headline:
        head + (c.angleDiffDeg !== undefined ? `（角差 ${c.angleDiffDeg.toFixed(0)}°）` : ''),
      detail: c.note,
      tone,
    });
  }

  // ③ 关拦
  if (input.lockAdvisory && input.lockAdvisory.level !== 'unknown') {
    const a = input.lockAdvisory;
    const tone: WaterStepTone =
      a.level === 'well-locked' ? 'good' : a.level === 'partly-locked' ? 'caution' : 'bad';
    const head =
      a.level === 'well-locked' ? '关拦有力' : a.level === 'partly-locked' ? '部分关拦' : '未见关拦';
    items.push({
      step: 3,
      title: '关拦',
      headline: head + (a.hasSand ? `（水口砂 ${a.sandKinds.length} 类）` : ''),
      detail: a.note,
      tone,
    });
  }

  // ④ 坐向
  if (input.orientation) {
    const o = input.orientation;
    const tone: WaterStepTone =
      o.relation === 'descending' ? 'good'
        : o.relation === 'at-facing' ? 'bad'
          : o.relation === 'at-sitting' ? 'caution' : 'neutral';
    const head =
      o.relation === 'at-facing' ? '水口当面'
        : o.relation === 'at-sitting' ? '水口在坐山方'
          : o.relation === 'descending' ? '水口在下手' : '水口在上手';
    items.push({
      step: 4,
      title: '坐向',
      headline: `${head}（相对向首 ${o.relativeToFacingDeg.toFixed(0)}°）`,
      detail: o.note,
      tone,
    });
  }

  const hasData = items.length > 0;
  const text = hasData
    ? items
      .map((i) => `【${i.step}. ${i.title}】${i.headline}\n    ${i.detail.replace(/[*]{2}/g, '')}`)
      .join('\n')
    : '';

  return { items, hasData, text };
}

/** 有「须留意」级（bad/caution）结论时的简短提示，供上层置于显眼处 */
export function waterMethodCaution(summary: WaterMethodSummary): string | null {
  const bad = summary.items.filter((i) => i.tone === 'bad');
  if (bad.length) return `水法四步中 ${bad.length} 项须留意：${bad.map((b) => b.title).join('、')}`;
  const caution = summary.items.filter((i) => i.tone === 'caution');
  if (caution.length) return `水法四步中 ${caution.length} 项待察：${caution.map((c) => c.title).join('、')}`;
  return null;
}
