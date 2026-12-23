/**
 * B5138 —— **`-d` 恒为真：一个 100% 出现的警告等于没有警告**
 *
 * 现场（日志/产物两头对上的）：
 * - `server/data/user_activity-20261126.jsonl` 的构建分布：
 *   `8970e3af4-d-mwx74ien×88 ｜ 878ff04aa-d-mwwjedwt×9 ｜ 6024d0c88-d-mwx43xl7×3`
 *   —— **三个都带 `-d`**；
 * - 仓库里 `public/sw.js`：`CACHE_NAME = 'xmsy-dde5d55ad-d-mwy7zc6g'` —— **也带 `-d`**，
 *   而那个 hash（`dde5d55ad`）正是 B5136 那次**干净提交**的 HEAD。
 *
 * 根因：`inject_sw_version.ts` 的 dirty 判据是 `git status --porcelain` **非空**，
 * 而本仓库 `_test_logs/`、`docs/evidence/`、`dist/` 天天有改动 ⇒ 永远 dirty ⇒ 永远 `-d`。
 * 同时 `build_all.mjs` 的**阻断**判据用的是另一套正则（只看 src/ server/ package.json）——
 * 两处对"脏"的定义不一致。
 *
 * 处置：抽 `scripts/lib/build_inputs.mjs`（`BUILD_INPUT_RE` / `codeDirtyLines` / `isBuildInputDirty`），
 * 两处共用。语义统一为：**只有"会进产物"的输入变脏才叫 dirty**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { isBuildInputDirty, codeDirtyLines, BUILD_INPUT_RE } from '../../scripts/lib/build_inputs.mjs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B5138 「脏」= 构建输入脏', () => {
  it('① 判据：只改证据/日志不算脏；改 src/server/package.json/注入脚本才算', () => {
    expect(isBuildInputDirty('')).toBe(false);
    expect(isBuildInputDirty(' M docs/evidence/_tmp_x.json\n M _test_logs/summary.json\n M dist/index.html')).toBe(false);
    expect(isBuildInputDirty(' M src/engine/a.ts')).toBe(true);
    expect(isBuildInputDirty(' M server/routes/b.ts')).toBe(true);
    expect(isBuildInputDirty(' M server.ts')).toBe(true);
    expect(isBuildInputDirty(' M vite.config.ts')).toBe(true);
    expect(isBuildInputDirty(' M package.json')).toBe(true);
    expect(isBuildInputDirty(' M scripts/inject_sw_version.ts')).toBe(true);
    expect(isBuildInputDirty(' M scripts/css_color_mix_fix.mjs')).toBe(true);
  });

  it('② 反证：非构建输入的脚本（audit_*.mjs）不算脏（否则又变成"什么都算"）', () => {
    expect(isBuildInputDirty(' M scripts/audit_lint_errors.mjs')).toBe(false);
    expect(isBuildInputDirty(' M tests/server/x.test.ts')).toBe(false);
  });

  it('③ 反证：新增文件（`??`）与修正（`A`/`M`/`D`/`R`）都按同一规则判', () => {
    expect(codeDirtyLines('?? src/new_file.ts')).toHaveLength(0); // 未跟踪=不在 porcelain --untracked-files=no 里，这里只是防御
    expect(codeDirtyLines('A  src/new_file.ts')).toHaveLength(1);
    expect(codeDirtyLines(' M src/a.ts\n M docs/x.md')).toHaveLength(1);
    expect(BUILD_INPUT_RE.test(' M src/a.ts')).toBe(true);
  });

  it('④ 单一真源：`build_all` 与 `inject_sw_version` 都用它（不许再各写一套）', () => {
    const build = read('scripts/build_all.mjs');
    expect(build).toContain("from './lib/build_inputs.mjs'");
    expect(build).toContain('codeDirtyLines(');
    // 反证：build_all 里不许再内联那条老正则
    expect(build).not.toMatch(/const codeDirty = dirty\.filter/);

    const sw = read('scripts/inject_sw_version.ts');
    expect(sw).toContain('isBuildInputDirty');
    expect(sw).toContain('--untracked-files=no');
    // 反证：不许再用"porcelain 非空"当脏
    expect(sw).not.toMatch(/\.trim\(\)\.length > 0/);
  });

  it('⑤ 口径：`-d` 仍然保留（构建输入真脏时它必须出现），但不再是日常噪声', () => {
    const sw = read('scripts/inject_sw_version.ts');
    expect(sw).toContain('-d-');
  });
});
