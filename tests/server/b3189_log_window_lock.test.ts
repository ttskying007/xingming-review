/**
 * B3189 — 日志窗锁（B3132 后按龄到期）：user_activity-20261017 终态 + client_errors 零新增
 * 口径：10-17 全窗终态精确计数（23:52 封盘）；404=4 条全白名单（auth/session×1 + ui_texts×2 + auth.json 扫描器×1，B3186 宽化口径）；
 * calc 44 全 ok；无 >60s 慢例；client_errors 10-17/10-18 无文件=零新增；16 日 3 条沿用 B3132 设计内结论。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '../../server/data');
const ACT = 'user_activity-20261017.jsonl';
const WHITELIST = ['/api/auth/session', '/api/content/ui_texts', '/api/auth.json'];

describe('b3189 log window lock (10-17 终态)', () => {
  it('锁1: 10-17 全窗终态计数 398（request 331/calc 44/layout 5/geo 13/stay 5）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    expect(logExists(ACT)).toBe(true);
    const lines = readLog(ACT).trim().split('\n');
    expect(lines.length).toBe(398);
    const by: Record<string, number> = {};
    for (const l of lines) { const t = JSON.parse(l).type as string; by[t] = (by[t] || 0) + 1; }
    expect(by.request).toBe(331);
    expect(by.calc).toBe(44);
    expect(by.layout).toBe(5);
    expect(by.geo).toBe(13);
    expect(by.stay).toBe(5);
  });

  it('锁2: 404=4 条全白名单（session+ui_texts×2+auth.json 扫描器）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(ACT).trim().split('\n');
    const nf = lines.map((l) => JSON.parse(l)).filter((o) => o.type === 'request' && o.status === 404);
    expect(nf.length).toBe(4);
    for (const o of nf) expect(WHITELIST.some((w) => String(o.path).includes(w)), o.path).toBe(true);
  });

  it('锁3: calc 44 全 ok + 无 >60s 慢例', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(ACT).trim().split('\n');
    const cal = lines.map((l) => JSON.parse(l)).filter((o) => o.type === 'calc');
    expect(cal.length).toBe(44);
    for (const c of cal) expect(c.payload?.ok, JSON.stringify(c).slice(0, 100)).toBe(true);
    const slow = lines.map((l) => JSON.parse(l)).filter((o) => o.type === 'request' && (o.durationMs || 0) > 60000);
    expect(slow.length).toBe(0);
  });

  it('锁4: client_errors 10-17/10-18 零新增（无文件）；16 日 3 条沿用 B3132 设计内', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const ce = readdirSync(DIR).filter((f) => f.startsWith('client_errors-2026-10-17') || f.startsWith('client_errors-2026-10-18'));
    expect(ce.length).toBe(0);
    const CE16 = 'client_errors-2026-10-16.jsonl';
    const lines = readLog(CE16).trim().split('\n');
    expect(lines.length).toBe(3);
  });
});
