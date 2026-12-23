/**
 * 33层专业罗盘 Canvas 绘制核心（与 React 无关，阶段1-8 自 ProfessionalLuopanCanvas 抽出）
 *
 * 消费方：
 * - ProfessionalLuopanCanvas.tsx（2D 薄壳：DPR 设置 + 事件命中检测）；
 * - YinTerrain3DScene.tsx（3D：离屏 canvas 绘制 → Three.js CanvasTexture 贴穴位水平面）。
 *
 * 数据仍取 LUOPAN_33_LAYERS；绘制行为与原组件逐像素一致（背景/分层显隐/字体计算/指针）。
 */

import {
  LUOPAN_33_LAYERS,
  LuopanLayer,
  isLayerVisible,
} from '../../engine/fengshui/luopan_data';

// ===== 布局结果（供 2D 壳做点击/悬停命中检测） =====

export interface LayerLayout {
  layer: LuopanLayer;
  innerR: number;
  outerR: number;
}

export interface LuopanRenderLayout {
  layers: LayerLayout[];
  centerR: number;
  cx: number;
  cy: number;
  maxR: number;
}

export interface LuopanRenderOptions {
  /** 逻辑边长（正方形，CSS px；DPR 缩放由调用方 setTransform 处理） */
  size: number;
  zoom: number;
  degree: number;
  sitting: string;
  facing: string;
  auspiciousSet?: Set<string>;
  inauspiciousSet?: Set<string>;
  /** 画布背景色；'transparent' 时跳过底色填充（3D 贴图用，外接圆外保持透明） */
  background?: string;
  /** R14：自定义层列表（从预设过滤），缺省使用 LUOPAN_33_LAYERS */
  layers?: LuopanLayer[];
  /** G62b：盘面主题（盘底/环线/强调/文字色），缺省琥珀（原配色） */
  theme?: LuopanTheme;
}

// ===== 盘面主题（G62b：盘色可调，2D/3D 共用同一预置表） =====

export interface LuopanTheme {
  /** 预置 id（localStorage 持久化键值） */
  id: string;
  /** 中文名（UI 色块提示） */
  label: string;
  /** 天池/盘底底色 */
  bg: string;
  /** 环线与外环描边色 */
  ring: string;
  /** 强调色（坐山高亮/中心点/方向指示/坐向文字） */
  accent: string;
  /** 盘面主文字色 */
  text: string;
  /** transparent 模式下的圆盘底色（3D 贴图用） */
  plate: string;
}

/** 预置盘色（默认琥珀 = 原配色，其余为主题扩展） */
export const LUOPAN_THEMES: LuopanTheme[] = [
  { id: 'amber',     label: '琥珀', bg: '#0a0a2a', ring: '#6a6aaa', accent: '#fbbf24', text: '#e0e0f0', plate: 'rgba(15, 23, 42, 0.88)' },
  { id: 'gold',      label: '鎏金', bg: '#1c1405', ring: '#b8963e', accent: '#f5c542', text: '#f3e5ab', plate: 'rgba(28, 20, 5, 0.9)' },
  { id: 'cyan',      label: '青碧', bg: '#06202e', ring: '#2f7ea3', accent: '#38bdf8', text: '#bae6fd', plate: 'rgba(6, 32, 46, 0.9)' },
  { id: 'jade',      label: '青玉', bg: '#0a1f14', ring: '#3f8f5f', accent: '#4ade80', text: '#bbf7d0', plate: 'rgba(10, 31, 20, 0.9)' },
  { id: 'cinnabar',  label: '朱砂', bg: '#2a0d0d', ring: '#a34f4f', accent: '#f87171', text: '#fecaca', plate: 'rgba(42, 13, 13, 0.9)' },
  { id: 'indigo',    label: '靛青', bg: '#0d1440', ring: '#4a55b8', accent: '#818cf8', text: '#c7d2fe', plate: 'rgba(13, 20, 64, 0.9)' },
];

export const LUOPAN_THEME_DEFAULT: LuopanTheme = LUOPAN_THEMES[0];

