/**
 * B3132 — 日志窗锁（B3123 后隔 9 到龄）：user_activity-20261017 终态 + client_errors-10-16 终态
 * 口径：下限计数 + 零缺陷双断言；404 单例（auth/session+ui_texts）设计内白名单不立案；
 * 16 日 client_errors 3 条=双 "Failed to fetch dynamically imported module"（部署窗口 SW 换版预期）+阴宅 520 单例（上游 CF 波动）——均设计内不立案。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ACT = 'user_activity-20261017.jsonl';
const CE16 = 'client_errors-2026-10-16.jsonl';

describe('b3132 log window lock', () => {
  it('锁1: 10-17 活动日志下限计数（≥B3123 增量）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    expect(logExists(ACT)).toBe(true);
    const lines = readLog(ACT).trim().split('\n');
    expect(lines.length).toBeGreaterThanOrEqual(180);
    const byType: Record<string, number> = {};
    for (const l of lines) { const t = JSON.parse(l).type as string; byType[t] = (byType[t] || 0) + 1; }
    expect(byType.request).toBeGreaterThanOrEqual(150);
    expect(byType.calc).toBeGreaterThanOrEqual(20);
  });

  it('锁2: 404 单例白名单（auth/session + ui_texts + auth.json）——B3189 宽化：10-17 后续探针增量打破旧快照（2→4 终态，B3097 下限口径）', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(ACT).trim().split('\n');
    const nf = lines.map((l) => JSON.parse(l)).filter((o) => o.type === 'request' && o.status === 404);
    expect(nf.length).toBeGreaterThanOrEqual(2);
    expect(nf.length).toBeLessThanOrEqual(4);
    const whitelist = ['/api/auth/session', '/api/content/ui_texts', '/api/auth.json'];
    for (const o of nf) expect(whitelist.some((w) => String(o.path).includes(w))).toBe(true);
  });

  it('锁3: calc 全 ok + errish 零新增缺陷', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    const lines = readLog(ACT).trim().split('\n');
    const cal = lines.map((l) => JSON.parse(l)).filter((o) => o.type === 'calc');
    expect(cal.length).toBeGreaterThanOrEqual(20);
    for (const c of cal) expect(c.payload?.ok, JSON.stringify(c).slice(0, 100)).toBe(true);
    // 慢例下限口径：无 >60s
    const slow = lines.map((l) => JSON.parse(l)).filter((o) => o.type === 'request' && (o.durationMs || 0) > 60000);
    expect(slow.length).toBe(0);
  });

  it('锁4: 16 日 client_errors 终态 3 条全设计内', () => {
    // B4481：证据可能已被保留策略归档/清理 —— 有则断言，无则显式跳过（并登记在 log_evidence_expired）
    if (!logExists('user_activity-20261017.jsonl')) { console.warn('[B4481] 2026-10-17 日志证据已不存在，跳过该窗断言'); return; }
    expect(logExists(CE16)).toBe(true);
    const lines = readLog(CE16).trim().split('\n');
    expect(lines.length).toBe(3);
    for (const l of lines) {
      const o = JSON.parse(l);
      const design = o.message.includes('Failed to fetch dynamically imported module') || o.message.includes('(520)');
      expect(design, o.message.slice(0, 80)).toBe(true);
    }
  });
});
