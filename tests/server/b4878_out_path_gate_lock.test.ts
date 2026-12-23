import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { findRawJoinOutPaths } from '../../scripts/lib/check_out_path_usage.mjs';

/**
 * B4878 —— 把 B4877b 的「落点必须支持绝对路径」**做成闸门**（防第 9 个）
 *
 * 背景：B4877b 修了 6 个脚本的落点写法，但**还剩 2 个**（`check_evidence_isolation` /
 * `check_fallback_whitelist_domains`）—— 同类要一次清完（B4271）。
 *
 * 判据（`findRawJoinOutPaths`）：
 * - 违规 = 落点开关**被拼进** `path.join(ROOT, …)`；
 * - 安全 = `env || path.join(ROOT, '…')`（env 优先，join 只做默认值）；
 * - 安全 = `path.join(ROOT, 'src/...')`（静态目录，不是落点）。
 *
 * 两次自伤（都已修）：
 * 1. **闸门抓到自己** —— 首版没剥注释，把自己 JSDoc 里的示例当违规（B4098/B3905 同族）；
 * 2. **演练样板被抓** —— 自证样例是代码行里的字符串，扫描时要 `exclude` 自身（B3897 同族）。
 */

const SCRIPT = 'scripts/audit_out_path_usage.mjs';

describe('B4878 落点开关闸门', () => {
  it('① 判据三态：违规被抓、env 优先放过、静态目录放过', () => {
    const f = (src: string) => findRawJoinOutPaths([{ file: 'x.mjs', src }]);
    expect(f("const a = path.join(ROOT, process.env.X_OUT || 'docs/x.json');")).toHaveLength(1);
    expect(f("const a = process.env.X_OUT || path.join(ROOT, 'docs/x.json');")).toHaveLength(0);
    expect(f("const a = path.join(ROOT, 'src');")).toHaveLength(0);
  });

  it('② **注释里的同款串不算**（B4098 同族：扫源码先剥注释）', () => {
    const f = (src: string) => findRawJoinOutPaths([{ file: 'x.mjs', src }]);
    expect(f("/** 例: path.join(ROOT, process.env.X_OUT || 'd') */")).toHaveLength(0);
    expect(f(" * 同款: path.join(ROOT, process.env.X || 'd')")).toHaveLength(0);
    expect(f("// path.join(ROOT, process.env.X || 'd')")).toHaveLength(0);
  });

  it('③ **exclude 自身**：自证样例写在代码行里，扫描时必须跳过', () => {
    const files = [{ file: 'self.mjs', src: "const a = path.join(ROOT, process.env.X || 'y');" }];
    expect(findRawJoinOutPaths(files)).toHaveLength(1);
    expect(findRawJoinOutPaths(files, ['self.mjs'])).toHaveLength(0);
  });

  it('④ 真仓库 0 处 + `--gate` exit 0（2 个 check_* 已修）', () => {
    const out = execFileSync(process.execPath, [SCRIPT], { encoding: 'utf8', timeout: 240_000 });
    expect(out).toContain('绕开 resolveOutPath 的落点 0 处');
    execFileSync(process.execPath, [SCRIPT, '--gate'], { encoding: 'utf8', timeout: 240_000 });
  });

  it('⑤ **反证（真跑脚本）**：`--selftest-violation` 必 exit 1', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, [SCRIPT, '--selftest-violation'], { encoding: 'utf8', timeout: 240_000 });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '');
    }
    expect(code).toBe(1);
    expect(out).toMatch(/自证|self-test/);
    expect(out).toMatch(/[1-9]\s*条/);
  });

  it('⑥ 已接进代码卫生门禁 + npm 入口', () => {
    const hygiene = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(hygiene).toContain('audit_out_path_usage.mjs');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(pkg.scripts['audit:out-path']).toContain('audit_out_path_usage.mjs');
  });
});