/** 按 id 取盘面主题（未知 id 回退琥珀默认） */
export function getLuopanTheme(id?: string): LuopanTheme {
  return LUOPAN_THEMES.find(t => t.id === id) ?? LUOPAN_THEME_DEFAULT;
}

/** 颜色加透明度：接受 #rrggbb / rgba(...)，统一输出 rgba(r,g,b,a) */
export function withAlpha(color: string, alpha: number): string {
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const parts = m[1].split(',').map(s => parseFloat(s.trim()));
    return `rgba(${Math.round(parts[0])},${Math.round(parts[1])},${Math.round(parts[2])},${alpha})`;
  }
  const hex = color.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16); // trunc-ok: 十六进制颜色解析（文本裁剪，非列表）
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ===== 分层显隐与字体计算 =====

export function getVisibleLayers(zoom: number, layers?: LuopanLayer[]): LuopanLayer[] {
  const source = layers ?? LUOPAN_33_LAYERS;
  return source.filter(l => isLayerVisible(l, zoom));
}

export function shouldDrawText(layer: LuopanLayer, zoom: number): boolean {
  if (layer.id === 1) return false;
  if (layer.sectors <= 12) return true;
  if (layer.sectors <= 24) return zoom >= 0.9;
  if (layer.sectors <= 60) return zoom >= 1.3;
  if (layer.sectors <= 72) return zoom >= 1.6;
  if (layer.sectors <= 120) return zoom >= 2.2;
  if (layer.sectors <= 360) return zoom >= 3.0;
  return zoom >= 4.0;
}

export function calcFontSize(zoom: number, ringWidth: number): number {
  const base = Math.min(16, Math.max(10, 10 + (zoom - 1) * 1.5));
  return Math.min(base, ringWidth * 0.45);
}

// ===== 单层绘制 =====

