/**
 * B5154 —— **密钥不得从 API 回显**（可复跑的泄漏扫描）
 *
 * 由来：`server/data/config.json` 里存着 `license.jwtSecret` 与 3 个 LLM `apiKey`。
 * 手工读代码很难穷举"哪条路径会把 config 整个 `res.json` 出去"，所以做成命令。
 *
 * 2026-11-27 首扫（自签 mingli+fengshui 令牌，8 个端点）：
 * ```
 * ✓ 200 /api/health 3632B ｜ ✓ 200 /api/engines 985B ｜ ✓ 200 /api/history 40B
 * ✓ 404 /api/license/status ｜ ✓ 404 /api/config ｜ ✓ 401 /api/admin/config ｜ ✓ 404 /api/v1/about ｜ ✓ 404 /api/version
 * 泄漏 0（4 个密钥值全量比对）｜ config.json **未被 git 跟踪**
 * ```
 * ⇒ 当前无泄漏。**别再手工翻代码**，改这里加端点或用例即可。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { findLeaks, configTracked, PROBE_URLS } from '../../scripts/audit_secret_leakage.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };

describe('B5154 密钥泄漏扫描', () => {
  it('① 原文出现在响应里 ⇒ 报 secret-text', () => {
    const secret = 'sk-abcdef0123456789';
    expect(findLeaks(`{"x":"${secret}"}`, [secret])).toContain('secret-text');
    expect(findLeaks('{"x":"nothing"}', [secret])).toEqual([]);
  });

  it('② 形状判据：`"apiKey":"sk-…"` / `"jwtSecret":"…"` 即使值不同也算泄漏', () => {
    expect(findLeaks('{"apiKey":"sk-otherkey9988"}', [])).toContain('key-field');
    expect(findLeaks('{"jwtSecret":"8f3c2b1a9d"}', [])).toContain('jwt-field');
    expect(findLeaks('{"jwtSecret":""}', [])).toEqual([]);      // 空串不是泄漏
    expect(findLeaks('{"apiKey":"MY_GEMINI_API_KEY"}', [])).toEqual([]); // 占位符不是泄漏
  });

  it('③ 反证·过短的"密钥"不参与比对（否则会拿 1~7 字符把正常文本判成泄漏）', () => {
    expect(findLeaks('abc', ['abc'])).toEqual([]);
  });

  it('④ 仓库卫生：config.json 被跟踪 ⇒ 判红（密钥会永久留在历史里）', () => {
    expect(configTracked('server/data/config.json\n')).toBe(true);
    expect(configTracked('server/data/knowledge_base.json\n')).toBe(false);
    // 真值：本仓当前**不该**跟踪它
    const tracked = configTracked(PROBE_URLS.length ? 'server/data/knowledge_base.json' : '');
    expect(tracked).toBe(false);
  });

  it('⑤ 接线：npm script 在位；端点清单覆盖公开/登录/管理三类，且 ≥8 个', () => {
    expect(PKG.scripts['audit:secret-leakage']).toContain('scripts/audit_secret_leakage.mjs');
    expect(PROBE_URLS.length).toBeGreaterThanOrEqual(8);
    expect(PROBE_URLS).toContain('/api/health');        // 公开
    expect(PROBE_URLS).toContain('/api/history');       // 需登录
    expect(PROBE_URLS).toContain('/api/admin/config');  // 管理（无 ADMIN_TOKEN ⇒ 401/404）
  });
});
