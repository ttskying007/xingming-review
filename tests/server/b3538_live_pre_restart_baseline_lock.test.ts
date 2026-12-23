import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3538 — 「重启前」线上基线证据（三个 413 端点，2026-10-23 凌晨实测）
 *
 * 用途：把「重启前 vs 重启后」的差异固化成可比对的基线，避免重启后无法证明修复真的生效。
 *
 * 实测（`https://xm365.top`，payload 11MB，探针账号）：
 *   /api/interpret                    → 413 请求体过大（旧后端：全局 10MB）
 *   /api/diagnose                     → 413
 *   /api/analyze/cross-validation     → 413
 *
 * 期望（重启后）：三者均为 **非 413**（B3520 已把这三条路由纳入 40MB 清单）。
 * 该锁只断言**基线证据存在且形态正确**；「重启后是否改善」由 `LIVE_PROBE=1` 的人工复查确认。
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3538_live_pre_restart.json');

describe('B3538 重启前基线', () => {
  it('锁1：三条「收 report」端点在旧后端上均为 413（基线在案）', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.probes).toHaveLength(3);
    for (const p of j.probes) {
      expect(p.status, `${p.ep} 基线应为 413`).toBe(413);
      expect(p.body).toContain('请求体过大');
    }
  });

  it('锁2：当前代码里这三条路由确实已纳入 40MB 清单（修复方向正确）', () => {
    const src = readFileSync(resolve(root, 'server.ts'), 'utf8');
    const listIdx = src.indexOf('const REPORT_BODY_ROUTES = [');
    expect(listIdx).toBeGreaterThan(-1);
    const list = src.slice(listIdx, listIdx + 400);
    for (const p of ['/api/interpret', '/api/diagnose', '/api/analyze/cross-validation']) {
      expect(list, `${p} 不在清单内`).toContain(`"${p}"`);
    }
  });
});
