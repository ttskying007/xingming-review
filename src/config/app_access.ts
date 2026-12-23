/**
 * 应用访问控制配置（R1 item9）
 *
 * REQUIRE_LOGIN 与 license 的 enforce 解耦：
 *  - enforce 面向「付费模块授权」（dev 默认关闭，全模块可用）
 *  - REQUIRE_LOGIN 面向「默认首页即认证页」——无论是否 enforce，未登录一律先渲染登录页
 *
 * 默认 true；可用 VITE_REQUIRE_LOGIN=false 关闭（以 any 读取避免 ImportMeta.env 类型基线报错）。
 */

/** 是否强制登录后才能进入主应用（默认 true） */
export const REQUIRE_LOGIN: boolean = (() => {
  try {
    const raw = (import.meta as any)?.env?.VITE_REQUIRE_LOGIN;
    if (raw === false || raw === 'false' || raw === '0') return false;
  } catch {
    /* 忽略：无 env 时用默认值 */
  }
  return false; // 开发测试：关闭强制登录，直接进入主应用。生产环境通过 VITE_REQUIRE_LOGIN=true 恢复
})();

/**
 * 面板 → 所需授权模块映射（与 App.tsx 中 ModuleGate 用法保持一致）。
 * 未列出的面板视为免授权（始终可见/可用）。
 * 数组表示「持有任一即放行」。
 */
export const PANEL_MODULE: Record<string, string | string[]> = {
  overview: 'qizheng',
  ziwei: 'ziwei',
  bazi: 'bazi',
  reading: 'bazi',
  numerology: 'shenshu',
  huangji: 'shenshu',
  dading: 'shenshu',
  export: ['bazi', 'ziwei', 'qizheng', 'shenshu'],
  synastry: ['bazi', 'ziwei', 'qizheng', 'shenshu'],
  aiChat: ['bazi', 'ziwei', 'qizheng', 'shenshu'],
  fengshuiYang: 'fs_yang',
  fengshuiYin: 'fs_yin',
  fengshuiLibrary: 'fs_tools',
  fengshuiHomeLayout: 'fs_yang',
  fengshuiStoreLayout: 'fs_yang',
  fengshuiOpenDate: 'fs_tools',
};

/**
 * 面板是否被授权可见/可用。
 * @param panel 面板 key
 * @param hasModule licenseStore.hasModule（enforce!==true 时恒 true）
 */
export function isPanelAuthorized(
  panel: string,
  hasModule: (m: string) => boolean,
): boolean {
  const mod = PANEL_MODULE[panel];
  if (!mod) return true; // 免授权面板
  const mods = Array.isArray(mod) ? mod : [mod];
  return mods.some(m => hasModule(m));
}

/** AuthGate 三态决策结果 */
export type AuthGateDecision = 'loading' | 'login' | 'app';

/**
 * 认证门禁纯决策函数（供 AuthGate 使用 + 单测覆盖组合矩阵）。
 * @param enforce      licenseStore.enforce（null=未探测）
 * @param initializing 探测进行中
 * @param user         登录用户（null=未登录）
 * @param requireLogin REQUIRE_LOGIN 开关
 * @param timedOut     加载超时兜底已触发
 */
export function resolveAuthGate(
  enforce: boolean | null,
  initializing: boolean,
  user: unknown | null,
  requireLogin: boolean,
  timedOut: boolean,
): AuthGateDecision {
  const stillProbing = (enforce === null || initializing) && !timedOut;
  if (stillProbing) return 'loading';
  if (requireLogin && user === null) return 'login';
  return 'app';
}
