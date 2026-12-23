/**
 * 风水地图统一标识体系 (MapAnnotation Schema) v1.0
 *
 * 目标：所有风水引擎（阴宅/阳宅/门店/罗盘）的地图标识输出统一为
 * MapAnnotation 结构，由 Leaflet / MapLibre 各自的渲染适配器消费，
 * 消除各组件散落的绘制代码，保证颜色/线型/字号全局一致。
 *
 * 几何类型：点 / 线 / 折线 / 带箭头虚线 / 圆 / 方 / 多边形 / 扇形范围 / 文字
 * 语义类别：神煞 / 吉凶 / 流年布煞 / 坐向布煞 / 飞星 / 紫白 / 八宅 / 峦头 / 四象 / 物理环境
 */

// ═══════════════════════════════════════════
// 几何类型
// ═══════════════════════════════════════════

/** 经纬度坐标 [lat, lng] */
export type LatLng = [number, number];

export type AnnotationGeometry =
  | { kind: 'point'; position: LatLng }
  | { kind: 'line'; from: LatLng; to: LatLng }
  | { kind: 'polyline'; path: LatLng[] }
  | { kind: 'arrow'; path: LatLng[]; dashed?: boolean }  // 带箭头（虚线）方向线
  | { kind: 'circle'; center: LatLng; radiusMeters: number }
  | { kind: 'rect'; bounds: [LatLng, LatLng] }           // [西南角, 东北角]
  | { kind: 'polygon'; path: LatLng[] }
  | { kind: 'sector'; center: LatLng; radiusMeters: number; startAngle: number; endAngle: number } // 扇形范围（角度：正北0°顺时针）
  | { kind: 'label'; position: LatLng };                  // 纯文字标注

// ═══════════════════════════════════════════
// 语义类别
// ═══════════════════════════════════════════

/** 标识语义类别 */
export type AnnotationCategory =
  | 'shensha'        // 神煞
  | 'auspicious'     // 吉位
  | 'inauspicious'   // 凶位
  | 'annual-sha'     // 流年布煞
  | 'sitting-sha'    // 坐向布煞
  | 'flying-star'    // 玄空飞星
  | 'ziwei-star'     // 紫白九星
  | 'bazhai'         // 八宅游年
  | 'luantou'        // 峦头形势（龙/砂/穴/水/明堂）
  | 'four-symbols'   // 四象（青龙/白虎/朱雀/玄武）
  | 'physical'       // 物理环境（崖/峰/路/水/桥/高低点）
  | 'water'          // 水法（来水/去水/水口）
  | 'dragon'         // 龙脉
  | 'axis'           // 坐向轴线
  | 'mingtang'       // 明堂
  | 'sand-type'      // 砂体细类（捍门/华表/北辰/罗星/下关砂/官曜/插耳/蝉翼）
  | 'water-form'     // 五形水城（金木水火土/九曲/虾须合襟/天门地户）
  | 'heatmap'        // 穴位吉凶热区
  | 'day-star'       // 流日流时飞星
  | 'liushi'         // 阳宅六事（门路灶井坑厕）
  | 'chongsha';      // 冲煞（路冲/反弓/壁刀/天斩）

/** 吉凶倾向（决定主色调） */
export type AnnotationTone = 'auspicious' | 'inauspicious' | 'neutral' | 'warning' | 'info';

// ═══════════════════════════════════════════
// 视觉样式
// ═══════════════════════════════════════════

export interface AnnotationStyle {
  /** 主色（线条/边框/文字） */
  color: string;
  /** 填充色（面状几何） */
  fillColor?: string;
  /** 填充透明度（规范上限 0.15，避免遮挡地图） */
  fillOpacity?: number;
  /** 线宽（像素，恒定不随缩放变化） */
  weight?: number;
  /** 虚线样式，如 '6,4' */
  dashArray?: string;
  /** 线条透明度 */
  opacity?: number;
  /** 文字字号（px） */
  fontSize?: number;
  /** 图标符号（emoji或单字符，点状标识使用） */
  symbol?: string;
}

// ═══════════════════════════════════════════
// 统一标识结构
// ═══════════════════════════════════════════

