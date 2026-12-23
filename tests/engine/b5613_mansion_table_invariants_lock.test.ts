/**
 * B5613 —— **七政 28 宿宿度表外部锚**（顺序 / 总跨 / 连续 / 宿主 / 零宽登记）
 *
 * 宿度表错了**单盘仍自洽**：所有星曜的入宿判定整体偏移，不报错。
 * 本锁：①纯函数反证（改宿名/改跨/改宿主/未登记零宽 都必须抓）；
 * ②真实 5 体系 0 违例（含 360/359.50/365.25 三种总跨）；
 * ③零宽宿必须「已登记 + 确实不命中」（`mansionAtArc` 永不返回觜）；
 * ④`--json` 出口；⑤npm 入口 + preflight 第 51 条。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  checkMansionTables, CLASSIC_MANSION_28, CLASSIC_MANSION_TOTALS, ZERO_SPAN_ALLOWED,
} from '../../scripts/lib/mansion_table_contract.mjs';
import { MANSION_CONFIG, matchMansion } from '../../src/engine/mansion_config.ts';

const CLI = 'node_modules/tsx/dist/cli.mjs';
const ENV = { ...process.env, MANSION_TABLE_EVIDENCE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'b5613-')), 't.json') };

describe('B5613 七政 28 宿宿度', () => {
  it('① 反证：改宿名 / 改跨 / 改宿主 / 未登记零宽 全抓', () => {
    const base = MANSION_CONFIG.CLASSICAL_LIMIT;
    const bad = {
      ...MANSION_CONFIG,
      CLASSICAL_LIMIT: [
        { ...base[0], spanArc: 5 },
        ...base.slice(1).map((m, i) => (i === 2 ? { ...m, name: '氐X' } : i === 7 ? { ...m, ruler: '罗睺' } : m)),
      ].map((m, i) => (i === 12 ? { ...m, spanArc: 0 } : m)),
    };
    const rules = new Set(checkMansionTables(bad).violations.map((v: { rule: string }) => v.rule));
    for (const r of ['mansion_order', 'mansion_total', 'mansion_ruler', 'mansion_span_positive']) {
      expect(rules.has(r), `未抓到 ${r}`).toBe(true);
    }
  });

  it('② 真实 5 体系：顺序/总跨/连续/宿主 全绿', () => {
    const r = checkMansionTables(MANSION_CONFIG);
    expect(r.violations).toEqual([]);
    expect(Object.keys(MANSION_CONFIG).sort()).toEqual(Object.keys(CLASSIC_MANSION_TOTALS).sort());
    for (const [sys, total] of Object.entries(CLASSIC_MANSION_TOTALS)) {
      const list = MANSION_CONFIG[sys as keyof typeof MANSION_CONFIG];
      expect(list.map((m) => m.name)).toEqual([...CLASSIC_MANSION_28]);
      expect(list.reduce((a, m) => a + m.spanArc, 0)).toBeCloseTo(total, 6);
    }
    // 已登记零宽 = 2 处，且与实现一致
    expect(r.stats.zeroSpan).toEqual(['MODERN_ECLIPTIC/觜', 'CHINESE_EQUATORIAL/觜']);
    expect(ZERO_SPAN_ALLOWED.MODERN_ECLIPTIC).toContain('觜');
  });

  it('③ 零宽宿的后果可判：mansionAtArc 永不返回觜（该体系），且不抛错', () => {
    for (const sys of ['MODERN_ECLIPTIC', 'CHINESE_EQUATORIAL'] as const) {
      const list = MANSION_CONFIG[sys];
      const hits = new Set<string>();
      for (let a = 0; a < 360; a += 0.01) {
        const m = matchMansion(a, list);
        if (m) hits.add(m.name);
      }
      expect(hits.has('觜')).toBe(false);
      // 其余 27 宿都在 0.01° 采样下命中（不是只"没有觜"）
      expect(hits.size).toBeGreaterThanOrEqual(26);
    }
  });

  it('④ --json 出口可解析且 0 违例', () => {
    const stdout = execFileSync(process.execPath, [CLI, 'scripts/audit_mansion_table_invariants.mjs', '--json'], { encoding: 'utf8', env: ENV });
    const j = JSON.parse(stdout.slice(stdout.indexOf('{'))) as { ok: boolean; systems: number; zeroSpan: string[]; violationCount: number };
    expect(j.ok).toBe(true);
    expect(j.violationCount).toBe(0);
    expect(j.systems).toBe(5);
    expect(j.zeroSpan.length).toBe(2);
  }, 60_000);

  it('⑤ npm 入口 + preflight 第 51 条', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:mansion-tables']).toBe(`${CLI} scripts/audit_mansion_table_invariants.mjs`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain('scripts/audit_mansion_table_invariants.mjs');
  });
});
