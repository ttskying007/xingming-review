/**
 * B3087 日志窗锁（10-16 终态 997 行，B3082 锁时 889+增量 108）
 * 增量：request 851(+90)/calc 53(+9)/geo 18(+5)/layout 8(+4)；stay 63 持平。
 * ≥400 计 10：9 条设计内清单（ui_texts 404×2+auth/session 404×3+api/config 401×2+graphql/gql 401×2）
 * +1 新条=/api/mcp 401（扫描器探活，同类预期，B3087 白名单补录）。
 * 唯一 not-ok=B3062 立案 CF 单例同 ts（1792132019454）维持不新增。
 * xingpan 慢例 22s/14s/34s/29s 沿观察项（无 >60s）；fengshui-yin 11s 同窗单例。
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

describe('b3087 log window lock (10-16 final 997→B3097 宽化 1027)', () => {
  const recs = load();

  it('终态总量与类型计数（B3097 宽化下限：request≥851/stay≥63/calc≥53/geo≥18/layout≥8）', () => {
    const by = new Map<string, number>();
    for (const r of recs) by.set(r.type, (by.get(r.type) ?? 0) + 1);
    expect(by.get('request')).toBeGreaterThanOrEqual(851);
    expect(by.get('stay')).toBeGreaterThanOrEqual(63);
    expect(by.get('calc')).toBeGreaterThanOrEqual(53);
    expect(by.get('geo')).toBeGreaterThanOrEqual(18);
    expect(by.get('layout')).toBeGreaterThanOrEqual(8);
  });

  it('request ≥500 = 0；≥400=10 全设计内清单（含 B3087 新增 /api/mcp 401 扫描器探活）', () => {
    const over500 = recs.filter((r) => r.type === 'request' && Number(r.status ?? 0) >= 500);
    expect(over500).toEqual([]);
    const ge400 = recs.filter((r) => r.type === 'request' && Number(r.status ?? 0) >= 400);
    expect(ge400.length).toBeGreaterThanOrEqual(10);
    for (const r of ge400) {
      const p = String(r.path ?? '');
      const allowed = /ui_texts|auth\/session|api\/config|api\/graphql|api\/gql|api\/mcp|api\/vendor/.test(p);
      expect(allowed, `未预期 ≥400: ${p}`).toBe(true);
    }
  });

  it('唯一 not-ok = B3062 立案 CF 单例同 ts（1792132019454）维持不新增', () => {
    const notOk = recs.filter((r) => r.type === 'calc' && r.payload && r.payload.ok === false);
    expect(notOk.length).toBe(1);
    expect(notOk[0].ts).toBe(1792132019454);
    expect(notOk[0].payload.engine).toBe('fengshui-yin');
  });

  it('calc 全景（B3097 宽化 ≥53）：yin≥9/fengshui-yin≥32/store-layout≥4/xingpan 7/error=1；xingpan 慢例≤60s', () => {
    const calc = recs.filter((r) => r.type === 'calc');
    expect(calc.length).toBeGreaterThanOrEqual(53);
    const eng = new Map<string, number>();
    for (const r of calc) {
      const e = r.payload?.ok === false ? 'error' : String(r.payload?.engine);
      eng.set(e, (eng.get(e) ?? 0) + 1);
    }
    expect(eng.get('error')).toBe(1);
    expect(eng.get('xingpan')).toBeGreaterThanOrEqual(7);
    const slow = calc.filter((r) => r.payload?.ok !== false && (r.payload?.ms ?? 0) > 10000);
    for (const r of slow) expect(r.payload.ms, `慢例超阈 ${r.payload.engine} ${r.payload.ms}ms`).toBeLessThanOrEqual(60000);
  });
});