export interface MapAnnotation {
  /** 唯一ID（同图层内去重用） */
  id: string;
  /** 语义类别 */
  category: AnnotationCategory;
  /** 吉凶倾向 */
  tone: AnnotationTone;
  /** 几何形状 */
  geometry: AnnotationGeometry;
  /** 标注文字（可选） */
  label?: string;
  /** 悬浮详情（popup内容，支持简单HTML） */
  detail?: string;
  /** 显示优先级 1-10（碰撞时保留高优先级；10最高） */
  priority?: number;
  /** 自定义样式（覆盖类别默认样式） */
  style?: Partial<AnnotationStyle>;
  /** 最小显示缩放级别（低于此zoom隐藏，防止低倍率拥挤） */
  minZoom?: number;
  /** 关联术语库术语ID（点击弹术语知识卡） */
  termId?: string;
  /** 图上直标数值（如评分/高程/距离） */
  value?: number;
  /** 双向联动锚点ID（与右侧详解条目对应） */
  linkId?: string;
}

// ═══════════════════════════════════════════
// 全局颜色规范
// ═══════════════════════════════════════════

/** 风水标识颜色规范（全局唯一来源） */
export const FS_COLORS = {
  /** 吉系 - 绿 */
  auspicious: '#22c55e',
  /** 凶系 - 红 */
  inauspicious: '#ef4444',
  /** 煞曜警示 - 黄 */
  warning: '#f59e0b',
  /** 水系 - 蓝 */
  water: '#38bdf8',
  /** 龙脉 - 朱红 */
  dragon: '#dc2626',
  /** 砂体 - 棕 */
  sand: '#a16207',
  /** 中性信息 - 灰蓝 */
  info: '#94a3b8',
  /** 坐向轴线 - 紫 */
  axis: '#a78bfa',
  /** 明堂 - 金 */
  mingtang: '#fbbf24',
  /** 四象专色 */
  qinglong: '#00CED1',
  baihu: '#C0C0C0',
  zhuque: '#FF6347',
  xuanwu: '#4B0082',
} as const;

/** 类别 → 默认样式映射 */
export const CATEGORY_DEFAULT_STYLES: Record<AnnotationCategory, AnnotationStyle> = {
  'shensha':      { color: FS_COLORS.warning, weight: 2, fontSize: 11, fillOpacity: 0.12, symbol: '⚠' },
  'auspicious':   { color: FS_COLORS.auspicious, weight: 2, fontSize: 11, fillOpacity: 0.12, symbol: '✓' },
  'inauspicious': { color: FS_COLORS.inauspicious, weight: 2, fontSize: 11, fillOpacity: 0.12, symbol: '✗' },
  'annual-sha':   { color: FS_COLORS.inauspicious, weight: 2, dashArray: '6,4', fontSize: 11, fillOpacity: 0.1, symbol: '☄' },
  'sitting-sha':  { color: '#f87171', weight: 2, dashArray: '4,3', fontSize: 11, fillOpacity: 0.1, symbol: '⊗' },
  'flying-star':  { color: '#c084fc', weight: 1.5, fontSize: 12, fillOpacity: 0.08, symbol: '★' },
  'ziwei-star':   { color: '#e879f9', weight: 1.5, fontSize: 12, fillOpacity: 0.08, symbol: '✦' },
  'bazhai':       { color: '#34d399', weight: 1.5, fontSize: 11, fillOpacity: 0.08, symbol: '☯' },
  'luantou':      { color: FS_COLORS.sand, weight: 2.5, fontSize: 11, fillOpacity: 0.15 },
  'four-symbols': { color: FS_COLORS.qinglong, weight: 3, dashArray: '8,4', fontSize: 12, fillOpacity: 0.1 },
  'physical':     { color: FS_COLORS.info, weight: 2, fontSize: 10, fillOpacity: 0.12 },
  'water':        { color: FS_COLORS.water, weight: 2.5, fontSize: 11, fillOpacity: 0.15, symbol: '〜' },
  'dragon':       { color: FS_COLORS.dragon, weight: 3, fontSize: 12, fillOpacity: 0.1 },
  'axis':         { color: FS_COLORS.axis, weight: 2, dashArray: '10,5', fontSize: 11 },
  'mingtang':     { color: FS_COLORS.mingtang, weight: 2, fontSize: 11, fillOpacity: 0.12, symbol: '◎' },
  'sand-type':    { color: FS_COLORS.sand, weight: 2, fontSize: 11, fillOpacity: 0.12, symbol: '▲' },
  'water-form':   { color: FS_COLORS.water, weight: 2.5, dashArray: '2,4', fontSize: 11, fillOpacity: 0.12, symbol: '≈' },
  'heatmap':      { color: FS_COLORS.mingtang, weight: 0, fontSize: 10, fillOpacity: 0.2 },
  'day-star':     { color: '#f472b6', weight: 1.5, dashArray: '3,3', fontSize: 11, fillOpacity: 0.08, symbol: '☆' },
  'liushi':       { color: '#fb923c', weight: 2, fontSize: 11, fillOpacity: 0.1, symbol: '⌂' },
  'chongsha':     { color: FS_COLORS.inauspicious, weight: 2.5, dashArray: '8,3', fontSize: 11, fillOpacity: 0.1, symbol: '⚡' },
};

