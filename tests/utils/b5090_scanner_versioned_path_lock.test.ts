/**
 * B5090 —— **版本化 API 探测**（`/api/v1/check-version`、`/api/v2/about`）吃掉「真实用户」结论
 *
 * 现场（2026-11-25 真实用户窗 1831 请求）：
 * ```
 * ⚠ 清单外路径（401/404、未被 SCANNER_PATH 命中、也不在本应用路由表）：
 *      401 /api/v2/about×3 ｜ 401 /api/v1/check-version×2
 * ```
 * 两条都是**版本探测**：UA 伪装 `Mozilla/5.0 (Macintosh; Intel Mac OS X 12_2)`、无 referer、
 * 同一对路径在 `curl/8.18.0` 下也出现（那两条已按 UA 归探针）⇒ **UA 判据对它们无效，只能靠结构**。
 *
 * 结构特征：**本应用没有任何 `/api/v<N>/` 路由**（`grep "'/api/v[0-9]"` 在 `server/`+`src/` 为空）。
 * 清单式清单已补过 4 批（B4239/B4301/B4510/B4621），每批仍漏一两个 ⇒ **结构判据一次就够**（B4362 同口径）。
 *
 * 附带（B5090b）：打印文案写的是「未被 SCANNER_PATH 命中」，而旧代码把 **scanner 行也算进**
 * `unregisteredTop` ⇒ **已经命中判据的**探针照样被点名"该补扫描器清单"。现拆成两条：
 * 真实用户侧（真·清单外）+ 扫描器侧（已识别但不在具名清单，只报数）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SCANNER_VERSIONED } from '../../scripts/log_window_summary.mjs';

const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

describe('B5090 版本化 API 探测按结构识别', () => {
  it('锁1：`/api/v<N>/…` 命中；正常业务路径与「v 出现在段中」不命中', () => {
    for (const p of ['/api/v1/check-version', '/api/v2/about', '/api/v10/status', '/api/v1/auto_login']) {
      expect(SCANNER_VERSIONED.test(p), p).toBe(true);
    }
    // 反证：我们自己的路由一条都不能被吞
    for (const p of ['/api/calculate', '/api/analyze', '/api/fengshui/yin', '/api/auth/login',
      '/api/history/abc', '/api/health', '/api/tiles/osm/12/3/4.png', '/api/analysis/v1']) {
      expect(SCANNER_VERSIONED.test(p), p).toBe(false);
    }
  });

  it('锁2（前提钉住）：本应用确实**没有** `/api/v<N>/` 路由 —— 一旦有了，本判据必须先重新裁定', () => {
    const files = ['server.ts', ...fs.readdirSync('server/routes').map((f) => path.posix.join('server/routes', f))]
      .filter((f) => f.endsWith('.ts'));
    const hit: string[] = [];
    for (const f of files) {
      const src = stripComments(fs.readFileSync(f, 'utf8'));
      if (/['"`]\/api\/v\d+\//.test(src)) hit.push(f);
    }
    expect(hit, `出现了版本化路由：${hit.join(', ')}——请重新裁定 SCANNER_VERSIONED`).toEqual([]);
  });

  it('锁3：`isScanner` 真的接上了 `SCANNER_VERSIONED`（不是只有常量没人用）', () => {
    const src = stripComments(fs.readFileSync('scripts/log_window_summary.mjs', 'utf8'));
    const at = src.indexOf('const isScanner = (r) =>');
    expect(at).toBeGreaterThan(0);
    const body = src.slice(at, at + 800);
    expect(body).toContain('SCANNER_VERSIONED.test(path)');
  });

  it('锁4：真实日志里这两条已不进「真实用户清单外」（行为级）', () => {
    const out = execFileSync(process.execPath, ['scripts/log_window_summary.mjs', '20261125', '20261125', '--json'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 180_000,
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    const day = (j.days ?? [])[0];
    expect(day, '当天没有日志数据（证据过期？）').toBeTruthy();
    const real = (day.unregisteredTop ?? []).map((x: [string, number]) => x[0]).join(' ');
    expect(real).not.toContain('/api/v1/check-version');
    expect(real).not.toContain('/api/v2/about');
    // 但"该扩清单"的信息不能丢 —— 必须出现在扫描器那一栏
    const sc = (day.scannerUnregisteredTop ?? []).map((x: [string, number]) => x[0]).join(' ');
    expect(sc).toMatch(/\/api\/v[12]\//);
  });

  it('锁5（反证）：`unregisteredTop` 只统计真实用户 —— 不许再退回 `[...real, ...scanner]`', () => {
    const src = stripComments(fs.readFileSync('scripts/log_window_summary.mjs', 'utf8'));
    expect(src).not.toContain('collect4xx([...real, ...scanner])');
    expect(src).toContain('const unregistered = collect4xx(real);');
    // scanner 侧单独一份，且被打印（否则就是"加了字段没人读"）
    expect(src).toContain('const scannerUnregistered = collect4xx(scanner);');
    expect(src).toContain('d.scannerUnregisteredTop');
  });
});
