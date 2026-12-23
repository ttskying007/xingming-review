import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { TEST_DIRS, EXEMPT, auditTestDirs } from '../../scripts/lib/test_dirs.mjs';

/**
 * B4972 —— **"全量回归"的目录清单必须是可枚举的真源**（B4971 的教训）
 *
 * 现场：B4958–B4961 连续宣称"四片全量"（engine 三片 + server + comp+utils），
 * **漏了 `tests/batch_ming`** —— 而它在 `vitest.config.ts` 的 `include`（`tests/**`）里。
 * **这是第 2 次**（B4883 记过），根因是**命名**："四片"让人以为"跑四片 = 跑全仓"。
 *
 * 处置：`scripts/lib/test_dirs.mjs` 的 `TEST_DIRS` / `EXEMPT` 是**单一真源**，
 * `audit_test_dir_coverage.mjs --gate` 检查 `tests/` 下每个目录都已登记；
 * 已接 **preflight 代码卫生第 24 条**。
 */

describe('B4972 测试目录清单', () => {
  it('① `TEST_DIRS` 含 `batch_ming`（B4971 漏的那个）', () => {
    expect(TEST_DIRS).toContain('batch_ming');
    expect(TEST_DIRS.length).toBe(5);
  });

  it('② `EXEMPT` 的每条理由 ≥10 字（"白名单要给理由"）', () => {
    for (const [d, reason] of Object.entries(EXEMPT)) {
      expect(String(reason).trim().length, `${d} 的理由太短`).toBeGreaterThanOrEqual(10);
    }
  });

  it('③ 真仓库：`auditTestDirs` 无未登记 / 无坏理由 / 无空目录', () => {
    const dirs = fs.readdirSync('tests', { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    const counts: Record<string, number> = {};
    for (const d of dirs) {
      let n = 0;
      const stack = [`tests/${d}`];
      while (stack.length) {
        const p = stack.pop()!;
        for (const e of fs.readdirSync(p, { withFileTypes: true })) {
          const q = `${p}/${e.name}`;
          if (e.isDirectory()) stack.push(q);
          else if (/\.test\.tsx?$/.test(e.name)) n += 1;
        }
      }
      counts[d] = n;
    }
    const r = auditTestDirs(dirs, counts);
    expect(r.untracked).toEqual([]);
    expect(r.badExempt).toEqual([]);
    expect(r.emptyTracked).toEqual([]);
    expect(r.totalFiles).toBeGreaterThan(3000);
  });

  it('④ **反证**：新增未登记目录必须报', () => {
    const r = auditTestDirs(['engine', 'server', 'components', 'utils', 'batch_ming', 'fixtures', '新的目录'], {
      engine: 1, server: 1, components: 1, utils: 1, batch_ming: 1, fixtures: 0,
    });
    expect(r.untracked).toEqual(['新的目录']);
  });

  it('⑤ **反证**：登记的目录里没有测试文件也要报', () => {
    const r = auditTestDirs(['engine'], { engine: 0 });
    expect(r.emptyTracked).toContain('engine');
  });

  it('⑥ 已接 preflight 代码卫生（第 24 条）+ npm 入口', () => {
    const hyg = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(hyg).toContain('audit_test_dir_coverage.mjs');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:test-dirs']).toContain('audit_test_dir_coverage.mjs');
  });

  it('⑦ **真跑**：`--gate` exit 0 且打印"全量 = N 个测试文件"', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_test_dir_coverage.mjs', '--gate'], {
      encoding: 'utf8', timeout: 120_000,
    });
    expect(out).toMatch(/全量 = \d{4} 个测试文件/);
    expect(out).toContain('目录清单完整');
  });
});
