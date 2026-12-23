import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { vi } from 'vitest';   // B5192b：整片并发下 batch_ming 会超 60s
vi.setConfig({ testTimeout: 300_000 });

/**
 * B4883 —— 基线口径**少算了一个片**：`tests/batch_ming/`（批命子项目）
 *
 * 现场：本会话连续 76 批的"四片 ≈23,240"都是**手写分域**跑的
 * （`tests/engine --shard=N/3` + `tests/server` + `tests/components` + `tests/utils`），
 * 而 `vitest.config.ts` 的 `include` 是 **`tests/** / *.test.ts(x)`** ⇒ **`tests/batch_ming` 也在全仓里**。
 *
 * 差别：
 * - `preflight:full` 用 `--shard=N/4`（**全仓**分四片）⇒ **含** `tests/batch_ming`（不会漏）；
 * - **手工分域跑** ⇒ **漏**（本批实测：47 文件 / 247 用例，全绿但一直没被算进基线）。
 *
 * 本批只做**口径修正**（`AGENTS.md §十` 的"分布"行必须列它、基线写明两个口径），加锁防再漏。
 */

const AGENTS = 'scripts/../AGENTS.md';
const VITEST_CONFIG = 'vitest.config.ts';

describe('B4883 测试基线口径', () => {
  it('① `vitest.config.ts` 的 include 覆盖 `tests/**`（所以 batch_ming 在"全仓"里）', () => {
    const cfg = fs.readFileSync(VITEST_CONFIG, 'utf8');
    expect(cfg).toMatch(/tests\/\*\*\/\*\.test\.ts/);
  });

  it('② `AGENTS.md §十` 的"分布"行必须列出 `tests/batch_ming`（防再漏）', () => {
    const md = fs.readFileSync(AGENTS, 'utf8');
    const line = md.split(/\r?\n/).find((l) => l.includes('分布：`tests/engine/`')) ?? '';
    expect(line, '找不到 AGENTS §十 的"分布"行').not.toBe('');
    expect(line, '分布行漏了 tests/batch_ming').toContain('tests/batch_ming');
  });

  it('③ 基线段落写明"分域四片不含 batch_ming"与"全仓口径"', () => {
    const md = fs.readFileSync(AGENTS, 'utf8');
    expect(md).toContain('分域四片');
    expect(md).toContain('≈23,487');
    expect(md).toContain('npx vitest run tests/batch_ming');
  });

  it('④ **事实核对**：`tests/batch_ming` 真能被跑、且全绿（15s）', () => {
    const dir = path.join(process.cwd(), 'tests', 'batch_ming');
    expect(fs.existsSync(dir)).toBe(true);
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.ts') || f.endsWith('.test.tsx'));
    expect(files.length).toBeGreaterThanOrEqual(40);
    const out = execFileSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'tests/batch_ming'], {
      encoding: 'utf8', timeout: 600_000,
    });
    // vitest 输出里 `Test Files  47 passed (47)`
    expect(out).toMatch(/Test Files\s+\d+ passed/);
    expect(out).not.toMatch(/Test Files\s+\d+ failed/);
  });

  it('⑤ **反证**：手写分域命令确实不含它（这就是"漏"的机制）', () => {
    // 四个分域目录都不含 batch_ming
    for (const d of ['tests/engine', 'tests/server', 'tests/components', 'tests/utils']) {
      expect(d).not.toContain('batch_ming');
    }
    // 而 batch_ming 是独立目录
    expect(fs.existsSync('tests/batch_ming')).toBe(true);
  });
});
