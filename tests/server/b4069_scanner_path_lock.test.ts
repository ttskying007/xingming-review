/**
 * B4069 — 日志分类器必须覆盖**别的产品**的 API（扫描器伪装成真实用户）
 *
 * 实测（2026-11-08）：12 条被判"真实用户"的 401 全是 Spring Boot 漏洞探测：
 * `/api/actuator/env`、`/api/config`、`/api/env`、`/api/v1/config`、`/api/v2/config`、`/api/` ——
 * UA 却是浏览器、IP 各异 ⇒ 原正则的 `actuator` 只匹配**路径开头**，漏掉了 `/api/actuator/…`。
 *
 * 修正后：扫描器 1 → **13**、真实 28 → **16**（IP 7 → 4）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');

/** 从脚本里抽出 SCANNER_PATH 正则并实例化（判据单一真源） */
function loadScannerPath(): RegExp {
  const m = SRC.match(/const SCANNER_PATH = (\/.*\/i);/);
  expect(m).toBeTruthy();
  // eslint-disable-next-line no-eval
  return new RegExp(m![1].slice(1, m![1].lastIndexOf('/')), 'i');
}

describe('B4069 扫描器路径分类', () => {
  it('锁1（行为）：Spring Boot 探测路径一律判扫描器', () => {
    const re = loadScannerPath();
    for (const p of ['/api/actuator/env', '/api/actuator/health', '/api/config', '/api/env', '/api/v1/config', '/api/v2/config', '/api/']) {
      expect(re.test(p), p).toBe(true);
    }
  });

  it('锁2（反证·不误伤）：本仓真实端点不判扫描器', () => {
    const re = loadScannerPath();
    for (const p of ['/api/analyze', '/api/calculate', '/api/fengshui/yin', '/api/health', '/api/auth/login', '/api/content/announcement', '/api/history']) {
      expect(re.test(p), p).toBe(false);
    }
  });

  it('锁3：留痕（含 1→13 / 28→16 这两个实测数字与根因）', () => {
    expect(SRC).toContain('B4069');
    expect(SRC).toContain('扫描器 1 → **13**、真实 28 → **16**');
    expect(SRC).toContain('只匹配**路径开头**');
  });

  it('锁4：新增的三类路径都在正则里', () => {
    // 直接对正则行为断言（字面量里的反斜杠在 heredoc 下容易被吃，改用 re.test）
    const re = loadScannerPath();
    expect(re.test('/api/actuator/env')).toBe(true);
    expect(re.test('/api/v1/config')).toBe(true);
    expect(re.test('/api/v2/config')).toBe(true);
    expect(re.test('/api/')).toBe(true);
  });
});
