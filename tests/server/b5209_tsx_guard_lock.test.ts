/**
 * B5209 —— **"需要 tsx"抽成单一真源**（B5208 的类化）
 *
 * 3 个脚本会动态 import TS 引擎（择日 / 布局 / 刷新证据），用 `node` 直跑必失败。
 * 抽 `scripts/lib/tsx_guard.mjs`：捕获环境类错误 ⇒ 打印两种正确命令 + exit 2；其它异常照抛。
 *
 * **首版踩坑（写进锁）**：动态 `import()` 的相对路径**相对本文件**解析 —— helper 里直接
 * `import('../src/…')` 会从 `scripts/lib/` 起算 ⇒ 连 tsx 都失败。必须由调用者传 `import.meta.url`。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SCRIPTS = [
  'scripts/audit_zeri_degenerate.mjs',
  'scripts/audit_layout_degenerate.mjs',
  'scripts/refresh_surface_evidence.mjs',
];

describe('B5209 tsx_guard', () => {
  it('① 三个脚本都用 loadTs，且**都传了 import.meta.url**（否则路径从 lib 起算）', () => {
    for (const p of SCRIPTS) {
      const s = fs.readFileSync(p, 'utf8');
      expect(s, p + ' 缺 tsx_guard').toContain("from './lib/tsx_guard.mjs'");
      expect(s, p + ' 的 loadTs 没传 import.meta.url').toMatch(/loadTs\(import\.meta\.url, '/);
      // 反证：不许再有裸的 TS 动态 import
      expect(s, p + ' 仍有裸 await import TS').not.toMatch(/await import\('\.\.\/src\//);
    }
  });

  it('② helper 语义：用调用者 URL 解析、只捕获环境类错误', () => {
    const s = fs.readFileSync('scripts/lib/tsx_guard.mjs', 'utf8');
    expect(s).toContain('new URL(spec, callerUrl).href');
    expect(s).toContain("code === 'ERR_MODULE_NOT_FOUND'");
    expect(s).toMatch(/throw e;/);
  });

  it('③ 真跑（node 直跑）：exit 2 且给出 npm/npx 两条命令', () => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/audit_zeri_degenerate.mjs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      const err = e as { status?: number; stdout?: string; stderr?: string };
      code = err.status ?? 1;
      out = `${err.stdout ?? ''}${err.stderr ?? ''}`;
    }
    expect(code).toBe(2);
    expect(out).toContain('[tsx]');
    expect(out).toContain('npm run');
    expect(out).toContain('npx tsx');
  });
});
