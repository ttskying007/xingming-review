import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4853 —— **C 档执行：删掉 5 个「已废弃空壳」**（B4850 标 `@unwired` 后确认零引用）
 *
 * 现场：铁板 `load{Annual,Destiny,Kinship,Special,Supplement}Clauses()` 全部是
 * `@deprecated` + `return []` 的空实现（真实数据早已由 `loadFullClauses()` 的 6144 条提供）。
 * B4850 先标 `@unwired`（"别接线"），本批在确认**零引用（含 barrel/测试）**后**删除整个文件**。
 *
 * 删除前核对（全部为 0）：
 * - `grep -rn "<函数名>" src server tests` ⇒ 只有定义处
 * - `grep -rn "tieban_clauses_<x>" src server tests` ⇒ 0（无人 import 该文件）
 *
 * 删除后：`unwiredKnown` 79 → 74（`unused` 仍 9），总数 88 → 83。
 */

const DELETED = ['annual', 'destiny', 'kinship', 'special', 'supplement'];
const FUNCS = ['loadAnnualClauses', 'loadDestinyClauses', 'loadKinshipClauses', 'loadSpecialClauses', 'loadSupplementClauses'];

describe('B4853 删除 5 个已废弃空壳', () => {
  it('① 5 个文件确实不存在了', () => {
    for (const f of DELETED) {
      expect(fs.existsSync(`src/engine/tieban/tieban_clauses_${f}.ts`), `${f} 还在`).toBe(false);
    }
  });

  it('② 反证：真源 `loadFullClauses()` 仍在且**不是零引用**', () => {
    const full = fs.readFileSync('src/engine/tieban/tieban_clauses_full.ts', 'utf8');
    expect(full).toContain('export function loadFullClauses');
    const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, UNUSED_EXPORT_FILE: path.join(os.tmpdir(), `b4853_${process.pid}.json`) },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.unusedList.some((s: string) => s.includes('loadFullClauses'))).toBe(false);
  });

  it('③ 反证：全仓已无任何对这 5 个函数/文件的引用（否则删除会断链）', () => {
    const { execFileSync: ex } = require('node:child_process') as typeof import('node:child_process');
    const patterns = [...FUNCS, ...DELETED.map((f) => `tieban_clauses_${f}`)];
    let hits = '';
    try {
      hits = ex('grep', ['-rn', '-E', patterns.join('|'), 'src', 'server'], { encoding: 'utf8' });
    } catch { hits = ''; }
    // 允许：`loadFullClauses` 含子串（不同名），以及本锁自查的注释
    const lines = hits.split(String.fromCharCode(10)).filter(Boolean)
      .filter((l) => !l.includes('loadFullClauses'))
      .filter((l) => !l.includes('loadAuthenticClauses'));
    expect(lines, `残留引用：${lines.join(' | ')}`).toHaveLength(0);
  });

  it('④ 棘轮：真零引用 ≤ 9（删除不影响 unused），unwired-known ≥ 74', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, UNUSED_EXPORT_FILE: path.join(os.tmpdir(), `b4853b_${process.pid}.json`) },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.unused).toBeLessThanOrEqual(9);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(74);
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(83);
  });
});
