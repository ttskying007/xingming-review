/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 全局 UI 设置配置（全局字体/强调色调节，审计缺项补全）
 *
 * 提供全局字体缩放（baseFontSize 0.9-1.3）与强调色（accentColor）的持久化配置，
 * 以 localStorage 保存。纯函数无 UI 依赖，供 useUISettings / UISettingsPanel 与
 * 消费组件（CSS 变量 --accent / html font-size）使用。
 *
 * 变更传播：面板保存后派发 UI_SETTINGS_CHANGE_EVENT，消费组件监听后重读生效。
 * 主题（深色/浅色/高对比）沿用 useThemeMode 既有体系，本模块不重复实现。
 */

// ═══════════════════════════════════════════
// 类型与常量
// ═══════════════════════════════════════════

export interface UISettingsConfig {
  /** 全局字体缩放系数（0.9-1.3，默认 1；作用于 html font-size，rem 类字号整体缩放） */
  baseFontSize: number;
  /** 强调色（hex，#d97706 琥珀 = DESIGN.md 主色金） */
  accentColor: string;
}

/** 存储 key（xmsy 前缀防第三方键冲突） */
export const UI_SETTINGS_STORAGE_KEY = "xmsy:ui_settings";

/** 面板变更后派发的事件名（消费组件监听后重读；xmsy 前缀与 ui_texts/module_labels 对齐） */
export const UI_SETTINGS_CHANGE_EVENT = "xmsy:ui-settings-change";

/** 默认设置（对齐 DESIGN.md：主色金 #d97706，字号 1.0） */
export const DEFAULT_UI_SETTINGS: UISettingsConfig = {
  baseFontSize: 1,
  accentColor: "#d97706",
};

/** 字号合法区间 */
export const BASE_FONT_RANGE: [number, number] = [0.9, 1.3];
/** 字号步进 */
export const BASE_FONT_STEP = 0.05;

/** 预设强调色板（DESIGN.md 语义：金=日木吉星、紫=太阴/身度/星轨、其余为状态/体系色） */
export const ACCENT_PRESETS: { name: string; color: string }[] = [
  { name: "琥珀金", color: "#d97706" },
  { name: "星云紫", color: "#6366f1" },
  { name: "天青", color: "#38bdf8" },
  { name: "翠玉", color: "#10b981" },
  { name: "朱砂", color: "#ef4444" },
  { name: "桃粉", color: "#f472b6" },
  { name: "湖蓝", color: "#22d3ee" },
  { name: "青柠", color: "#84cc16" },
];

// ═══════════════════════════════════════════
// 钳制与合并
// ═══════════════════════════════════════════

const clamp = (v: number, [lo, hi]: [number, number]): number =>
  Math.max(lo, Math.min(hi, v));

/** 将非法数值钳制到合法区间（坏类型回退默认） */
export function clampUISettings(cfg: Partial<UISettingsConfig>): UISettingsConfig {
  return {
    baseFontSize: typeof cfg.baseFontSize === "number" && isFinite(cfg.baseFontSize)
      ? clamp(cfg.baseFontSize, BASE_FONT_RANGE)
      : DEFAULT_UI_SETTINGS.baseFontSize,
    accentColor: typeof cfg.accentColor === "string" && /^#[\da-fA-F]{6}$/.test(cfg.accentColor)
      ? cfg.accentColor
      : DEFAULT_UI_SETTINGS.accentColor,
  };
}

/** 合并配置（非法值回退默认） */
export function resolveUISettings(cfg: Partial<UISettingsConfig> | null | undefined): UISettingsConfig {
  return clampUISettings(cfg ?? {});
}

// ═══════════════════════════════════════════
// 持久化
// ═══════════════════════════════════════════

/** 读取 localStorage（坏 JSON / 坏结构回退默认；不抛异常） */
export function loadUISettings(): UISettingsConfig {
  try {
    const raw = localStorage.getItem(UI_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return resolveUISettings(parsed as Partial<UISettingsConfig>);
      }
    }
  } catch {
    /* localStorage 不可用/坏 JSON 回退默认 */
  }
  return { ...DEFAULT_UI_SETTINGS };
}

/** 保存到 localStorage（坏环境静默忽略） */
export function saveUISettings(cfg: UISettingsConfig): void {
  try {
    localStorage.setItem(UI_SETTINGS_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
}

/** 派发变更事件（非浏览器环境静默忽略） */
export function notifyUISettingsChange(): void {
  try {
    window.dispatchEvent(new CustomEvent(UI_SETTINGS_CHANGE_EVENT));
  } catch {
    /* node/SSR：无 window 则忽略 */
  }
}

/**
 * 将设置应用到 <html>：
 *  - --accent / --accent-strong / --accent-faint 覆盖强调色（组件经 var(--accent) 消费）
 *  - html font-size 缩放（rem 类字号整体跟随）
 * 默认配置（字号 1.00 + 琥珀金 #d97706）不写内联：内联优先级高于 .light-theme/.high-contrast
 * 类规则（useThemeMode 挂在 <html> class），默认即覆盖会静默破坏浅色/高对比主题的强调色。
 * 原子幂等：无 window 环境（SSR/测试 node）静默跳过。
 */
export function applyUISettingsToDom(cfg: UISettingsConfig): void {
  // 默认配置：清除内联变量（让主题体系类规则生效）；不写任何内联样式。
  const isDefault =
    cfg.baseFontSize === DEFAULT_UI_SETTINGS.baseFontSize &&
    cfg.accentColor === DEFAULT_UI_SETTINGS.accentColor;
  if (isDefault) {
    resetUISettingsDom();
    return;
  }
  try {
    const el = document.documentElement;
    el.style.setProperty("--accent", cfg.accentColor);
    // 强调色衍生色（hover 亮一档/边框浅一档，统一派生自用户色）
    const lighten = lightenHex(cfg.accentColor, 0.12);
    const faint = withAlpha(cfg.accentColor, 0.22);
    el.style.setProperty("--accent-strong", lighten);
    el.style.setProperty("--accent-faint", faint);
    // 全局字号缩放（16px 基准；仅 html 缩放，不动根字号语义）
    el.style.fontSize = `${Math.round(cfg.baseFontSize * 16 * 10) / 10}px`;
  } catch {
    /* node/SSR 静默 */
  }
}

/** 恢复 DOM 默认（重置到默认设置时调用） */
export function resetUISettingsDom(): void {
  try {
    const el = document.documentElement;
    el.style.removeProperty("--accent");
    el.style.removeProperty("--accent-strong");
    el.style.removeProperty("--accent-faint");
    el.style.removeProperty("font-size");
  } catch {
    /* ignore */
  }
}

// ═══════════════════════════════════════════
// 颜色工具（仅用于衍生色，不参与引擎计算）
// ═══════════════════════════════════════════

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (typeof hex !== "string" || !/^#([\da-fA-F]{3}|[\da-fA-F]{6})$/.test(hex)) return null;
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** 将 hex 颜色向白色/黑色方向混合 ratio（0-1）；非法输入原样返回 */
export function lightenHex(hex: string, ratio: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const { r, g, b } = rgb;
  const mix = (c: number, t: number) => Math.round(c + (t - c) * ratio);
  const to = ratio >= 0 ? 255 : 0;
  const rr = mix(r, to), gg = mix(g, to), bb = mix(b, to);
  return `#${[rr, gg, bb].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** 将 hex 颜色转为 rgba 字符串（alpha 0-1）；非法输入返回原色 */
export function withAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}
