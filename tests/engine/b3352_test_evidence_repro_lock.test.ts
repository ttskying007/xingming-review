import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3352 — 测试证据可复现性锁（_tmp_* → docs/evidence/）
 *
 * 背景：`.gitignore` 忽略 `_tmp_*`（防崩守则 #6），但**多个实机复检锁把 `_tmp_*` 证据当运行时依赖**
 * （`readFileSync` / `existsSync(...).toBe(true)`），而 `_tmp_*` 不入库 → **新克隆/CI 上必然失败**，
 * 本机也因清理而随时失效（B2932 已记过同型教训）。
 *
 * 本批处置：把被测试引用的 23 个证据文件复制进 `docs/evidence/`（入库），
 * 并把 24 个测试文件的引用改为 `docs/evidence/<name>`。
 *
 * 本锁目的：防止再引入「测试读未跟踪 _tmp_ 文件」的回归。
 */

const EVIDENCE_DIR = join(__dirname, '../../docs/evidence');
const TEST_DIRS = ['tests/engine', 'tests/components', 'tests/utils', 'tests/server'];

function allTestFiles() {
  const out = [];
  for (const d of TEST_DIRS) {
    const p = join(__dirname, '../..', d);
    if (!existsSync(p)) continue;
    for (const f of readdirSync(p)) if (f.endsWith('.ts')) out.push(join(p, f));
  }
  return out;
}

describe('B3352 测试证据可复现性', () => {
  it('锁1：docs/evidence 存在且证据文件非空', () => {
    expect(existsSync(EVIDENCE_DIR)).toBe(true);
    const files = readdirSync(EVIDENCE_DIR).filter((f) => f.startsWith('_tmp_'));
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const f of files) {
      const p = join(EVIDENCE_DIR, f);
      const st = statSync(p);
      if (st.isDirectory()) {
        /**
         * B4134 — **`_tmp_b3442_dl` 是目录**（PDF 探针存放下载产物），Windows 上目录的 `size` 恒 0
         * ⇒ 旧写法把它判成"空证据"假红。
         * 对目录改为要求"至少有一个非空文件"。
         */
        const inner = readdirSync(p);
        const nonEmpty = inner.filter((x) => {
          try { return statSync(join(p, x)).size > 0; } catch { return false; }
        });
        expect(nonEmpty.length, `${f}/ 内应有非空文件`).toBeGreaterThan(0);
      } else {
        expect(st.size, f).toBeGreaterThan(0);
      }
    }
  });

  it('锁2：裸读 _tmp_ 的测试必须已迁移到 docs/evidence 或存在缺失守卫', () => {
    const evidenceNames = new Set(readdirSync(EVIDENCE_DIR).filter((f) => f.startsWith('_tmp_')));
    const violations = [];
    for (const f of allTestFiles()) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(/(?<![\/\w-])_tmp_[A-Za-z0-9_.-]+/g)) {
        const name = m[0];
        if (s.includes(`docs/evidence/${name}`)) continue;
        const usesRead = s.includes(`readFileSync(${name}`) || s.includes(`existsSync(${name}`) || s.includes(`statSync(${name}`);
        const usesReadQuoted = new RegExp(`(readFileSync|existsSync|statSync)\\(\\s*['\`"]${name}`).test(s);
        const guarded = new RegExp(`!existsSync\\(\\s*['\`"]${name}`).test(s);
        if ((usesRead || usesReadQuoted) && !guarded && !evidenceNames.has(name)) {
          violations.push(`${f} -> ${name}`);
        }
      }
    }
    expect(violations, violations.slice(0, 5).join(' | ')).toHaveLength(0);
  });

  it('锁3：docs/evidence 未被 .gitignore 忽略（证据可入库）', () => {
    const gi = readFileSync(join(__dirname, '../../.gitignore'), 'utf8');
    const lines = gi.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    expect(lines.some((l) => l === 'docs/evidence' || l === 'docs/evidence/' || l.startsWith('docs/evidence*'))).toBe(false);
    // 且必须有豁免规则，否则 _tmp_* 规则会把 evidence 也忽略掉
    expect(lines).toContain('!docs/evidence/_tmp_*');
  });
});
