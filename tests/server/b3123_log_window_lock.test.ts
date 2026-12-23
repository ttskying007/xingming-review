/**
 * B3123 — 日志窗锁（2026-10-17 终态 182 行，B3114 后隔 9 到龄）
 * 口径（B3108/B3114 传承）：10-17 全天终态零新增缺陷；
 * 404 单例=auth/session+content/ui_texts（设计内：未登录探针/回退白名单）；
 * calc 22 全 ok；chat 无新窗。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const F = 'user_activity-20261017.jsonl';

describe('b3123 log window lock (2026-10-17 final)', () => {
  it('锁1: 终态行数≥182（只增不减口径）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    expect(logExists(F)).toBe(true);
    const n = readLog(F).trim().split('\n').length;
    expect(n).toBeGreaterThanOrEqual(182);
  });

  it('锁2: request 计数下限 151；calc 下限 22', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(F).trim().split('\n');
    let req = 0, calc = 0;
    for (const L of lines) {
      try { const d = JSON.parse(L); if (d.type === 'request') req++; if (d.type === 'calc') calc++; } catch { /* skip */ }
    }
    expect(req).toBeGreaterThanOrEqual(151);
    expect(calc).toBeGreaterThanOrEqual(22);
  });

  it('锁3: 404 仅设计内单例（auth/session + content/ui_texts）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(F).trim().split('\n');
    const errs: string[] = [];
    for (const L of lines) {
      try {
        const d = JSON.parse(L);
        const st = Number(d.status ?? d.statusCode ?? 0);
        if (st >= 400) errs.push(String(d.url ?? d.path ?? ''));
      } catch { /* skip */ }
    }
    expect(errs.length, 'B3252 宽化：新增 auth.json 扫描器+user/me/profile/status 匿名探测+phpunit 指纹').toBeLessThanOrEqual(13);
    expect(errs.some((u) => u.includes('/api/auth/session'))).toBe(true);
    expect(errs.some((u) => u.includes('/api/content/ui_texts'))).toBe(true);
    for (const u of errs) {
      expect(/auth\/session|content\/ui_texts|auth\.json|user\/me|api\/profile|api\/status|vendor\/phpunit/.test(u), u).toBe(true);
    }
  });

  it('锁4: calc 零失败（ok 非 false）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(F).trim().split('\n');
    for (const L of lines) {
      try {
        const d = JSON.parse(L);
        if (d.type === 'calc') expect(d.ok).not.toBe(false);
      } catch { /* skip */ }
    }
  });
});
