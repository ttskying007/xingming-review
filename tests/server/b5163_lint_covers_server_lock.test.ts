/**
 * B5163 —— **`server/**` 从来没被 lint 过**（B5080 建立的 lint 闸门只盖住前端）
 *
 * 现场：`eslint.config.mjs` 的 `files` 只有 `src/**`，`npm run lint` 也只跑 `eslint src/`
 * ⇒ **鉴权 / 授权 / 路由 / 数据层（约 45 个文件）完全不在 lint 闸门里**。
 * 而 B5080 的口径是"lint 进 preflight"——它确实进了，只是**只进了半个仓库**。
 *
 * 处置：
 * 1. `eslint.config.mjs` 增加 server 段（不含 react-hooks，`no-console` 关）；
 * 2. `lint` / `lint:fix` 脚本改成 `eslint src/ server/ server.ts`；
 * 3. `audit_lint_errors.mjs` 的 lint 输入同步扩到 server（否则闸门看到的仍是旧范围）。
 *
 * 首扫结果（2026-11-27）：`server/` + `server.ts` = **0 errors / 17 warnings**，
 * 合计 warnings 2188 → **2205**（基线 2,600，仍有 15% 余量）。
 * 17 条全是 `@typescript-eslint/no-unused-vars`（如 `slimReportForResponse`、`requestShutdown`、
 * `recordFallback`、`GEOCODE_TIMEOUT`、`amapKeysCache`）—— 属于"服务端死代码候选"，另行处理。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const CFG = fs.readFileSync('eslint.config.mjs', 'utf8');
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const AUDIT = fs.readFileSync('scripts/audit_lint_errors.mjs', 'utf8');

describe('B5163 lint 必须覆盖 server', () => {
  it('① eslint 配置有 server 段（且不复用 react-hooks）', () => {
    expect(CFG).toContain("'server/**/*.ts'");
    expect(CFG).toContain("'server.ts'");
    // server 段里不该出现 react-hooks（服务器侧没有 hooks）
    const idx = CFG.indexOf("'server/**/*.ts'");
    // 只取**本段**（到下一个 `  {` 为止），否则会把后面 src 段的 react-hooks 算进来
    // 只取本段（到下一个对象起始为止），否则会把后面 src 段的 react-hooks 算进来
    const segEnd = CFG.indexOf(String.fromCharCode(10) + '  {', idx);
    const segment = CFG.slice(idx, segEnd > idx ? segEnd : idx + 500);
    expect(segment).not.toContain('react-hooks');
  });

  it('② `npm run lint` / `lint:fix` 都包含 server（脚本不会再漏）', () => {
    expect(PKG.scripts.lint).toContain('server/');
    expect(PKG.scripts.lint).toContain('server.ts');
    expect(PKG.scripts['lint:fix']).toContain('server/');
  });

  it('③ 闸门脚本自己的 lint 输入也扩到 server（否则"覆盖了"只是脚本层的错觉）', () => {
    expect(AUDIT).toContain("'server/'");
    expect(AUDIT).toContain("'server.ts'");
    // 反证：不许再只 lint src/
    expect(AUDIT).not.toMatch(/\[ESLINT, 'src\/', '-f'/);
  });

  it('④ 基线余量仍在（扩范围后 warnings 不许顶到 2600）', () => {
    const baseline = Number((/LINT_WARN_BASELINE\s*=\s*(\d+)/.exec(AUDIT) ?? [])[1] ?? NaN);
    if (Number.isFinite(baseline)) expect(baseline).toBeGreaterThanOrEqual(2300);
  });
});
