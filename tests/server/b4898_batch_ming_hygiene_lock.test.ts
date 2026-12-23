import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

/**
 * B4898 —— `批命/` 子项目的**仓库卫生**（AGENTS §六「独立工程」）
 *
 * 现场（2026-11-23 复查）：
 * - `.gitignore` 有 **`/批命/`**（整目录忽略），但 `git ls-files 批命` **43 个文件已跟踪**
 *   ⇒ **已跟踪的不受忽略影响**（B4883 的 `tests/batch_ming` 全绿也印证）；
 * - **`批命/dist` 0 个被跟踪** ⇒ 构建产物不污染 git（1.65MB 只在磁盘）；
 * - `cd 批命 && npm run build` **11.79s 成功**（`index-BOFDFSe-.js 1,650.96 kB`）。
 *
 * 判据（**双向**，防"忽略规则把源码也吞了"）：
 * - **源码必须在控**：`App.tsx` / `components/*.tsx` / `package.json` 都要在 `git ls-files` 里；
 * - **产物必须不在控**：`批命/dist` 0 个；
 * - **忽略规则必须存在**（否则产物会混进提交）。
 */

const BATCH = '批命';

function tracked(): string[] {
  const out = execFileSync('git', ['ls-files', '-z', '--', BATCH], { encoding: 'utf8', timeout: 120_000 });
  return out.split('\u0000').filter(Boolean).map((p) => p.replace(/^"|"$/g, ''));
}

describe('B4898 批命子项目卫生', () => {
  it('① **源码必须在控**（43 个已跟踪文件里含关键入口）', () => {
    const t = tracked();
    expect(t.length).toBeGreaterThanOrEqual(40);
    for (const must of ['App.tsx', 'package.json', 'README.md', 'components/AnalysisPanel.tsx', 'components/LifeChart.tsx']) {
      expect(t.some((p) => p.endsWith(must)), `${must} 未被跟踪`).toBe(true);
    }
  });

  it('② **产物必须不在控**（`批命/dist` 0 个）', () => {
    expect(tracked().filter((p) => p.includes('/dist/'))).toEqual([]);
  });

  it('③ `.gitignore` 必须有 `/批命/`（否则 dist 会混进提交）', () => {
    const gi = fs.readFileSync('.gitignore', 'utf8');
    expect(gi).toMatch(/^\/批命\/$/m);
  });

  it('④ `批命/package.json` 有 build 脚本（可复跑）', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(BATCH, 'package.json'), 'utf8'));
    expect(pkg.scripts?.build).toBeTruthy();
    expect(String(pkg.scripts.build)).toMatch(/vite build|tsc/);
  });

  it('⑤ **反证**：`tests/batch_ming`（主仓测试）与 `批命/`（子项目）是两回事', () => {
    // 子项目源码在 批命/，主仓测试在 tests/batch_ming/（B4883 已确认后者全绿）
    expect(fs.existsSync(path.join(BATCH, 'App.tsx'))).toBe(true);
    expect(fs.existsSync('tests/batch_ming')).toBe(true);
    // 反证：子项目里没有 tests/batch_ming（不是同一路径）
    expect(fs.existsSync(path.join(BATCH, 'tests', 'batch_ming'))).toBe(false);
  });
});
