/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 发布前体检 — 管理端令牌存取（安全收敛）
 *  - admin_token 原存 localStorage（XSS 可读，管理端高敏）→ 改 sessionStorage（会话级）
 *  - 兼容迁移：读取时 sessionStorage 优先；读到遗留的 localStorage 旧值则
 *    迁移至 sessionStorage 并删除旧 key（一次迁移后不再落 localStorage）
 *  - 生产建议（文档项）：管理端与应用主域名分离部署，进一步隔离风险
 */

const ADMIN_TOKEN_KEY = 'admin_token';

/** 读取管理端令牌：sessionStorage 优先，旧 localStorage 值迁移后删除 */
export function getAdminToken(): string {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const session = sessionStorage.getItem(ADMIN_TOKEN_KEY);
      if (session) return session;
    }
    // 兼容迁移：旧版本存于 localStorage
    if (typeof localStorage !== 'undefined') {
      const legacy = localStorage.getItem(ADMIN_TOKEN_KEY);
      if (legacy) {
        try {
          if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(ADMIN_TOKEN_KEY, legacy);
        } catch { /* 会话存储不可用则仅读一次 */ }
        try {
          localStorage.removeItem(ADMIN_TOKEN_KEY); // 迁移后清除旧存储，收敛泄露面
        } catch { /* 忽略 */ }
        return legacy;
      }
    }
    return '';
  } catch {
    return '';
  }
}

/** 写入管理端令牌（仅会话级存储） */
export function setAdminToken(token: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else if (typeof localStorage !== 'undefined') {
      // sessionStorage 不可用（罕见）时降级 localStorage，并注明风险
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
    }
  } catch { /* 隐私模式：静默 */ }
}

/** 清除管理端令牌（会话与遗留存储一并清理） */
export function clearAdminToken(): void {
  try { sessionStorage?.removeItem(ADMIN_TOKEN_KEY); } catch { /* 忽略 */ }
  try { localStorage?.removeItem(ADMIN_TOKEN_KEY); } catch { /* 忽略 */ }
}

/** 是否持有管理端令牌 */
export function hasAdminToken(): boolean {
  return getAdminToken() !== '';
}
