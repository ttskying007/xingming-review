/**
 * 透明罗盘 SVG 叠加层组件
 *
 * 33 层罗盘，从外到内：
 *  1. 二十八宿  2. 天星层  3. 二十四山  4. 天盘缝针(+7.5°)  5. 人盘中针(-7.5°)
 *  6. 地盘正针  7. 一百二十分金  8. 七十二龙穿山  9. 六十透地龙
 *  10. 二十四节气  11-33. 扩展层（可折叠）
 *
 * 用法：
 *   <TerrainLuopanOverlay facing={180} size={500} layers={5} opacity={0.6} />
 *   或嵌入 Leaflet DivIcon：html = renderLuopanSVG(...)
 */

import React, { useMemo } from 'react';
// G62b：盘面主题（盘底/环线/强调色），与 Canvas 专业盘共用同一预置表
import { LUOPAN_THEME_DEFAULT, withAlpha, type LuopanTheme } from './luopan_canvas_core';

// ──────── 公共接口 ────────
export interface TerrainLuopanProps {
  /** 穴位坐标（预留：当前组件未消费，供未来外部定位联动接入，B818 注记） */
  center?: [number, number];
  facing?: number;           // 朝向角度（0-360，0=正北）
  size?: number;             // SVG 像素尺寸
  layers?: number;           // 显示层数（1-33，默认5）
  opacity?: number;          // 透明度（默认0.6）
  theme?: LuopanTheme;       // G62b：盘面主题（缺省琥珀）
}

// ──────── 常量数据 ────────

/** 二十八宿（北→东→南→西） */
const MANSIONS = [
  '斗','牛','女','虚','危','室','壁',   // 北
  '奎','娄','胃','昴','毕','觜','参',   // 西（传统顺序在此位）
  '井','鬼','柳','星','张','翼','轸',   // 南
  '角','亢','氐','房','心','尾','箕',   // 东
];

/** 二十四山（天干+四维卦+地支，缺戊己居中不列） */
const MOUNTAINS_24 = [
  '壬','子','癸','丑','艮','寅',
  '甲','卯','乙','辰','巽','巳',
  '丙','午','丁','未','坤','申',
  '庚','酉','辛','戌','乾','亥',
];

const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

/** 六十透地龙（六十甲子） */
const SIXTY: string[] = [];
for (let i = 0; i < 60; i++) SIXTY.push(STEMS[i % 10] + BRANCHES[i % 12]);

/** 七十二龙穿山 */
const DRAGONS_72: string[] = Array.from({ length: 72 }, (_, i) => `${i * 5}°`);

/** 二十四节气 */
const SOLAR_TERMS = [
  '冬至','小寒','大寒','立春','雨水','惊蛰',
  '春分','清明','谷雨','立夏','小满','芒种',
  '夏至','小暑','大暑','立秋','处暑','白露',
  '秋分','寒露','霜降','立冬','小雪','大雪',
];

/** 天星层（12天星对应12地支方位） */
const CELESTIAL = ['天市','太乙','天厨','天牢','天柱','天庭',
                   '天马','天市','少微','天乙','太微','文昌'];

// ──────── 几何辅助 ────────
const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
const p2xy = (cx: number, cy: number, r: number, deg: number) => ({
  x: cx + r * Math.cos(toRad(deg)),
  y: cy + r * Math.sin(toRad(deg)),
});

/** 扇形路径 */
function sector(cx: number, cy: number, oR: number, iR: number, s: number, e: number) {
  const os = p2xy(cx, cy, oR, s), oe = p2xy(cx, cy, oR, e);
  const is_ = p2xy(cx, cy, iR, s), ie = p2xy(cx, cy, iR, e);
  const la = Math.abs(e - s) > 180 ? 1 : 0;
  return `M${os.x} ${os.y}A${oR} ${oR} 0 ${la} 1 ${oe.x} ${oe.y}` +
         `L${ie.x} ${ie.y}A${iR} ${iR} 0 ${la} 0 ${is_.x} ${is_.y}Z`;
}

