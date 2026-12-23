/**
 * B5642 —— **ESM 安全路径**：`npm run dev` 曾整体崩在
 * `server/yin_worker_client.ts:22  /\.cjs$/.test(__filename)  → ReferenceError: __filename is not defined`。
 *
 * 根因：`package.json` 是 `"type": "module"`，tsx 以 ESM 载入 `.ts` ⇒ 没有 `__filename/__dirname`；
 * 而 esbuild 打包成 `dist/server.cjs` 时又存在。**同一份源码要两种形态都能跑**。
 *
 * 本锁：
 *  ① `server/esm_paths.ts` 在 vitest 下给出正确锚点（`IS_BUNDLED=false` / `THIS_DIR=<root>/server` / `REPO_ROOT=<root>`）；
 *  ② `server/**` 里**不许**再有裸 `__filename` / `__dirname`（注释与 `typeof` 守卫除外）；
 *  ③ worker 两处路径都改成 `THIS_DIR`（dev 与打包同口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { IS_BUNDLED, THIS_DIR, REPO_ROOT } from '../../server/esm_paths.ts';

const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

describe('B5642 ESM 路径安全', () => {
  it('① esm_paths 在 vitest 下指向仓库根（不是 node_modules 里的 vitest）', () => {
    expect(IS_BUNDLED).toBe(false);
    expect(THIS_DIR.replace(/\\/g, '/')).toMatch(/\/server$/);
    expect(fs.existsSync(path.join(REPO_ROOT, 'package.json'))).toBe(true);
    expect(fs.existsSync(path.join(THIS_DIR, 'esm_paths.ts'))).toBe(true);
  });

  it('② server/** 里不许有裸 __filename / __dirname（注释与 typeof 守卫除外）', () => {
    const offenders: string[] = [];
    for (const f of walk('server')) {
      if (!f.endsWith('.ts') || f.endsWith('esm_paths.ts')) continue;
      const lines = fs.readFileSync(f, 'utf8').split('\n');
      lines.forEach((line, i) => {
        const code = line.replace(/\/\/.*$/, '').replace(/\/\*[\s\S]*?\*\//g, '');
        const t = code.trim();
        if (!t) return;
        if (t.startsWith('*') || t.startsWith('/*')) return;   // JSDoc 续行/开头
        if (/typeof __dirname|typeof __filename/.test(code)) return;
        if (/__filename|__dirname/.test(code)) offenders.push(`${f}:${i + 1} ${code.trim().slice(0, 80)}`);
      });
    }
    expect(offenders, `仍有裸 __filename/__dirname：\n${offenders.join('\n')}`).toEqual([]);
  });

  it('③ 两个 worker 客户端都用 THIS_DIR 定位 engine_worker.cjs', () => {
    for (const f of ['server/engine_pool.ts', 'server/yin_worker_client.ts']) {
      const s = fs.readFileSync(f, 'utf8');
      expect(s, `${f} 未接 esm_paths`).toContain("from './esm_paths.ts'");
      expect(s).toContain("path.resolve(THIS_DIR, 'engine_worker.cjs')");
    }
  });
});
