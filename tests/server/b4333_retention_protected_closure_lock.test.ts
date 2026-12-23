/**
 * B4333 —— **淘汰阶段的 protected 必须是"引用闭包"，不能只有 freshSet**
 *
 * 现场（B4329 修完**又**被门禁抓到）：新构建 `check_dist_assets` 报 **13–37 处悬空**：
 * `index-BBOMBY7o.js -> index-DPxtvwNJ.js`、`geotiff-* -> vite-browser-external-*` ——
 * 全是**被合并进来的旧文件相互引用**，而 `planRetention` 只保护本次新产物（`freshSet`）
 * ⇒ 按"同名份数 / 字节上限"把**被引用的旧文件**删掉 ⇒ 半新半旧产物（P0 复发）。
 *
 * 本锁用 `ASSET_RETAIN_MAX_PER_BASE=1` 强制淘汰，验证：**引用链上的旧文件不会被删**。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const run = (script: string, env: Record<string, string>) =>
  execFileSync(process.execPath, [script], { encoding: 'utf8', env: { ...process.env, ...env } });

function dangling(distDir: string): string[] {
  const A = path.join(distDir, 'assets');
  if (!fs.existsSync(A)) return ['no assets'];
  const known = new Set(fs.readdirSync(A));
  const re = /(?:assets\/|\.\/)?([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{8}\.(?:js|css|png|jpe?g|webp|svg|woff2?))/g;
  const out: string[] = [];
  for (const f of known) {
    if (!/\.(js|css)$/.test(f)) continue;
    const t = fs.readFileSync(path.join(A, f), 'utf8');
    const seen = new Set<string>();
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) seen.add(m[1]);
    for (const n of seen) if (!known.has(n)) out.push(`${f} -> ${n}`);
  }
  return out;
}

describe('B4333 保留淘汰的闭包保护', () => {
  it('① 强制淘汰（每 base 只留 1 份）时，被引用的旧文件必须留下（无悬空）', () => {
    const root = 'tests/fixtures/_audit_b4333';
    fs.mkdirSync(root, { recursive: true });
    const work = fs.mkdtempSync(path.join(root, 'case-'));
    const dist = path.join(work, 'dist');
    const snap = path.join(work, 'snap');
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
    const env = {
      DIST_DIR: dist, RETAIN_SNAP_DIR: snap,
      ASSET_RETAIN_DAYS: '7', ASSET_RETAIN_MAX_PER_BASE: '1',   // ← 强制淘汰
    };

    const gen = (i: number) => {
      const tag = `H${i}0000000`;
      const A = path.join(dist, 'assets');
      fs.writeFileSync(path.join(A, `index-${tag}.js`), 'export const boot=1;');
      // 链：PanelB → PanelA → index（若只保留各自最新一份，链必须完整）
      fs.writeFileSync(path.join(A, `PanelA-${tag}.js`), `import "./index-${tag}.js";`);
      fs.writeFileSync(path.join(A, `PanelB-${tag}.js`), `import "./PanelA-${tag}.js";`);
      fs.writeFileSync(path.join(dist, 'index.html'), `<script src="/assets/index-${tag}.js"></script>`);
    };

    gen(1);
    for (let i = 2; i <= 3; i++) {
      run('scripts/snapshot_dist_assets.mjs', env);
      for (const f of fs.readdirSync(path.join(dist, 'assets'))) fs.unlinkSync(path.join(dist, 'assets', f));
      gen(i);
      run('scripts/merge_retained_assets.mjs', env);
      const bad = dangling(dist);
      expect(bad, `第 ${i} 代（cap=1）出现悬空：${bad.slice(0, 5).join(' ｜ ')}`).toEqual([]);
    }

    fs.rmSync(work, { recursive: true, force: true });
  });

  it('② 源码：protected 传入的是 closure(freshSet ∪ 已合并)，不是裸 freshSet', () => {
    const SRC = fs.readFileSync('scripts/merge_retained_assets.mjs', 'utf8');
    expect(SRC).toContain('const protectedClosure = new Set(');
    expect(SRC).toContain('refsOfHere(f)');
    expect(SRC).toContain('protected: protectedClosure');
    // 反证：不许再直接 `protected: freshSet`
    expect(SRC).not.toContain('protected: freshSet');
  });
});
