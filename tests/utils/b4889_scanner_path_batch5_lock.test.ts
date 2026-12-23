import { describe, expect, it } from 'vitest';
import { SCANNER_PATH } from '../../scripts/log_window_summary.mjs';

/**
 * B4889 —— 扫描器清单**第 5 批**：`/api/v1/settings` 等"别家产品 API"
 *
 * 日志窗（7 天）的「清单外路径」提示抓到 5 条：
 * ```
 * 401 /api/v1/settings ｜ 401 /api/v2/settings ｜ 401 /api/account ｜ 401 /api/v1/keys ｜ 401 /api/4/config
 * ```
 * 全是**别家产品**的配置/账号接口（Gitea / XXL-Job / 自研后台）—— 本应用**没有任何** `/api/{settings,keys,account}` 路由
 * （`grep` 已确认），且 `/api/4/config` 的 `4` 不是 `v1` 形态 ⇒ 现有 `api/(v\d\/)?(config|env)` 匹配不到。
 *
 * 本批补：`api/(v\d/)?(settings|keys)(/|$)` + `api/account(/|$)` + `api/\d+/(config|settings)(/|$)`。
 * **补后清单外 0**，扫描器 +5 / 真实 −5（B4099「清单外自动暴露」在工作）。
 *
 * 这是清单**第 5 批**（B4239 / B4301 / B4621 / B4678 / 本批）—— 每批都发现新变体，
 * 印证「清单式判据必须配『清单外有什么』的可见性」。
 */

describe('B4889 扫描器清单第 5 批', () => {
  it('① 5 条新变体都归扫描器', () => {
    for (const p of ['/api/v1/settings', '/api/v2/settings', '/api/account', '/api/v1/keys', '/api/4/config']) {
      expect(SCANNER_PATH.test(p), `${p} 未归扫描器`).toBe(true);
    }
  });

  it('② **负例**：本应用真实路由一律不许误判', () => {
    const real = [
      '/api/health', '/api/calculate', '/api/analyze', '/api/history', '/api/history/archived',
      '/api/fengshui/yin', '/api/fengshui/yang', '/api/dem/copernicus', '/api/dem/elevation',
      '/api/geo/overpass-proxy', '/api/geo/reverse', '/api/license/redeem', '/api/auth/login',
      '/api/auth/session', '/api/cases/abc', '/api/telemetry/client-error', '/api/imagery/analyze',
      '/api/tiles/osm/14/1234/5678.png', '/api/ops/3d-selfcheck', '/api/chat', '/api/roundtable',
    ];
    for (const p of real) expect(SCANNER_PATH.test(p), `真实路由 ${p} 被误判为扫描器`).toBe(false);
  });

  it('③ **反证**：锚定 `$`/`(/|$)` 而不是前缀 —— 相近的真实路由不误伤', () => {
    // `/api/settingsX` 不是 settings 的结尾 ⇒ 不匹配
    expect(SCANNER_PATH.test('/api/settingsX')).toBe(false);
    expect(SCANNER_PATH.test('/api/account/profile')).toBe(true);   // 子路径算（别家 API）
    // 本应用若有 `/api/accounting` 之类也不该被 `account` 前缀吃掉
    expect(SCANNER_PATH.test('/api/accounting')).toBe(false);
  });

  it('④ 历史已覆盖的变体仍生效（防新正则写坏旧项）', () => {
    for (const p of ['/api/session/reset_password', '/api/v1/auto_login', '/api/_content', '/api/gql', '/api/usage/stats']) {
      expect(SCANNER_PATH.test(p), `${p} 旧项失效`).toBe(true);
    }
  });
});
