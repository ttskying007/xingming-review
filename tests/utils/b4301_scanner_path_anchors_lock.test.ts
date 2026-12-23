/**
 * B4301 —— 「未登记路径」清单里混进**别家产品**的探测路径
 *
 * 实测（`log_window_summary 20261111 20261111`）：401 的未登记路径有
 * `/api/action`、`/api/revalidate`、`/api/login`、`/api/user` —— 它们是 Next.js/Auth.js/自研后台的探测，
 * **本仓根本没有这些路由**（本仓登录是 `/api/auth/login`）。不补清单，噪声会一直挂在"未登记"里。
 *
 * 规矩沿用 B4239：**锚定 `$`，不用前缀**（`api/login$` 不能命中 `/api/auth/login`）。
 * 本锁两半：① 四条锚定模式在场；② 它们**不得**误伤本应用真实路径（负例表）。
 */
import { describe, it, expect } from 'vitest';
import { SCANNER_PATH } from '../../scripts/log_window_summary.mjs';

describe('B4301 扫描器路径清单（锚定）', () => {
  it('① 四条新路径必须被识别为扫描器', () => {
    for (const p of ['/api/action', '/api/revalidate', '/api/login', '/api/user']) {
      expect(SCANNER_PATH.test(p), `${p} 应是扫描器`).toBe(true);
    }
  });

  it('② 负例：本应用的真实路由与常见合法路径**不得**被误判', () => {
    const legit = [
      '/api/auth/login',      // 本仓登录端点（不是 /api/login）
      '/api/auth/session',
      '/api/calculate',
      '/api/analyze',
      '/api/fengshui/yin',
      '/api/fengshui/yang',
      '/api/health',
      '/api/history',
      '/api/cases/abc',
      '/api/telemetry/client-error',
      '/api/license/redeem',
      '/',
    ];
    const bad = legit.filter((p) => SCANNER_PATH.test(p));
    expect(bad, `误判为扫描器：${bad.join(', ')}`).toEqual([]);
  });

  it('③ 反证：去掉 `$` 锚定（改成前缀）会误伤 /api/auth/login 之类', () => {
    const prefixPattern = /^\/api\/(login|user)/i;   // 故意写错：前缀匹配
    expect(prefixPattern.test('/api/user/profile')).toBe(true); // 前缀会误伤
    expect(SCANNER_PATH.test('/api/user/profile')).toBe(false); // 锚定不会
  });

  it('④ 清单必须导出（否则锁只能扫字符串、测不到行为）', () => {
    expect(SCANNER_PATH).toBeInstanceOf(RegExp);
  });
});
