/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 图形样式配置（Graph Style Config）
 *
 * 提供图表/地图标注的全局手工样式调整（字号/线色/线宽/背景），
 * 以 localStorage 持久化。纯函数无 UI 依赖，供 GraphStylePanel 与
 * 各消费组件（八字五行图、风水板块 SVG/地图标注，组5 共用）使用。
 *
 * 变更传播：面板保存后派发 GRAPH_STYLE_CHANGE_EVENT，图表组件监听后
 * 重读配置即时生效，避免跨组件状态耦合。
 */

// ═══════════════════════════════════════════
// 类型与常量
// ═══════════════════════════════════════════

export interface GraphStyleConfig {
  /** 图表文字字号（px，10-18，默认 12；SVG 文字全局生效） */
  fontSize: number;
  /** 自定义线色（仅 lineColorEnabled 时生效） */
  lineColor: string;
  /** 是否启用自定义线色（false=保持关系语义色） */
  lineColorEnabled: boolean;
  /** 连线宽度缩放系数（0.5-2.5，默认 1=原比例） */
  lineWidth: number;
  /** 图表容器背景色 */
  background: string;
}

/** 存储 key（全局共用，五行图与风水板块同一份配置；xmsy 前缀防与第三方键冲突） */
export const GRAPH_STYLE_STORAGE_KEY = 'xmsy:graph_style';

/** 面板变更后派发的事件名（图表组件监听后重读配置） */
export const GRAPH_STYLE_CHANGE_EVENT = 'graph-style-change';

export const DEFAULT_GRAPH_STYLE: GraphStyleConfig = {
  fontSize: 12,
  lineColor: '#94a3b8',
  lineColorEnabled: false,
  lineWidth: 1,
  background: '#0d0d1a',
};

/** 字号合法区间（px） */
export const FONT_SIZE_RANGE: [number, number] = [10, 18];
/** 线宽缩放合法区间（倍） */
export const LINE_WIDTH_RANGE: [number, number] = [0.5, 2.5];

// ═══════════════════════════════════════════
// 钳制与合并
// ═══════════════════════════════════════════

const clamp = (v: number, [lo, hi]: [number, number]): number =>
  Math.max(lo, Math.min(hi, v));

/** 将非法数值钳制到合法区间（坏类型回退默认） */
export function clampGraphStyle(cfg: GraphStyleConfig): GraphStyleConfig {
  return {
    fontSize: typeof cfg.fontSize === 'number' && isFinite(cfg.fontSize)
      ? clamp(cfg.fontSize, FONT_SIZE_RANGE)
      : DEFAULT_GRAPH_STYLE.fontSize,
    lineColor: typeof cfg.lineColor === 'string' && /^#[\da-fA-F]{6}$/.test(cfg.lineColor)
      ? cfg.lineColor
      : DEFAULT_GRAPH_STYLE.lineColor,
    lineColorEnabled: cfg.lineColorEnabled === true,
    lineWidth: typeof cfg.lineWidth === 'number' && isFinite(cfg.lineWidth)
      ? clamp(cfg.lineWidth, LINE_WIDTH_RANGE)
      : DEFAULT_GRAPH_STYLE.lineWidth,
    background: typeof cfg.background === 'string' && /^#[\da-fA-F]{6}$/.test(cfg.background)
      ? cfg.background
      : DEFAULT_GRAPH_STYLE.background,
  };
}

/** 部分覆盖合并默认（未提供字段取默认值） */
export function resolveGraphStyle(
  overrides: Partial<GraphStyleConfig>,
): GraphStyleConfig {
  return clampGraphStyle({ ...DEFAULT_GRAPH_STYLE, ...overrides });
}

// ═══════════════════════════════════════════
// 持久化
// ═══════════════════════════════════════════

/** localStorage 子集接口（便于测试注入内存存储） */
export interface GraphStyleStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): GraphStyleStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * 读取持久化配置；空/坏 JSON/缺字段均回退默认，绝不抛异常。
 * @param storage 缺省用全局 localStorage（SSR/禁用时返回默认）
 */
export function loadGraphStyle(
  storage?: GraphStyleStorage,
): GraphStyleConfig {
  const st = storage ?? defaultStorage();
  if (!st) return { ...DEFAULT_GRAPH_STYLE };
  try {
    const raw = st.getItem(GRAPH_STYLE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GRAPH_STYLE };
    return resolveGraphStyle(JSON.parse(raw) as Partial<GraphStyleConfig>);
  } catch {
    return { ...DEFAULT_GRAPH_STYLE };
  }
}

/** 持久化配置；写入失败（配额/隐私模式）静默忽略 */
export function saveGraphStyle(
  cfg: GraphStyleConfig,
  storage?: GraphStyleStorage,
): void {
  const st = storage ?? defaultStorage();
  if (!st) return;
  try {
    st.setItem(GRAPH_STYLE_STORAGE_KEY, JSON.stringify(clampGraphStyle(cfg)));
  } catch {
    /* 静默：持久化失败不影响本次会话生效 */
  }
}

/** 保存并广播变更事件（供 GraphStylePanel 与程序化调整调用） */
export function notifyGraphStyleChange(): void {
  try {
    window.dispatchEvent(new CustomEvent(GRAPH_STYLE_CHANGE_EVENT));
  } catch {
    /* 非浏览器环境（SSR/测试 node 环境）忽略 */
  }
}
