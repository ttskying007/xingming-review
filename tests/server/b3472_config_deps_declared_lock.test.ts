/**
 * B3472：配置文件里 import 的第三方包必须在 package.json 中声明
 *
 * 由来：同类根因已出现三次——`@types/react`（B3426，靠传递提升）、
 * `@testing-library/dom`（B3455，peer 未声明）、`eslint-plugin-react-hooks`（B3471，
 * 配置引用却未安装 → 26 个 lint error）。本锁做**通用化**检查，防止第 4 次：
 * 扫描 `eslint.config.mjs` 与 `vite.config.ts` 的裸包 import，逐个断言已在
 * dependencies/devDependencies 中声明（相对路径与 node: 内置模块除外）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
const declared = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
]);

/** Node 内置模块（既可写 `node:x` 也可裸写，均不要求在 package.json 声明） */
const NODE_BUILTINS = new Set([
  'path', 'fs', 'crypto', 'url', 'os', 'http', 'https', 'zlib', 'child_process', 'module',
  'util', 'stream', 'buffer', 'events', 'assert', 'querystring', 'net', 'tls', 'dns',
  'worker_threads', 'perf_hooks', 'readline', 'process', 'timers', 'v8', 'vm',
]);

/** 从源码提取裸包 import（跳过相对路径、node: 前缀与 Node 内置模块） */
export function bareImports(rawSrc: string): string[] {
  /**
   * B5028 —— **先剥注释**：否则注释里写的示例（例如 `from '<相对路径>.mjs'`）会被当成真依赖
   * （本轮 `audit_shebang_import_encoding.mjs` 的文档注释就这样把它判成缺 `<相对路径>` 这个包）。
   * 与 B4916/B4927「判据被自己的说明命中」同族。
   */
  const src = stripComments(rawSrc);
  const out = new Set<string>();
  const re = /(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const spec = m[1];
    if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('node:') || spec.startsWith('@/')) continue;
    if (NODE_BUILTINS.has(spec.split('/')[0])) continue;
    // 包名：@scope/name 或 name（含子路径时取前两段/一段）
    const parts = spec.split('/');
    out.add(spec.startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0]);
  }
  return [...out];
}

describe('B3472 配置依赖声明一致性', () => {
  for (const file of ['eslint.config.mjs', 'vite.config.ts']) {
    it(`锁：${file} 的所有裸包 import 均已声明`, () => {
      const src = readFileSync(join(ROOT, file), 'utf-8');
      const missing = bareImports(src).filter((p) => !declared.has(p));
      expect(missing).toEqual([]);
    });
  }

  it('锁：server.ts 的第三方 import 均已声明（防运行期缺包）', () => {
    const src = readFileSync(join(ROOT, 'server.ts'), 'utf-8');
    const missing = bareImports(src).filter((p) => !declared.has(p));
    expect(missing).toEqual([]);
  });

  it('锁（B3474）：src/ 全部第三方 import 均已声明（1429 文件全量扫描）', async () => {
    const { readdirSync, statSync } = await import('node:fs');
    const bad: Array<{ file: string; pkg: string }> = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) { walk(p); continue; }
        if (!/\.(ts|tsx)$/.test(name)) continue;
        const src = readFileSync(p, 'utf-8');
        for (const pkgName of bareImports(src)) {
          if (!declared.has(pkgName)) bad.push({ file: p.slice(ROOT.length + 1), pkg: pkgName });
        }
      }
    };
    walk(join(ROOT, 'src'));
    expect(bad).toEqual([]);
  });

  it('锁（B3473）：scripts/*.mjs 的第三方依赖均已声明（探针脚本同样不能靠传递提升）', async () => {
    const { readdirSync } = await import('node:fs');
    const files = readdirSync(join(ROOT, 'scripts')).filter((f) => f.endsWith('.mjs'));
    expect(files.length).toBeGreaterThan(10);
    const bad: Array<{ file: string; pkg: string }> = [];
    for (const f of files) {
      const src = readFileSync(join(ROOT, 'scripts', f), 'utf-8');
      for (const p of bareImports(src)) if (!declared.has(p)) bad.push({ file: f, pkg: p });
    }
    expect(bad).toEqual([]);
  });
});
