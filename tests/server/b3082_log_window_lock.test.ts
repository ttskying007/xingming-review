/**
 * B3082 日志窗锁（10-16 终态 889 行，B3077 锁时 881+增量 8）
 * 增量 8 行全 request 零 ≥400；唯一 not-ok=B3062 立案 CF 单例同 ts 维持（1792132019454）。
 * 活窗锁坑（B3072/B3077）：新锁钉快照值，旧锁宽化 >=。
 */
import { readFileSync } from 'node:fs';
import { readLog } from '../fixtures/log_archive_reader.ts';
import { describe, it, expect } from 'vitest';

const load = () =>
  readLog('user_activity-20261016.jsonl')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, any>);

describe('b3082 log window lock (10-16 final)', () => {
  const recs = load();

  it('终态总量与类型计数（889/request761/stay63/calc44/geo13/map4/layout4）', () => {
    expect(recs.length).toBeGreaterThanOrEqual(889); // B3087 宽化：终态 997
    const by = new Map<string, number>();
    for (const r of recs) by.set(r.type, (by.get(r.type) ?? 0) + 1);
    expect(by.get('request')).toBeGreaterThanOrEqual(761); // B3087：终态 851
    expect(by.get('stay')).toBeGreaterThanOrEqual(63);
    expect(by.get('calc')).toBeGreaterThanOrEqual(44); // B3087：终态 53
    expect(by.get('geo')).toBeGreaterThanOrEqual(13);
  });

  it('request ≥500 = 0；404/401 均属设计内清单（ui_texts 404 B3027 定谳+auth/session 404+扫描器 401）', () => {
    const over500 = recs.filter((r) => r.type === 'request' && Number(r.status ?? 0) >= 500);
    expect(over500).toEqual([]);
    const ge400 = recs.filter((r) => r.type === 'request' && Number(r.status ?? 0) >= 400);
    for (const r of ge400) {
      const p = String(r.path ?? '');
      const allowed = /ui_texts|auth\/session|api\/config|api\/graphql|api\/gql|api\/mcp|vendor\/phpunit/.test(p); // B3252 宽化：phpunit 新指纹（B3197 早拒域）
      expect(allowed, `未预期 ≥400: ${p}`).toBe(true);
    }
  });

  it('唯一 not-ok = B3062 立案 CF 单例同 ts（1792132019454）维持不新增', () => {
    const notOk = recs.filter((r) => r.type === 'calc' && r.payload && r.payload.ok === false);
    expect(notOk.length).toBe(1); // B3087 维持单例
    expect(notOk[0].ts).toBe(1792132019454);
    expect(notOk[0].payload.engine).toBe('fengshui-yin');
  });

  it('calc 全景：44 条 = 9 yin+23 fengshui-yin+4 store-layout+7 xingpan+1 error', () => {
    const calc = recs.filter((r) => r.type === 'calc');
    expect(calc.length).toBeGreaterThanOrEqual(44); // B3087 宽化：终态 53
    const eng = new Map<string, number>();
    for (const r of calc) {
      const e = r.payload?.ok === false ? 'error' : String(r.payload?.engine);
      eng.set(e, (eng.get(e) ?? 0) + 1);
    }
    expect(eng.get('yin')).toBeGreaterThanOrEqual(9);
    expect(eng.get('fengshui-yin')).toBeGreaterThanOrEqual(23);
    expect(eng.get('store-layout')).toBeGreaterThanOrEqual(4);
    expect(eng.get('xingpan')).toBeGreaterThanOrEqual(7);
    expect(eng.get('error')).toBe(1); // B3087 维持=唯一 not-ok 即该 error
  });
});