// ──────── 样式预设 ────────
const PLATE_CLR = { heaven: '#E57373', human: '#81C784', earth: '#90CAF9' };

// ──────── 纯 SVG 渲染函数（可独立调用，供 DivIcon 使用）────────

export function renderLuopanSVG(opts: {
  facing?: number; layers?: number; size?: number; opacity?: number;
  theme?: LuopanTheme;
}): string {
  const { facing = 0, layers: numLayers = 5, size = 400, opacity = 1.0, theme = LUOPAN_THEME_DEFAULT } = opts;
  // 阶段2 W4：同参 memo——地图拖动/重绘会以相同参数频繁重建 DivIcon，
  // SVG 字符串构造（33层盘面数百节点）成本高，用小 LRU 缓存避免重复构造
  // 盘面与 facing 无关：缓存 key 去掉 facing，连续旋转朝向不再击穿 LRU（上限24），
  // 旋转仅发生在 buildOverlaySVG 外层拼接
  const key = `${numLayers}|${size}|${opacity}|${theme.id}`;
  let plate = svgCache.get(key);
  if (!plate) {
    plate = buildPlateSVG(size, numLayers, opacity, theme);
    if (svgCache.size >= 24) svgCache.delete(svgCache.keys().next().value!); // 淘汰最早项
    svgCache.set(key, plate);
  }
  return buildOverlaySVG(size, facing, plate);
}

/** renderLuopanSVG 同参缓存（插入序 LRU，上限 24 组参数） */
const svgCache = new Map<string, string>();

// ──────── React 组件 ────────

const TerrainLuopanOverlay: React.FC<TerrainLuopanProps> = ({
  facing = 0, size = 400, layers: numLayers = 5, opacity = 1.0, theme,
}) => (
  <div
    style={{ pointerEvents: 'none' }}
    dangerouslySetInnerHTML={{ __html: renderLuopanSVG({ facing, size, layers: numLayers, opacity, theme }) }}
  />
);

export default TerrainLuopanOverlay;

// ──────── SVG 构造核心 ────────

