/**
 * B5162 —— **`批命/` 的 `vite build` 不在任何闸门里**（B5131 只补了 tsc）
 *
 * 现场：B5131 给 `批命/` 加了 `tsc --noEmit`（能抓类型错），但**构建**没人管：
 * `tsc` 抓不到 vite 配置写坏、入口/别名解析失败、资源缺失、插件报错 ——
 * 而 `批命/` 是**独立部署**的子应用，坏了不会在主应用的门禁里显形。
 *
 * 处置：`scripts/audit_batch_ming_build.mjs`（`vite build --outDir <系统临时目录>`，
 * **不碰 `批命/dist`**、不产跟踪产物），进 `preflight_code_hygiene`（**31 → 32 条**），实测 ~13.5s。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/audit_batch_ming_build.mjs', 'utf8');
const HYGIENE = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');

describe('B5162 批命构建进闸门', () => {
  it('① 接线：代码卫生里有它，且排在批命 tsc 之后', () => {
    const iTsc = HYGIENE.indexOf('scripts/audit_batch_ming_typecheck.mjs');
    const iBuild = HYGIENE.indexOf('scripts/audit_batch_ming_build.mjs');
    expect(iTsc).toBeGreaterThan(-1);
    expect(iBuild).toBeGreaterThan(iTsc);
    expect(HYGIENE).toContain('批命/ 构建');
  });

  it('② 关键约束：outDir 必须是**系统临时目录**（不许写 `批命/dist`）', () => {
    expect(SRC).toContain('mkdtempSync');
    expect(SRC).toContain("os.tmpdir()");
    expect(SRC).toContain('rmSync(outDir');
    // 反证：不得把 outDir 指到工程内
    expect(SRC).not.toContain("path.join(SUB, 'dist')");
  });

  it('③ 前置缺失 ⇒ exit 2（不是红），构建失败 ⇒ exit 1', () => {
    expect(SRC).toContain('process.exit(2)');
    expect(SRC).toContain('process.exit(ok ? 0 : 1)');
    expect(SRC).toContain('vite.config.ts');
  });

  it('④ 反证·批命工程与 vite 可执行文件都真实存在（否则闸门只是空跑）', () => {
    expect(fs.existsSync('批命/vite.config.ts')).toBe(true);
    expect(fs.existsSync('node_modules/vite/bin/vite.js')).toBe(true);
  });
});
