/**
 * B5181 —— **`preflight`（含 build）跑完不会重启进程，紧接着的巡检会报 `stale_build`**
 *
 * 现场（B5180）：完整 `npm run preflight` 18/18 通过后，立刻 `patrol:health` 得到
 * `✗ [stale_build] buildId=69c44d95c 与 boot=b0e4b32e6 不一致（进程跑旧代码）`。
 * 这不是缺陷，是**工作流的必然结果**：preflight 只建不重启 —— 但没人把它连着说。
 *
 * 处置：构建步骤之后立刻打印「dist 已重建，但进程仍跑旧代码 → 接着跑 `npm run restart:prod`」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PRE = fs.readFileSync('scripts/preflight.mjs', 'utf8');

describe('B5181 构建后必须提示重启', () => {
  it('① 提示在"构建"之后、"新鲜度闸门"之前（位置对了才有用）', () => {
    const iBuild = PRE.indexOf("run('vite build + server bundle'");
    const iHint = PRE.indexOf('dist 已重建');
    const iFresh = PRE.indexOf("run('构建新鲜度闸门'");
    expect(iBuild).toBeGreaterThan(-1);
    expect(iHint).toBeGreaterThan(iBuild);
    expect(iFresh).toBeGreaterThan(iHint);
  });

  it('② 提示内容要点名"进程仍跑旧代码"、给出命令、并说出后果（stale_build）', () => {
    expect(PRE).toContain('进程仍跑旧代码');
    expect(PRE).toContain('npm run restart:prod');
    expect(PRE).toContain('stale_build');
    expect(PRE).toContain('verify:prod');
  });

  it('③ 反证·提示只在"非 skipBuild"路径上出现（--skip-build 时不该刷这条）', () => {
    const iHint = PRE.indexOf('dist 已重建');
    // 提示必须紧跟在 if (!skipBuild) run('vite build… 之后
    const before = PRE.slice(0, iHint);
    expect(before.lastIndexOf('if (!skipBuild)')).toBeGreaterThan(-1);
    expect(iHint - before.lastIndexOf('if (!skipBuild)')).toBeLessThan(900);   // 中间隔着一段解释性注释
  });
});