/** 静态盘面片段（背景 + 各层 + 核心圆），不含 facing——供 LRU 缓存复用 */
function buildPlateSVG(size: number, numLayers: number, opacity: number, theme: LuopanTheme = LUOPAN_THEME_DEFAULT): string {
  const cx = size / 2, cy = size / 2;
  // 自适应字号：保证小尺寸下仍可读（最小 7px）
  const fs = (ratio: number, min: number = 7) => Math.max(size * ratio, min);

  // 各圈半径（外→内）
  const R = {
    outer:  size * 0.48,
    m28:    size * 0.43,
    stars:  size * 0.38,
    m24:    size * 0.33,
    heaven: size * 0.28,
    human:  size * 0.24,
    earth:  size * 0.20,
    f120:   size * 0.16,
    d72:    size * 0.13,
    t60:    size * 0.10,
    solar:  size * 0.07,
    core:   size * 0.04,
  };

  const parts: string[] = [];

  // — 背景（G62b：底色/环线/强调色跟随盘面主题） —
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${R.outer + 6}" fill="${withAlpha(theme.bg, 0.78)}" stroke="${withAlpha(theme.ring, 0.6)}" stroke-width="1.5"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${R.outer + 2}" fill="none" stroke="${withAlpha(theme.accent, 0.35)}" stroke-width="0.8"/>`);

  // ——— Layer 1: 二十八宿 ———
  if (numLayers >= 1) {
    const step = 360 / 28;
    parts.push(`<g opacity="${Math.min(opacity * 1.5, 1)}">`);
    for (let i = 0; i < 28; i++) {
      const a0 = i * step, a1 = a0 + step, mid = a0 + step / 2;
      parts.push(`<path d="${sector(cx, cy, R.outer, R.m28, a0, a1)}" fill="rgba(160,60,160,0.12)" stroke="rgba(160,60,160,0.4)" stroke-width="0.6"/>`);
      const tp = p2xy(cx, cy, (R.outer + R.m28) / 2, mid);
      parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#d888d8" font-size="${fs(0.014)}" font-weight="bold" transform="rotate(${mid},${tp.x},${tp.y})">${MANSIONS[i]}</text>`);
    }
    parts.push(`</g>`);
  }

  // ——— Layer 2: 天星层 ———
  if (numLayers >= 2) {
    const step = 360 / 12;
    parts.push(`<g opacity="${Math.min(opacity * 1.4, 1)}">`);
    for (let i = 0; i < 12; i++) {
      const mid = i * step;
      const tp = p2xy(cx, cy, (R.m28 + R.stars) / 2, mid);
      parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#aaaaee" font-size="${fs(0.013)}" font-weight="bold" transform="rotate(${mid},${tp.x},${tp.y})">${CELESTIAL[i]}</text>`);
    }
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R.stars}" fill="none" stroke="rgba(120,120,200,0.45)" stroke-width="0.6"/>`);
    parts.push(`</g>`);
  }

  // ——— Layer 3: 二十四山（地盘正针）蓝色———
  if (numLayers >= 3) {
    const step = 15;
    parts.push(`<g opacity="${Math.min(opacity * 1.5, 1)}">`);
    for (let i = 0; i < 24; i++) {
      const a0 = i * step - 7.5, a1 = a0 + step, mid = i * step;
      parts.push(`<path d="${sector(cx, cy, R.m24, R.heaven, a0, a1)}" fill="rgba(15,25,60,0.5)" stroke="rgba(100,160,255,0.5)" stroke-width="0.6"/>`);
      const tp = p2xy(cx, cy, (R.m24 + R.heaven) / 2, mid);
      parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#64B5F6" font-size="${fs(0.022, 8)}" font-weight="bold" transform="rotate(${mid},${tp.x},${tp.y})">${MOUNTAINS_24[i]}</text>`);
    }
    parts.push(`</g>`);
  }

  // ——— Layer 4: 天盘缝针（+7.5°偏移）红色———
  if (numLayers >= 4) {
    const step = 15, off = 7.5;
    parts.push(`<g opacity="${Math.min(opacity * 1.4, 1)}">`);
    for (let i = 0; i < 24; i++) {
      const a0 = i * step - 7.5 + off, a1 = a0 + step, mid = i * step + off;
      parts.push(`<path d="${sector(cx, cy, R.heaven, R.human, a0, a1)}" fill="rgba(120,20,20,0.15)" stroke="rgba(255,100,100,0.45)" stroke-width="0.5"/>`);
      const tp = p2xy(cx, cy, (R.heaven + R.human) / 2, mid);
      parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#EF5350" font-size="${fs(0.018, 7)}" font-weight="bold" transform="rotate(${mid},${tp.x},${tp.y})">${MOUNTAINS_24[i]}</text>`);
    }
    parts.push(`</g>`);
  }

  // ——— Layer 5: 人盘中针（-7.5°偏移）绿色———
  if (numLayers >= 5) {
    const step = 15, off = -7.5;
    parts.push(`<g opacity="${Math.min(opacity * 1.4, 1)}">`);
    for (let i = 0; i < 24; i++) {
      const a0 = i * step - 7.5 + off, a1 = a0 + step, mid = i * step + off;
      parts.push(`<path d="${sector(cx, cy, R.human, R.earth, a0, a1)}" fill="rgba(20,80,20,0.15)" stroke="rgba(100,200,100,0.45)" stroke-width="0.5"/>`);
      const tp = p2xy(cx, cy, (R.human + R.earth) / 2, mid);
      parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#66BB6A" font-size="${fs(0.018, 7)}" font-weight="bold" transform="rotate(${mid},${tp.x},${tp.y})">${MOUNTAINS_24[i]}</text>`);
    }
    parts.push(`</g>`);
  }

  // ——— Layer 6: 地盘正针内圈（加强显示）———
  if (numLayers >= 6) {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R.earth}" fill="none" stroke="rgba(100,181,246,0.6)" stroke-width="1"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R.m24}" fill="none" stroke="rgba(100,181,246,0.4)" stroke-width="0.7"/>`);
  }

  // ——— Layer 7: 一百二十分金 ———
  if (numLayers >= 7) {
    const step = 3;
    parts.push(`<g opacity="${Math.min(opacity * 1.4, 1)}">`);
    for (let i = 0; i < 120; i++) {
      const a0 = i * step, a1 = a0 + step, mid = a0 + step / 2;
      const isMajor = i % 10 === 0;
      parts.push(`<path d="${sector(cx, cy, R.earth, R.f120, a0, a1)}" fill="${isMajor ? 'rgba(255,215,0,0.15)' : 'rgba(30,30,60,0.25)'}" stroke="rgba(255,215,0,0.3)" stroke-width="0.3"/>`);
      if (isMajor) {
        const tp = p2xy(cx, cy, (R.earth + R.f120) / 2, mid);
        const stemI = Math.floor(i / 12) % 10;
        const branchI = Math.floor(i / 10) % 12;
        parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#ffd700" font-size="${fs(0.010)}" font-weight="bold" transform="rotate(${mid},${tp.x},${tp.y})">${STEMS[stemI]}${BRANCHES[branchI]}</text>`);
      }
    }
    parts.push(`</g>`);
  }

  // ——— Layer 8: 七十二龙穿山 ———
  if (numLayers >= 8) {
    const step = 5;
    parts.push(`<g opacity="${Math.min(opacity * 1.3, 1)}">`);
    for (let i = 0; i < 72; i++) {
      const a0 = i * step, a1 = a0 + step, mid = a0 + step / 2;
      parts.push(`<path d="${sector(cx, cy, R.f120, R.d72, a0, a1)}" fill="rgba(20,40,20,0.25)" stroke="rgba(100,180,100,0.35)" stroke-width="0.3"/>`);
      if (i % 6 === 0) {
        const tp = p2xy(cx, cy, (R.f120 + R.d72) / 2, mid);
        parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#88cc88" font-size="${fs(0.009)}" transform="rotate(${mid},${tp.x},${tp.y})">${DRAGONS_72[i]}</text>`);
      }
    }
    parts.push(`</g>`);
  }

  // ——— Layer 9: 六十透地龙 ———
  if (numLayers >= 9) {
    const step = 6;
    parts.push(`<g opacity="${Math.min(opacity * 1.3, 1)}">`);
    for (let i = 0; i < 60; i++) {
      const a0 = i * step, a1 = a0 + step, mid = a0 + step / 2;
      parts.push(`<path d="${sector(cx, cy, R.d72, R.t60, a0, a1)}" fill="rgba(30,20,40,0.25)" stroke="rgba(180,140,200,0.3)" stroke-width="0.3"/>`);
      if (i % 5 === 0) {
        const tp = p2xy(cx, cy, (R.d72 + R.t60) / 2, mid);
        parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#cc99ee" font-size="${fs(0.009)}" transform="rotate(${mid},${tp.x},${tp.y})">${SIXTY[i]}</text>`);
      }
    }
    parts.push(`</g>`);
  }

  // ——— Layer 10: 二十四节气 ———
  if (numLayers >= 10) {
    const step = 15;
    parts.push(`<g opacity="${Math.min(opacity * 1.3, 1)}">`);
    for (let i = 0; i < 24; i++) {
      const a0 = i * step, a1 = a0 + step, mid = a0 + step / 2;
      parts.push(`<path d="${sector(cx, cy, R.t60, R.solar, a0, a1)}" fill="rgba(50,40,10,0.2)" stroke="rgba(220,200,60,0.35)" stroke-width="0.3"/>`);
      const tp = p2xy(cx, cy, (R.t60 + R.solar) / 2, mid);
      parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#eedd44" font-size="${fs(0.009)}" transform="rotate(${mid},${tp.x},${tp.y})">${SOLAR_TERMS[i]}</text>`);
    }
    parts.push(`</g>`);
  }

  // ——— Layers 11-33: 扩展层（同心圆 + 标签）———
  if (numLayers >= 11) {
    const EXT_NAMES = [
      '穿山卦','透地卦','星宿度','吉凶线','天星卦',
      '地纪','天纪','人纪','五行度','纳音',
      '卦运','卦气','元运','紫白','九星',
      '山水卦','龙卦','向卦','坐卦','分金卦',
      '抽爻','换象',
    ];
    const coreStep = (R.solar - R.core) / Math.max(numLayers - 10, 1);
    parts.push(`<g opacity="${Math.min(opacity * 1.2, 1)}">`);
    for (let i = 0; i < Math.min(numLayers - 10, EXT_NAMES.length); i++) {
      const r = R.solar - i * coreStep;
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(120,120,200,0.3)" stroke-width="0.4" stroke-dasharray="2,2"/>`);
      const tp = p2xy(cx, cy, r - coreStep * 0.4, 0);
      parts.push(`<text x="${tp.x}" y="${tp.y}" text-anchor="middle" dominant-baseline="central" fill="#8888cc" font-size="${fs(0.008)}">${EXT_NAMES[i]}</text>`);
    }
    parts.push(`</g>`);
  }

  // ——— 核心圆（G62b：底色/环线跟随盘面主题） ———
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${R.core}" fill="${withAlpha(theme.bg, 0.8)}" stroke="${withAlpha(theme.ring, 0.7)}" stroke-width="1"/>`);

  return parts.join('');
}

