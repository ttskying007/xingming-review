import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { resolveOutPath } from '../../scripts/lib/out_path.mjs';

/**
 * B4877b —— 8 个审计脚本的"证据落点开关"**只支持相对路径**
 *
 * 由来：落点一律写成 `path.join(ROOT, process.env.X_OUT || 'docs/evidence/…')`，
 * 而 **`path.join` 不会因为第二段是绝对路径就返回它** —— Windows 下会拼成
 * `D:\repo\C:\Users\…\Temp\x.json` ⇒ `ENOENT`（本批在 `audit_gate_coverage` 上真踩到）。
 *
 * 后果不只是报错：**测试要把证据指到 tmp（B3897 证据隔离）时只能传相对路径**，
 * 而相对路径依赖 `process.cwd()`。
 *
 * 修：抽 `scripts/lib/out_path.mjs` 的 `resolveOutPath(p, root)`（绝对路径原样用），
 * 6 个脚本改用它。
 */

const PATCHED = [
  'scripts/audit_gate_coverage.mjs',
  'scripts/audit_gate_evidence.mjs',
  'scripts/audit_require_usage.mjs',
  'scripts/audit_route_duplicates.mjs',
  'scripts/audit_fallback_comparisons.mjs',
  'scripts/audit_probe_wait_strategy.mjs',
];

describe('B4877b 证据落点支持绝对路径', () => {
  it('① `resolveOutPath`：绝对路径原样、相对路径拼到 root、空值给默认', () => {
    const abs = path.join(os.tmpdir(), 'x.json');
    expect(resolveOutPath(abs, '/repo')).toBe(abs);
    expect(resolveOutPath('docs/evidence/a.json', '/repo')).toBe(path.resolve('/repo', 'docs/evidence/a.json'));
    expect(resolveOutPath('', '/repo')).toContain('docs');
    // Windows 盘符也算绝对（用字符码拼，避开 heredoc 吃反斜杠 —— 本仓第 N 次踩）
    if (process.platform === 'win32') {
      const BS = String.fromCharCode(92);
      const winAbs = `C:${BS}tmp${BS}x.json`;
      expect(resolveOutPath(winAbs, `D:${BS}repo`)).toBe(winAbs);
    }
  });

  it('② 6 个脚本都改用它，且不再出现 `path.join(ROOT, outFile)`', () => {
    for (const f of PATCHED) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 未 import resolveOutPath`).toContain('out_path.mjs');
      expect(src, `${f} 仍在用 path.join(ROOT, …) 直拼`).not.toContain('path.join(ROOT, outFile)');
    }
  });

  it('③ **行为**：真传绝对 tmp 路径 ⇒ 文件落在那儿（旧写法的反证：拼成 ROOT\C:\…）', () => {
    const target = path.join(os.tmpdir(), `b4877b_${process.pid}.json`);
    execFileSync(process.execPath, ['scripts/audit_gate_coverage.mjs', '--json'], {
      encoding: 'utf8', timeout: 240_000,
      env: { ...process.env, GATE_COVERAGE_OUT: target },
    });
    expect(fs.existsSync(target), '绝对路径没写到 tmp').toBe(true);
    fs.unlinkSync(target);
  });

  it('④ **反证**：旧写法确实会拼坏（用一个必然不存在的拼接路径演示）', () => {
    const abs = path.join(os.tmpdir(), 'y.json');
    const BS = String.fromCharCode(92);
    const legacy = path.join(`D:${BS}repo`, abs);   // 旧写法等价物
    expect(legacy).not.toBe(abs);
    expect(legacy).toContain('repo');
  });
});
