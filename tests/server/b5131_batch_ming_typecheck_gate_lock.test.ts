/**
 * B5131 —— **子项目 `批命/` 的类型检查不在任何自动闸门里**
 *
 * 现场（2026-11-26）：`grep 批命 scripts/preflight*.mjs` **为空** ——
 * 主仓 17 步 preflight + 代码卫生 29 条 + `verify:prod` 里**一次都没提到 `批命`**。
 * 而 `批命` 是**独立部署**的 vite 工程：`tests/batch_ming` 有 49 文件 / 262 用例，
 * 但那测的是**源码行为**，**不保证它还能编译**（类型错误只有 `tsc` 能发现）。
 * ⇒ 它坏掉时只有“有人手动 `cd 批命 && npm run build`”才会发现 —— 与 B5080（lint 从不进 preflight）同族。
 *
 * 处置：新增 `scripts/audit_batch_ming_typecheck.mjs`（跑 `tsc --noEmit -p 批命/tsconfig.json`，
 * **不产 `dist/`**，约 5s），进 `preflight_code_hygiene`（29 → 30 条）。
 * 完整 `vite build` 仍留给发布时（它要写 `批命/dist` 且耗时 ~30s）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const HYGIENE = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');

describe('B5131 批命/ 类型检查进闸门', () => {
  it('① 脚本存在且当前通过（真实跑一次，约 5s）', () => {
    expect(fs.existsSync('scripts/audit_batch_ming_typecheck.mjs')).toBe(true);
    const out = execFileSync(process.execPath, ['scripts/audit_batch_ming_typecheck.mjs'], {
      encoding: 'utf8', timeout: 300_000,
    });
    expect(out).toContain('批命/ 类型检查通过');
  });

  it('② `--json` 可用且结构正确（下游可机读）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_batch_ming_typecheck.mjs', '--json'], {
      encoding: 'utf8', timeout: 300_000,
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.ok).toBe(true);
    expect(j.code).toBe(0);
    expect(Array.isArray(j.errors)).toBe(true);
  });

  it('③ 接线：进了 `preflight_code_hygiene`，且有 npm script', () => {
    expect(HYGIENE).toContain("scripts/audit_batch_ming_typecheck.mjs");
    expect(PKG.scripts['audit:batch-ming-typecheck']).toContain('scripts/audit_batch_ming_typecheck.mjs');
  });

  it('④ 反证·不是“顺手跑了 build”：脚本只跑 tsc，绝不写 `批命/dist`', () => {
    // 剥注释再判（脚本头部注释里**必然**提到 vite build，那是说明不是调用）
    const src = stripComments(fs.readFileSync('scripts/audit_batch_ming_typecheck.mjs', 'utf8'));
    expect(src).toContain("'--noEmit'");
    expect(src).not.toMatch(/vite\s+build|npm run build/);
  });

  it('⑤ 前提：`批命/tsconfig.json` 仍在（子项目结构变了要先复核本闸门）', () => {
    expect(fs.existsSync('批命/tsconfig.json')).toBe(true);
  });
});
