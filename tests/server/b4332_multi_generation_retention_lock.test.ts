/**
 * B4332 —— **多代构建模拟**：每一代 hash 都变，走「快照 → 合并 → prune」全链，每代都校验引用闭包
 *
 * 由来：B4331 的诚实边界写着"跨多代构建（≥2 周、hash 反复变化）下'保留+闭包'能否一直自洽 —— 尚未真实验证"。
 * 本锁把这条边界变成**可复跑的模拟**：4 代，每代生成新的 `index/panel` hash、上一代快照进保留集合、
 * 跑真实脚本（`snapshot_dist_assets` → `merge_retained_assets` → `prune_retained_assets`），
 * 然后断言 **dist/assets 的引用闭包仍完整**（每代都断言，而不是只看最后一代）。
 *
 * 关键点（也是 B4329 的教训）：**必须按"每代"验证** —— 破产物可能只存在于中间某一代。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const run = (script: string, env: Record<string, string>) =>
  execFileSync(process.execPath, [script], { encoding: 'utf8', env: { ...process.env, ...env } });

/** 与 check_dist_assets 同口径的闭包检查（返回悬空对） */
function danglingIn(distDir: string): string[] {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) return ['assets 目录不存在'];
  const known = new Set(fs.readdirSync(assetsDir));
  const re = /(?:assets\/|\.\/)?([A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9_-]{8}\.(?:js|css|png|jpe?g|webp|svg|woff2?))/g;
  const out: string[] = [];
  for (const f of known) {
    if (!/\.(js|css)$/.test(f)) continue;
    const text = fs.readFileSync(path.join(assetsDir, f), 'utf8');
    const seen = new Set<string>();
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) seen.add(m[1]);
    for (const n of seen) if (!known.has(n)) out.push(`${f} -> ${n}`);
  }
  return out;
}

describe('B4332 多代保留/清理的闭包一致性', () => {
  it('① 四代构建（hash 每代都变）每代闭包都完整', () => {
    const root = 'tests/fixtures/_audit_b4332';
    fs.mkdirSync(root, { recursive: true });
    const work = fs.mkdtempSync(path.join(root, 'case-'));
    const dist = path.join(work, 'dist');
    const snap = path.join(work, 'snap');
    fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
    const env = { DIST_DIR: dist, RETAIN_SNAP_DIR: snap, ASSET_RETAIN_DAYS: '7', ASSET_RETAIN_MAX_PER_BASE: '3' };

    const gen = (i: number) => {
      const tag = `G${i}0000000`;
      const assets = path.join(dist, 'assets');
      // 每代：新的 index + 两个懒加载面板（面板引用本代 index）+ 一个共享样式
      fs.writeFileSync(path.join(assets, `index-${tag}.js`), 'export const boot=1;');
      fs.writeFileSync(path.join(assets, `PanelA-${tag}.js`), `import "./index-${tag}.js"; export const a=${i};`);
      fs.writeFileSync(path.join(assets, `PanelB-${tag}.js`), `import "./PanelA-${tag}.js"; export const b=${i};`);
      fs.writeFileSync(path.join(assets, `ui-${tag}.css`), '.x{color:red}');
      fs.writeFileSync(path.join(dist, 'index.html'), `<script src="/assets/index-${tag}.js"></script>`);
    };

    gen(1);
    for (let i = 2; i <= 4; i++) {
      // 快照上一代 → 造新一代 → 合并旧资源 → prune
      run('scripts/snapshot_dist_assets.mjs', env);
      // 模拟 vite 清空 assets
      for (const f of fs.readdirSync(path.join(dist, 'assets'))) fs.unlinkSync(path.join(dist, 'assets', f));
      gen(i);
      run('scripts/merge_retained_assets.mjs', env);
      run('scripts/prune_retained_assets.mjs', env);

      const bad = danglingIn(dist);
      expect(bad, `第 ${i} 代出现悬空引用：${bad.slice(0, 5).join(' ｜ ')}`).toEqual([]);
      // 本代 index 必须还在（别把"当前产物"当旧资源删掉）
      expect(fs.existsSync(path.join(dist, 'assets', `index-G${i}0000000.js`))).toBe(true);
      // 本代面板对必须都在（PanelB → PanelA → index）
      expect(fs.existsSync(path.join(dist, 'assets', `PanelB-G${i}0000000.js`))).toBe(true);
    }

    /**
     * 反证（"保留真的生效"）：若合并是 no-op，上面每代都会"恰好只剩本代文件" ⇒ 那条断言会变成空转。
     * 这里要求**至少有一个更早代**的文件被保留下来（容量/年龄策略内），证明合并路径确实跑过。
     */
    const left = fs.readdirSync(path.join(dist, 'assets'));
    // 标签是 `G${i}0000000`（G + 代次 + **7** 个零）——首版少写一个零，导致恒 0（假红）
    const older = left.filter((f) => /-G[123]0000000\.(js|css)$/.test(f));
    expect(older.length, '没有任何旧代文件被保留 ⇒ 合并可能是 no-op，测试失去意义').toBeGreaterThan(0);

    fs.rmSync(work, { recursive: true, force: true });
  });
});