export function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: LuopanLayer,
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  zoom: number,
  auspiciousSet: Set<string>,
  inauspiciousSet: Set<string>,
  sitting: string,
  facing: string,
  theme: LuopanTheme = LUOPAN_THEME_DEFAULT,
) {
  const sectorAngle = (Math.PI * 2) / layer.sectors;
  const midRadius = (innerRadius + outerRadius) / 2;
  const ringWidth = outerRadius - innerRadius;
  const fontSize = calcFontSize(zoom, ringWidth);
  const drawText = shouldDrawText(layer, zoom);
  const bgColor = layer.colors?.[0] ?? '#1a1a3a';

  for (let i = 0; i < layer.sectors; i++) {
    const compassAngle = ((i + 0.5) / layer.sectors) * 360 + layer.offset;
    const canvasAngle = ((compassAngle - 90) * Math.PI) / 180;
    const startAngle = canvasAngle - sectorAngle / 2;
    const endAngle = canvasAngle + sectorAngle / 2;
    const label = layer.labels[i] ?? '';

    // Fill color
    let fillColor = bgColor;
    if (label === sitting) {
      fillColor = withAlpha(theme.accent, 0.35);
    } else if (label === facing) {
      fillColor = 'rgba(34, 211, 238, 0.25)';
    } else if (auspiciousSet.has(label)) {
      fillColor = 'rgba(34, 197, 94, 0.3)';
    } else if (inauspiciousSet.has(label)) {
      fillColor = 'rgba(239, 68, 68, 0.3)';
    }

    // Sector background
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, startAngle, endAngle);
    ctx.arc(cx, cy, innerRadius, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    // Dividing line
    ctx.strokeStyle = withAlpha(theme.ring, 0.4);
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(cx + innerRadius * Math.cos(startAngle), cy + innerRadius * Math.sin(startAngle));
    ctx.lineTo(cx + outerRadius * Math.cos(startAngle), cy + outerRadius * Math.sin(startAngle));
    ctx.stroke();

    // Label
    if (drawText && label) {
      const textX = cx + midRadius * Math.cos(canvasAngle);
      const textY = cy + midRadius * Math.sin(canvasAngle);

      ctx.save();
      ctx.translate(textX, textY);

      let textRotation = canvasAngle;
      const normalizedCompass = ((compassAngle % 360) + 360) % 360;
      if (normalizedCompass > 90 && normalizedCompass < 270) {
        textRotation += Math.PI;
      }
      ctx.rotate(textRotation);

      ctx.fillStyle = label === sitting ? theme.accent : label === facing ? '#22d3ee' : theme.text;
      ctx.font = `${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Truncate long labels for fine layers
      const maxLen = layer.sectors <= 24 ? 6 : layer.sectors <= 60 ? 4 : 3;
      const displayLabel = label.length > maxLen ? label.slice(0, maxLen) : label;
      ctx.fillText(displayLabel, 0, 0);

      ctx.restore();
    }
  }

  // Ring boundaries
  ctx.strokeStyle = withAlpha(theme.ring, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.stroke();
}

// ===== 天池（中心）绘制 =====

export function drawCenter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  degree: number,
  sitting: string,
  facing: string,
  zoom: number,
  theme: LuopanTheme = LUOPAN_THEME_DEFAULT,
) {
  // Background
  ctx.fillStyle = theme.bg;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = theme.ring;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Inner ring
  const innerR = radius * 0.72;
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.strokeStyle = withAlpha(theme.ring, 0.4);
  ctx.lineWidth = 0.5;
  ctx.stroke();

  // Compass needle (blue north / red south, always vertical)
  const needleLen = radius * 0.88;

  // Blue half (north, pointing up)
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy - needleLen);
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Red half (south, pointing down)
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx, cy + needleLen);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Needle tips (triangles)
  ctx.beginPath();
  ctx.moveTo(cx, cy - needleLen);
  ctx.lineTo(cx - 3, cy - needleLen + 6);
  ctx.lineTo(cx + 3, cy - needleLen + 6);
  ctx.closePath();
  ctx.fillStyle = '#3b82f6';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy + needleLen);
  ctx.lineTo(cx - 3, cy + needleLen - 6);
  ctx.lineTo(cx + 3, cy + needleLen - 6);
  ctx.closePath();
  ctx.fillStyle = '#ef4444';
  ctx.fill();

  // Center dot
  ctx.beginPath();
  ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  // Direction indicator (small arrow toward degree)
  if (radius > 20) {
    const indAngle = ((degree - 90) * Math.PI) / 180;
    const indLen = radius * 0.5;
    const indX = cx + indLen * Math.cos(indAngle);
    const indY = cy + indLen * Math.sin(indAngle);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(indX, indY);
    ctx.strokeStyle = withAlpha(theme.accent, 0.6);
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // N/S labels
  if (radius > 15) {
    const labelSize = Math.min(10, radius * 0.28);
    ctx.font = `${labelSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#3b82f6';
    ctx.fillText('N', cx + radius * 0.55, cy - radius * 0.55);
    ctx.fillStyle = '#ef4444';
    ctx.fillText('S', cx - radius * 0.55, cy + radius * 0.55);
  }

  // Sitting + degree text
  if (radius > 25 && zoom >= 1) {
    const textSize = Math.min(9, radius * 0.22);
    ctx.font = `${textSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.accent;
    ctx.fillText(`${sitting}·${degree.toFixed(0)}°`, cx, cy - radius * 0.3);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`向${facing}`, cx, cy + radius * 0.3);
  }
}

// ===== 醒目朝向指针（R1：旋转交互期间的动态层） =====

/**
 * 全径朝向指针：红色粗线指向 degree（向），蓝色反向线（坐），带箭头与端点圆。
 * 在盘面贴图之上绘制，供拖拽旋转时视觉跟手。
 */
export function drawFacingPointer(
  ctx: CanvasRenderingContext2D,
  layout: LuopanRenderLayout,
  degree: number,
) {
  const { cx, cy, maxR, centerR } = layout;
  const rad = ((degree - 90) * Math.PI) / 180;
  const oppRad = rad + Math.PI;
  const tipX = cx + (maxR - 3) * Math.cos(rad);
  const tipY = cy + (maxR - 3) * Math.sin(rad);
  const tailX = cx + (maxR - 3) * Math.cos(oppRad);
  const tailY = cy + (maxR - 3) * Math.sin(oppRad);
  const startX = cx + (centerR + 2) * Math.cos(rad);
  const startY = cy + (centerR + 2) * Math.sin(rad);
  const backX = cx + (centerR + 2) * Math.cos(oppRad);
  const backY = cy + (centerR + 2) * Math.sin(oppRad);

  // 发光底衬
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(tipX, tipY);
  ctx.strokeStyle = 'rgba(255,100,100,0.25)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 向（红）
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(tipX, tipY);
  ctx.strokeStyle = 'rgba(255,68,68,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 坐（蓝，稍细）
  ctx.beginPath();
  ctx.moveTo(backX, backY);
  ctx.lineTo(tailX, tailY);
  ctx.strokeStyle = 'rgba(68,136,255,0.65)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 箭头（向端）
  const ah = 9;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - ah * Math.cos(rad - 0.32), tipY - ah * Math.sin(rad - 0.32));
  ctx.lineTo(tipX - ah * Math.cos(rad + 0.32), tipY - ah * Math.sin(rad + 0.32));
  ctx.closePath();
  ctx.fillStyle = '#ff4444';
  ctx.fill();

  // 端点圆
  ctx.beginPath();
  ctx.arc(tailX, tailY, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(68,136,255,0.85)';
  ctx.fill();
  ctx.lineCap = 'butt';
}

// ===== 全盘绘制（组合入口） =====

/**
 * 静态盘面（33层圆环，不含天池动态指示）——R1 离屏缓存单元。
 * degree/指针不参与绘制：degree/zoom/size/坐向高亮不变时可整帧复用贴图。
 */
export function renderLuopanDial(
  ctx: CanvasRenderingContext2D,
  options: LuopanRenderOptions,
): LuopanRenderLayout {
  const {
    size, zoom, sitting, facing,
    auspiciousSet = new Set<string>(),
    inauspiciousSet = new Set<string>(),
    background = '#0f172a',
    layers: customLayers,
    theme = LUOPAN_THEME_DEFAULT,
  } = options;

  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = size / 2 - 4;

  // Background（3D 贴图传 'transparent'：只画圆盘底色，外接圆外保持透明）
  if (background !== 'transparent') {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, size, size);
  } else {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = theme.plate;
    ctx.beginPath();
    ctx.arc(cx, cy, maxRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Determine visible layers（R14：支持自定义层列表）
  const visibleLayers = getVisibleLayers(zoom, customLayers);

  // Center radius
  const centerRadius = Math.max(15, maxRadius * 0.06);

  // Ring layers (excluding 天池)
  const ringLayers = visibleLayers.filter(l => l.id !== 1);
  const availableRadius = maxRadius - centerRadius;
  const ringWidth = availableRadius / Math.max(ringLayers.length, 1);

  const layerLayouts: LayerLayout[] = [];

  // Draw layers from outer to inner
  for (let i = ringLayers.length - 1; i >= 0; i--) {
    const layer = ringLayers[i];
    const innerR = centerRadius + i * ringWidth;
    const outerR = innerR + ringWidth;
    drawLayer(ctx, layer, cx, cy, innerR, outerR, zoom, auspiciousSet, inauspiciousSet, sitting, facing, theme);
    layerLayouts.unshift({ layer, innerR, outerR });
  }

  // Outer border
  ctx.strokeStyle = theme.ring;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, maxRadius, 0, Math.PI * 2);
  ctx.stroke();

  return { layers: layerLayouts, centerR: centerRadius, cx, cy, maxR: maxRadius };
}

/**
 * 在给定 2D 上下文上绘制整个罗盘（逻辑坐标 size×size），返回布局供命中检测。
 * DPR/贴图分辨率由调用方通过 canvas 物理尺寸 + setTransform 控制。
 * （行为与拆分前逐像素一致：盘面 + 天池；3D CanvasTexture 消费方不受影响。）
 */
export function renderLuopan(
  ctx: CanvasRenderingContext2D,
  options: LuopanRenderOptions,
): LuopanRenderLayout {
  const layout = renderLuopanDial(ctx, options);
  const { degree, sitting, facing, zoom, theme } = options;
  drawCenter(ctx, layout.cx, layout.cy, layout.centerR, degree, sitting, facing, zoom, theme);
  return layout;
}
