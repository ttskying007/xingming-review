/**
 * B4239 — 扫描器路径第三批：**裸 `/api/auth`**（NextAuth 探测）
 *
 * ## 现场（11-10 日志窗，`未登记路径` 自动暴露抓到）
 * ```
 * 13:04:01  404 POST /api/auth
 * 13:04:01  404 POST /api/auth/callback      ← 已在清单（B4099）
 * 13:04:02  400 POST /api/auth/session       ← 我们自己的路由（别误判）
 * ```
 * 三条 Chrome UA、无 referer、1 秒内连发 ⇒ 扫描器在探 NextAuth。
 * 而 `/api/auth` **我们根本没有这条路由**（真实路由是 `/api/auth/login|session|…`），
 * 之前没进清单 ⇒ 被算进"真实用户 404"，把真实错误数抬高（B3688/B4099 同族）。
 *
 * ## 处置
 * `SCANNER_PATH` 增 `api\/auth$`（**锚定结尾**，不影响 `/api/auth/*`）。
 * 实测：扫描器 22→**23**、真实 312→**311**、`未登记路径` 警告消失。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/log_window_summary.mjs', 'utf8');

function loadScannerPath(): RegExp {
  const m = SRC.match(/const SCANNER_PATH = (\/.*\/i);/);
  expect(m).toBeTruthy();
  return new RegExp(m![1].slice(1, m![1].lastIndexOf('/')), 'i');
}

describe('B4239 扫描器路径：裸 /api/auth', () => {
  it('锁1（行为）：`/api/auth` 与 `/api/auth/callback` 判扫描器', () => {
    const re = loadScannerPath();
    expect(re.test('/api/auth')).toBe(true);
    expect(re.test('/api/auth/callback')).toBe(true);
  });

  it('锁2（反证）：**我们自己的** auth 路由不许被判成扫描器', () => {
    const re = loadScannerPath();
    for (const p of ['/api/auth/login', '/api/auth/session', '/api/auth/logout', '/api/auth/register']) {
      expect(re.test(p), p).toBe(false);
    }
  });

  it('锁3（反证）：业务路由不受影响（别为了扫 auth 把整段 /api 判死）', () => {
    const re = loadScannerPath();
    for (const p of ['/api/fengshui/yin', '/api/calculate', '/api/health', '/api/chat']) {
      expect(re.test(p), p).toBe(false);
    }
  });

  it('锁4：判据是**锚定结尾**的 `/api/auth$`，不是前缀通配', () => {
    // 用字符拼接避开转义地狱：源码里必须出现 `api\/auth$`（反斜杠转义的斜杠 + 结尾锚）
    const BS = String.fromCharCode(92);
    expect(SRC.includes(`api${BS}/auth$`)).toBe(true);
    // 行为反证：**未知子路径** `/api/auth/xyz` 不进清单 ⇒ 留给"未登记路径"暴露机制（B4099）
    // （若写成前缀通配 `api/auth/`，这条会变 true，把真探测藏起来）
    const re = loadScannerPath();
    expect(re.test('/api/auth/xyz')).toBe(false);
  });
});
