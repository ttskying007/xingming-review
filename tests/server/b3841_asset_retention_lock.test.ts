/**
 * B3841 — 资源保留策略（年龄 / 同名份数 / 总量 三条同时生效，两条硬约束）
 *
 * 现场：`dist/assets` 676.9MB / 8,677 文件，`yin_analysis_worker-*.js` **33 份 4MB 副本**，
 * `dist` 815MB（磁盘余量 90%）—— 因为 B3508 的保留期只按"天"算，而本项目一天构建多次。
 *
 * **第一版真的删错了文件**：只按 mtime 保护"同名最新一份" ⇒ 删掉 `index-zY5sVTKf.js`
 * （它被 index.html 引用，但不是 mtime 最新的那份，因为 `atomicReplaceFile` 会给拷入 dist 的文件刷新 mtime）。
 * `check_dist_assets` 立刻报 `缺失：/assets/index-zY5sVTKf.js`。⇒ 必须加"引用闭包"作为硬约束①。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  planRetention,
  assetBaseName,
  isHashedAsset,
  collectAssetRefs,
} from '../../scripts/lib/asset_retention.mjs';

const DAY = 86400000;
const NOW = 1_700_000_000_000;

describe('B3841 资源保留策略', () => {
  it('锁1：名字解析（`foo-hash8.js` → `foo.js`；无 hash 段原样）', () => {
    expect(assetBaseName('yin_analysis_worker-BG9iAlx5.js')).toBe('yin_analysis_worker.js');
    expect(assetBaseName('index-zY5sVTKf.js')).toBe('index.js');
    expect(assetBaseName('cesiumWorker.js')).toBe('cesiumWorker.js');
    expect(isHashedAsset('index-zY5sVTKf.js')).toBe(true);
    expect(isHashedAsset('cesiumWorker.js')).toBe(false);
  });

  it('锁2：年龄淘汰旧份，但**同名最新一份永不淘汰**（哪怕很旧）', () => {
    const entries = [
      { name: 'a-AAAAAAAA.js', mtimeMs: NOW - 30 * DAY, size: 10 },
      { name: 'a-BBBBBBBB.js', mtimeMs: NOW - 8 * DAY, size: 10 },
    ];
    // 8 天前那份被年龄淘汰；30 天那份**不受年龄保护**，靠 `protected` 兜（这里没传 ⇒ 也淘汰）
    const plan = planRetention(entries, { nowMs: NOW, retainDays: 7 });
    expect(plan.drop.map((d) => d.name).sort()).toEqual(['a-AAAAAAAA.js', 'a-BBBBBBBB.js']);
    expect(plan.drop.every((d) => d.reason === 'age')).toBe(true);
    // 传 protected 后，被引用的那份活下来
    const kept = planRetention(entries, { nowMs: NOW, retainDays: 7, protected: new Set(['a-AAAAAAAA.js']) });
    expect(kept.keep).toEqual(['a-AAAAAAAA.js']);
  });

  it('锁3：同名份数上限（maxPerBase=3 ⇒ 第 4 份起按旧→新淘汰）', () => {
    const entries = [0, 1, 2, 3, 4].map((i) => ({
      name: `w-AAAAAAA${i}.js`,
      mtimeMs: NOW - i * 1000,
      size: 1,
    }));
    const plan = planRetention(entries, { nowMs: NOW, maxPerBase: 3 });
    expect(plan.keep).toHaveLength(3);
    expect(plan.drop.map((d) => d.name).sort()).toEqual(['w-AAAAAAA3.js', 'w-AAAAAAA4.js']);
    expect(plan.drop.every((d) => d.reason === 'per_base')).toBe(true);
  });

  it('锁4（**事故回归**）：被引用的文件即使又旧又超份数也绝不淘汰', () => {
    const entries = [0, 1, 2, 3].map((i) => ({
      name: `index-AAAAAAA${i}.js`,
      mtimeMs: NOW - i * 1000,
      size: 1,
    }));
    // 被 index.html 引用的是**最旧**那份（mtime 最老）——正是第一版删错的情形
    const plan = planRetention(entries, {
      nowMs: NOW,
      maxPerBase: 1,
      protected: new Set(['index-AAAAAAA3.js']),
    });
    expect(plan.drop.map((d) => d.name)).not.toContain('index-AAAAAAA3.js');
  });

  it('锁5：总量上限按旧→新淘汰，且不碰受保护/最新一份', () => {
    const entries = [
      { name: 'big-AAAAAAAA.js', mtimeMs: NOW - 1000, size: 60 },
      { name: 'big-BBBBBBBB.js', mtimeMs: NOW - 2000, size: 60 },
      { name: 'big-CCCCCCCC.js', mtimeMs: NOW - 3000, size: 60 },
    ];
    const plan = planRetention(entries, {
      nowMs: NOW,
      maxPerBase: 10,
      maxBytes: 130,
      protected: new Set(['big-CCCCCCCC.js']),
    });
    // 淘汰最旧的那份正好达标；受保护的最旧份不在候选里
    expect(plan.drop.map((d) => d.name)).toEqual(['big-BBBBBBBB.js']);
    expect(plan.drop[0].reason).toBe('bytes');
  });

  it('锁6：引用闭包认得 html/js/css 三种写法', () => {
    const known = new Set(['index-zY5sVTKf.js', 'report-H5Ps7M4-.js', 'noto-latin-400.woff2']);
    expect(collectAssetRefs('<script src="/assets/index-zY5sVTKf.js"></script>', known)).toEqual(['index-zY5sVTKf.js']);
    // 真实产物里 chunk 之间是相对同级 `./x-hash.js`（不是 `assets/x-hash.js`）
    expect(collectAssetRefs('const m = import("./report-H5Ps7M4-.js");', known)).toEqual(['report-H5Ps7M4-.js']);
    expect(collectAssetRefs('new URL("report-H5Ps7M4-.js", import.meta.url)', known)).toEqual(['report-H5Ps7M4-.js']);
    expect(collectAssetRefs('@font-face{src:url(./noto-latin-400.woff2)}', known)).toEqual(['noto-latin-400.woff2']);
    expect(collectAssetRefs('assets/nope-ZZZZZZZZ.js', known)).toEqual([]);
  });

  it('锁7：端到端——fixture dist 上干跑，被 index.html 引用的旧 hash 必须活下来', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3841-'));
    const evDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3841-ev-'));
    const assets = path.join(dir, 'assets');
    fs.mkdirSync(assets, { recursive: true });
    // 被引用的是最旧那份；mtime 最新的是没人引用的残留（模拟 atomicReplaceFile 刷新 mtime）
    const files = ['index-OLDOLDOL.js', 'index-NEWNEWNE.js', 'index-X2X2X2X2.js'];
    for (const f of files) fs.writeFileSync(path.join(assets, f), '// ' + f);
    const t0 = (Date.now() - 5 * DAY) / 1000;
    fs.utimesSync(path.join(assets, 'index-OLDOLDOL.js'), t0, t0);
    fs.utimesSync(path.join(assets, 'index-NEWNEWNE.js'), t0 + 1000, t0 + 1000);
    fs.utimesSync(path.join(assets, 'index-X2X2X2X2.js'), t0 + 2000, t0 + 2000);
    fs.writeFileSync(path.join(dir, 'index.html'), '<script src="/assets/index-OLDOLDOL.js"></script>');
    fs.writeFileSync(path.join(dir, 'sw.js'), 'self.addEventListener("install", () => {});');

    try {
      const out = execFileSync(process.execPath, ['scripts/prune_retained_assets.mjs', '--apply'], {
        cwd: path.join(process.cwd()),
        env: {
          ...process.env,
          DIST_DIR: dir,
          ASSET_RETAIN_MAX_PER_BASE: '1',
          // B5576：证据进临时目录，不改写仓库内跟踪文件
          B3841_EVIDENCE_DIR: evDir,
        },
        encoding: 'utf8',
      });
      expect(out).toContain('[assets-prune] 执行');
      expect(fs.existsSync(path.join(assets, 'index-OLDOLDOL.js'))).toBe(true); // 受保护
      expect(fs.existsSync(path.join(assets, 'index-X2X2X2X2.js'))).toBe(true); // 最新一份
      expect(fs.existsSync(path.join(assets, 'index-NEWNEWNE.js'))).toBe(false); // 淘汰
      const ev = JSON.parse(fs.readFileSync(path.join(evDir, '_tmp_b3841_asset_prune.json'), 'utf8'));
      expect(ev.policy.maxPerBase).toBe(1);
      expect(ev.drop).toBe(1);
      expect(ev.referencedCount).toBe(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(evDir, { recursive: true, force: true });
    }
  });

  it('锁8：运行时不变式——淘汰集合与受保护集合有交集时**拒绝执行**（exit 2）', () => {
    const cli = fs.readFileSync('scripts/prune_retained_assets.mjs', 'utf8');
    expect(cli).toContain('const violated = [...dropSet].filter((n) => protectedSet.has(n));');
    expect(cli).toContain('拒绝执行');
    expect(cli).toContain('protectedDropped: violated.length,');
  });

  it('锁9：接线——构建期用同一套策略（merge 脚本 protected=当前构建产物）', () => {
    const merge = fs.readFileSync('scripts/merge_retained_assets.mjs', 'utf8');
    expect(merge).toContain("import { planRetention } from './lib/asset_retention.mjs';");
    expect(merge).toContain('freshSet = new Set(cur);');
    /**
     * B4333：`protected` 从裸 `freshSet` 扩成 **closure(freshSet ∪ 已合并文件)** ——
     * 否则按"同名份数/字节上限"淘汰时会把**被引用的旧文件**删掉（B4329 的 P0 复发路径）。
     * 锁**能力**：必须把 `protectedClosure` 传给同一套 `planRetention`，且它包含 freshSet。
     */
    expect(merge).toContain('const protectedClosure = new Set(');
    expect(merge).toContain('protected: protectedClosure,');
    expect(merge).toContain('ASSET_RETAIN_MAX_PER_BASE');
    expect(merge).toContain('ASSET_RETAIN_MAX_MB');
  });
});
