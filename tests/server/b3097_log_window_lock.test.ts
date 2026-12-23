/**
 * B3097 日志窗锁（10-16 终态 1027 行，B3087 锁时 997+增量 30）
 * 增量：request 878(+27)/calc 56(+3)；stay/geo/layout 持平；map 4（B3087 未单列类型，补记口径）。
 * ≥400 计 11：10 条设计内清单（ui_texts 404×2+auth/session 404×3+api/config 401×2+graphql/gql 401×2+api/mcp 401）
 * +1 新条=/api/vendor/phpunit/.../eval-stdin.php 401（PHPUnit CVE 漏洞扫描器探活，同类预期，B3097 白名单补录 /api/vendor）。
 * 唯一 not-ok=B3062 立案 CF 单例同 ts（1792132019454）维持不新增。
 * xingpan 慢例 34s/29s/22s/14s 沿观察项（无 >60s）；fengshui-yin 11s 同窗单例。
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

describe('b3097 log window lock (10-16 final 1027)', () => {
  const recs = load();

  it('终态总量与类型计数（1027/request878/stay63/calc56/geo18/map4/layout8）', () => {
    expect(recs.length).toBe(1027);
    const by = new Map<string, number>();
    for (const r of recs) by.set(r.type, (by.get(r.type) ?? 0) + 1);
    expect(by.get('request')).toBe(878);
    expect(by.get('stay')).toBe(63);
    expect(by.get('calc')).toBe(56);
    expect(by.get('geo')).toBe(18);
    expect(by.get('map')).toBe(4);
    expect(by.get('layout')).toBe(8);
  });

  it('request ≥500 = 0；≥400=11 全设计内清单（含 B3097 新增 /api/vendor phpunit 扫描器探活 401）', () => {
    const over500 = recs.filter((r) => r.type === 'request' && Number(r.status ?? 0) >= 500);
    expect(over500).toEqual([]);
    const ge400 = recs.filter((r) => r.type === 'request' && Number(r.status ?? 0) >= 400);
    expect(ge400.length).toBe(11);
    for (const r of ge400) {
      const p = String(r.path ?? '');
      const allowed = /ui_texts|auth\/session|api\/config|api\/graphql|api\/gql|api\/mcp|api\/vendor/.test(p);
      expect(allowed, `未预期 ≥400: ${p}`).toBe(true);
    }
    expect(ge400.filter((r) => String(r.path).includes('/api/vendor')).length).toBe(1);
  });

  it('唯一 not-ok = B3062 立案 CF 单例同 ts（1792132019454）维持不新增', () => {
    const notOk = recs.filter((r) => r.type === 'calc' && r.payload && r.payload.ok === false);
    expect(notOk.length).toBe(1);
    expect(notOk[0].ts).toBe(1792132019454);
    expect(notOk[0].payload.engine).toBe('fengshui-yin');
  });

  it('慢计算观察项：无 >60s（xingpan 34s/29s/22s/14s 沿观察）', () => {
    const slow = recs.filter((r) => r.type === 'calc' && Number(r.payload?.durationMs ?? 0) > 60000);
    expect(slow).toEqual([]);
  });
});
