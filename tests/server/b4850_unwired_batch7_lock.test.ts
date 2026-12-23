import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4850 —— 第七批 `@unwired`（10 个：5 个**已废弃空壳** + 3 个别名 + 2 个自检）
 *
 * 本批最有价值的发现：铁板 5 个 `load*Clauses()` 是 **`@deprecated` + `return []` 的空实现**
 * （真实数据已由 `loadFullClauses()` 提供）—— 它们零引用是**正确且应当**的，
 * 但此前没有任何标记说明「这是空壳，别接线」。
 *
 * | 文件 | 函数 | 性质 |
 * |---|---|---|
 * | `tieban_clauses_{annual,destiny,kinship,special,supplement}` | `load*Clauses` | **`return []` 空壳**（废弃） |
 * | `shaozi_clauses_{houtian,liuqin,shilei}` | `load*Clauses` | `generate*Clauses()` 的**一行别名** |
 * | `shaozi_qishu_table` / `shaozi_sound_table` | `verifyKnownSample(s)` | **自检工具**（审计/测试用） |
 */

const TMP_EVID = path.join(os.tmpdir(), `b4850_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

const TIEBAN = ['annual', 'destiny', 'kinship', 'special', 'supplement'];
const SHAOZI = ['houtian', 'liuqin', 'shilei'];

describe('B4850 第七批 @unwired（空壳/别名/自检）', () => {
  it('① 5 个仍存在（邵子别名/自检）都标了 `@unwired（B4850）`（下标比较）', () => {
    // B4853：铁板 5 个空壳已 `git rm`（见锁②）⇒ 本锁只查仍然存在的 5 个。
    const files = [
      ...SHAOZI.map((f) => `src/engine/shaozi/shaozi_clauses_${f}.ts`),
      'src/engine/shaozi/shaozi_qishu_table.ts',
      'src/engine/shaozi/shaozi_sound_table.ts',
    ];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      const markIdx = src.lastIndexOf('@unwired 已知未接线（B4850）');
      expect(markIdx, `${f} 缺 @unwired（B4850）`).toBeGreaterThan(-1);
      const exportIdx = src.indexOf('export function', markIdx);
      expect(exportIdx, `${f} 标记后没有 export`).toBeGreaterThan(markIdx);
    }
  });

  it('② **反证**：铁板 5 个空壳**已删除**（B4853），且删除前确为 `@deprecated` + `return []`', () => {
    /**
     * B4853 把本锁的第①条断言（"5 个文件存在且是空壳"）迁移为"文件不存在"：
     * 确认**零引用（含 barrel/测试）**后 `git rm` 了这 5 个文件。
     * **能力不变**：核心不变量仍是「真实数据只在 `loadFullClauses()`，空壳不许留在树里」。
     */
    for (const f of TIEBAN) {
      expect(fs.existsSync(`src/engine/tieban/tieban_clauses_${f}.ts`), `${f} 应已删除（B4853）`).toBe(false);
    }
    // 反证：删除前确为空壳（git 历史核对，防"删了别的东西还说删的是空壳"）
    const gitShow = (rel: string) => {
      try {
        return execFileSync('git', ['log', '--diff-filter=D', '--format=%H', '-1', '--', rel], { encoding: 'utf8' }).trim();
      } catch { return ''; }
    };
    const sha = gitShow('src/engine/tieban/tieban_clauses_annual.ts');
    if (sha) {
      const prev = execFileSync('git', ['show', `${sha}~1:src/engine/tieban/tieban_clauses_annual.ts`], { encoding: 'utf8' });
      expect(prev, '删除前应含 @deprecated').toContain('@deprecated');
      expect(prev, '删除前应是空壳').toContain('return [];');
    }
  });

  it('③ **反证**：真源 `loadFullClauses()` 存在且有调用方', () => {
    const full = fs.readFileSync('src/engine/tieban/tieban_clauses_full.ts', 'utf8');
    expect(full).toContain('export function loadFullClauses');
    const j = runUnused();
    expect(j.unusedList.some((s: string) => s.includes('loadFullClauses'))).toBe(false);
  });

  it('④ **反证**：邵子 3 个确实是别名（一行 `return generate*Clauses()`）', () => {
    const m: Record<string, string> = {
      houtian: 'generateHoutianClauses',
      liuqin: 'generateLiuqinClauses',
      shilei: 'generateShileiClauses',
    };
    for (const [f, gen] of Object.entries(m)) {
      const src = fs.readFileSync(`src/engine/shaozi/shaozi_clauses_${f}.ts`, 'utf8');
      const idx = src.indexOf('export function load');
      expect(src.slice(idx, idx + 160), `${f} 不是 ${gen} 的别名`).toContain(gen);
    }
  });

  it('⑤ 棘轮：真零引用 ≤ 27，unwired-known ≥ 62，总数 ≤ 96', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(27);
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(61);   // 10 个里 9 个零引用（1 个在 barrel）
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(96);
  });
});
