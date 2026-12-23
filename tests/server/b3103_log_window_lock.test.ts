/**
 * B3103 日志窗锁（10-17 窗 126 行，B3097 锁后新窗）
 * 全绿零缺陷窗：request 106（≥400=0/≥500=0）/calc 15 全 ok（最长 11426ms）/layout 1/geo 4/stay 0。
 * calc not-ok=0（B3062 立案 CF 单例 ts 1792132019454 未复发——复发规则=同窗≥2 才升级）。
 * B3097 传承：同文件快照被增量打破→下限口径+ge400 白名单（先例 b3082→b3087→b3097）。
 */
import { readFileSync } from 'node:fs';
import { logExists, readLog } from '../fixtures/log_archive_reader';
import { describe, it, expect } from 'vitest';

/**
 * B4481：2026-10-17 的日志证据**既无明文也无归档**（保留策略把 10-16 之前的压成 .gz，10-18 起为明文，
 * 唯独 10-17 缺失 —— 属历史丢失，无法复原）。存在则照旧断言；缺失时**显式跳过并登记**在
 * `tests/fixtures/log_evidence_expired.ts`（新增窗缺失会让 `b4481` 红，防止以后再默默少证据）。
 */
const LOG_NAME = 'user_activity-20261017.jsonl';
const AVAILABLE = logExists(LOG_NAME);
const load = () =>
  (AVAILABLE ? readLog(LOG_NAME) : '')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, any>);

describe('b3103 log window lock (10-17 clean 126)', () => {
  const recs = load();
  const skip = () => { console.warn('[B4481] 2026-10-17 日志证据已不存在（历史丢失），跳过该窗断言'); };

  it('总量下限 126 且类型计数下限（request≥106/calc≥15/layout≥1/geo≥4）', () => {
    if (!AVAILABLE) { skip(); return; }
    expect(recs.length).toBeGreaterThanOrEqual(126);
    const by = new Map<string, number>();
    for (const r of recs) by.set(r.type, (by.get(r.type) ?? 0) + 1);
    expect(by.get('request')).toBeGreaterThanOrEqual(106);
    expect(by.get('calc')).toBeGreaterThanOrEqual(15);
    expect(by.get('layout')).toBeGreaterThanOrEqual(1);
    expect(by.get('geo')).toBeGreaterThanOrEqual(4);
  });

  it('≥500=0 且 ≥400 均属设计内/扫描器清单（B3252 宽化：B3197 域指纹，先例 b3082）', () => {
    if (!AVAILABLE) { skip(); return; }
    const req = recs.filter((r) => r.type === 'request');
    expect(req.filter((r) => Number(r.status ?? 0) >= 500)).toEqual([]);
    for (const r of req.filter((r) => Number(r.status ?? 0) >= 400)) {
      const p = String(r.path ?? '');
      expect(/ui_texts|auth\/session|api\/config|api\/graphql|api\/gql|api\/mcp|vendor\/phpunit|auth\.json|user\/me|api\/profile|api\/status/.test(p), `未预期 ≥400: ${p}`).toBe(true);
    }
  });

  it('calc 全 ok 且 not-ok=0（B3062 CF 单例未复发）', () => {
    if (!AVAILABLE) { skip(); return; }
    const calc = recs.filter((r) => r.type === 'calc');
    expect(calc.length).toBeGreaterThanOrEqual(15);
    const notOk = calc.filter((r) => r.payload && r.payload.ok === false);
    expect(notOk).toEqual([]);
  });
});