/** 外层叠加：盘面旋转组（盘转针不转）+ 绝对朝向的指针/北标记/角度文字 */
function buildOverlaySVG(size: number, facing: number, plate: string): string {
  const cx = size / 2, cy = size / 2;
  const fs = (ratio: number, min: number = 7) => Math.max(size * ratio, min);
  const outer = size * 0.48, core = size * 0.04;
  const parts: string[] = [];

  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="pointer-events:none">`);
  // 盘面随朝向 -facing 旋转（表盘模式：当前朝向的山转至正北），指针/北标记绝对朝向
  parts.push(`<g transform="rotate(${-facing}, ${cx}, ${cy})">`);
  parts.push(plate);
  parts.push(`</g>`);

  // ——— 朝向指针（红色粗线+发光）———
  const nEnd = p2xy(cx, cy, outer - 4, facing);
  const nStart = p2xy(cx, cy, core + 2, (facing + 180) % 360);
  parts.push(`<line x1="${nStart.x}" y1="${nStart.y}" x2="${nEnd.x}" y2="${nEnd.y}" stroke="#ff4444" stroke-width="3" stroke-linecap="round" opacity="0.95"/>`);
  parts.push(`<line x1="${nStart.x}" y1="${nStart.y}" x2="${nEnd.x}" y2="${nEnd.y}" stroke="rgba(255,100,100,0.3)" stroke-width="6" stroke-linecap="round"/>`);
  parts.push(`<circle cx="${nEnd.x}" cy="${nEnd.y}" r="${Math.max(size * 0.025, 4)}" fill="#ff4444" opacity="0.95"/>`);
  // 反向（坐山）小圆
  parts.push(`<circle cx="${nStart.x}" cy="${nStart.y}" r="${Math.max(size * 0.02, 3)}" fill="#4488ff" opacity="0.85"/>`);

  // ——— 北标记 ———
  const nNorth = p2xy(cx, cy, outer + 4, 0);
  parts.push(`<text x="${nNorth.x}" y="${nNorth.y}" text-anchor="middle" dominant-baseline="central" fill="#ff4444" font-size="${fs(0.025, 9)}" font-weight="bold">北</text>`);

  // ——— 中心角度文字 ———
  parts.push(`<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="${fs(0.022, 8)}" opacity="0.95">${facing.toFixed(1)}°</text>`);

  parts.push(`</svg>`);
  return parts.join('');
}
