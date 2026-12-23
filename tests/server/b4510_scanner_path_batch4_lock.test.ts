/**
 * B4510 —— 11-17 日志窗新增两条"别家产品"探测路径
 *
 * 现场（`log_window_summary 20261117`）：「⚠ 清单外路径」报
 * `401 /api/usage/stats`、`401 /api/v1/monitor/messages` —— 都不是本应用路由
 * （本应用没有 `/api/usage/*`，监控也不在 `/api/v1/monitor/*`），属探测。
 *
 * 判据同 B4239/B4301/B4362：**锚定结尾 `$`**（前缀写法会把真路由一起藏掉），并配负例。
 */
import { describe, it, expect } from 'vitest';
import { SCANNER_PATH } from '../../scripts/log_window_summary.mjs';

describe('B4510 扫描器清单第四批（锚定 + 负例）', () => {
  it('两条新路径判扫描器', () => {
    expect(SCANNER_PATH.test('/api/usage/stats')).toBe(true);
    expect(SCANNER_PATH.test('/api/v1/monitor/messages')).toBe(true);
  });

  it('负例：本应用路由与"前缀相同但不同路由"不许误判', () => {
    for (const p of ['/api/usage', '/api/usage/daily', '/api/fengshui/yin', '/api/calculate', '/api/health', '/api/auth/login', '/api/v1/monitor']) {
      expect(SCANNER_PATH.test(p), p).toBe(false);
    }
  });
});