/** 吉凶倾向 → 主色覆盖（tone 优先于 category 默认色） */
export const TONE_COLORS: Record<AnnotationTone, string | null> = {
  auspicious: FS_COLORS.auspicious,
  inauspicious: FS_COLORS.inauspicious,
  warning: FS_COLORS.warning,
  info: FS_COLORS.info,
  neutral: null, // 保留类别默认色
};

/**
 * 解析标识最终样式：类别默认 → tone 主色覆盖 → 自定义 style 覆盖
 */
export function resolveAnnotationStyle(anno: MapAnnotation): AnnotationStyle {
  const base = CATEGORY_DEFAULT_STYLES[anno.category] || CATEGORY_DEFAULT_STYLES['physical'];
  const toneColor = TONE_COLORS[anno.tone];
  const merged: AnnotationStyle = {
    ...base,
    ...(toneColor ? { color: toneColor } : {}),
    ...(anno.style || {}),
  };
  // 强制执行填充透明度上限规范
  if (merged.fillOpacity !== undefined && merged.fillOpacity > 0.2) {
    merged.fillOpacity = 0.2;
  }
  if (!merged.fillColor) merged.fillColor = merged.color;
  return merged;
}

/** 物理环境要素类型（阴宅/阳宅/门店选址通用） */
export type PhysicalFeatureType =
  | 'cliff'      // 崖（坡度>60°）
  | 'peak'       // 山峰
  | 'saddle'     // 鞍部
  | 'ridge'      // 山脊线
  | 'valley'     // 山谷线
  | 'gully'      // 冲沟
  | 'terrace'    // 台地
  | 'road'       // 道路
  | 'river'      // 水系
  | 'bridge'     // 桥梁
  | 'highpoint'  // 局部高点
  | 'lowpoint';  // 局部低点

/** 物理要素 → 中文名与显示符号 */
export const PHYSICAL_FEATURE_META: Record<PhysicalFeatureType, { name: string; symbol: string; color: string }> = {
  cliff:     { name: '崖', symbol: '⛰', color: '#b91c1c' },
  peak:      { name: '峰', symbol: '▲', color: '#7c3aed' },
  saddle:    { name: '鞍部', symbol: '⌣', color: '#0891b2' },
  ridge:     { name: '山脊', symbol: '⋀', color: '#a16207' },
  valley:    { name: '山谷', symbol: '⋁', color: '#0e7490' },
  gully:     { name: '冲沟', symbol: '≀', color: '#dc2626' },
  terrace:   { name: '台地', symbol: '▭', color: '#65a30d' },
  road:      { name: '道路', symbol: '═', color: '#78716c' },
  river:     { name: '水系', symbol: '〜', color: '#38bdf8' },
  bridge:    { name: '桥', symbol: '⌒', color: '#f59e0b' },
  highpoint: { name: '高点', symbol: '↑', color: '#8b5cf6' },
  lowpoint:  { name: '低点', symbol: '↓', color: '#06b6d4' },
};

/** 生成唯一标识ID */
let annoSeq = 0;
export function nextAnnotationId(prefix: string): string {
  annoSeq += 1;
  return `${prefix}-${annoSeq}`;
}
