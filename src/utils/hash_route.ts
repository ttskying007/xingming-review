/**
 * R10 后台管理 — 独立页 hash 路由（零依赖，hashchange 驱动）
 *
 * 后台管理与用户主应用完全分离：仅 URL hash 为 #/admin 时由 AdminRoute
 * 分发到独立管理页（绕过 AuthGate）；主应用界面不渲染任何管理入口，
 * 普通用户不可见、不可达。管理员凭 URL 直达 + ADMIN_TOKEN 令牌登录。
 */

export const ADMIN_HASH = '#/admin';

/** 当前 hash 是否为后台管理独立页（兼容 #/admin/ 尾斜杠） */
export function isAdminHash(hash: string = window.location.hash): boolean {
  return hash === ADMIN_HASH || hash === `${ADMIN_HASH}/`;
}

/** 跳转后台管理独立页 */
export function goAdmin(): void {
  window.location.hash = ADMIN_HASH;
}

/** 返回主应用（有历史则后退，否则直接清空 hash） */
export function goHome(): void {
  if (window.history.length > 1) {
    window.history.back();
  } else {
    window.location.hash = '';
  }
}
