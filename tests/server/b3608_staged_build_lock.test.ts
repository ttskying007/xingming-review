/**
 * B3608 锁：**构建不许直接写线上目录**
 *
 * 由来（生产日志实测）：
 *   · 构建期间真实请求 500：`Error: ENOENT … stat '<root>\dist\index.html'`；
 *   · `[engine_pool] worker 异常…worker exit 1` ×6，时间点与每次构建吻合（worker 从半写的 `dist/engine_worker.cjs` 加载）。
 *
 * 锁的四件事：
 *   1. `npm run build` 必须走暂存构建；旧的内联链保留为 `build:inplace`（回退通道不能被删掉）；
 *   2. 暂存构建**默认目录不是 `dist`**，且**任何一步都不许把 --outfile 指向 dist**；
 *   3. 产物完整性闸门（index.html/server.cjs/engine_worker.cjs/sw.js）必须在**切换目录之前**；
 *   4. 三个后处理脚本必须认 `DIST_DIR`（否则它们仍会往线上 dist 里写）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (p: string) => readFileSync(path.join(root, p), 'utf8');

describe('B3608 暂存构建', () => {
  it('锁1：package.json 的 build 指向暂存构建，并保留 build:inplace 回退', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.scripts.build).toBe('node scripts/build_all.mjs');
    expect(pkg.scripts['build:inplace']).toContain('esbuild server.ts');
    expect(pkg.scripts['build:inplace']).toContain('--outfile=dist/server.cjs');
    // 暂存构建本身不得把产物直接写 dist
    const b = read('scripts/build_all.mjs');
    expect(b).not.toContain('--outfile=dist/');
    expect(b).not.toMatch(/--outDir\s+dist\b/);
  });

  it('锁2：默认暂存目录不是 dist，且切换前有产物完整性闸门', () => {
    const b = read('scripts/build_all.mjs');
    expect(b).toContain("const LIVE = 'dist';");
    expect(b).toContain("process.env.DIST_DIR || 'dist_next'");
    // 闸门必须在真正动线上目录之前
    const gate = b.indexOf('产物完整性闸门');
    const swap = b.indexOf('切换到线上');
    expect(gate).toBeGreaterThan(-1);
    expect(swap).toBeGreaterThan(gate);
    for (const f of ['index.html', 'server.cjs', 'engine_worker.cjs', 'sw.js']) {
      expect(b.slice(gate, swap)).toContain(f);
    }
    // 缺件必须拒绝发布（exit 1），且明说线上未被动过
    expect(b.slice(gate, swap)).toMatch(/拒绝发布/);
    expect(b.slice(gate, swap)).toContain('process.exit(1)');
  });

  it('锁3：切换**不许把站点留在没有 dist 的状态**（B3634 改为"先拷文件、最后换指针"）', () => {
    // B3608 原实现是 rename(dist→dist_prev) + rename(dist_next→dist)：中间有亚毫秒"dist 不存在"窗口，
    // 2026-10-24 真实用户就撞进去拿到 500（见 b3634_publish_gap_lock）。语义要求没变（站点永远有 dist），
    // 实现换了，所以这里锁**能力**：①不再把 dist 挪走 ②指针文件最后原子替换 ③失败=指针未换。
    const b = read('scripts/build_all.mjs');
    expect(b).not.toContain('renameSync(liveAbs, backupAbs)');
    expect(b).toContain('atomicReplaceFile(');
    const copyLoop = b.indexOf('for (const rel of nonPointer)');
    const pointerLoop = b.indexOf('for (const name of POINTERS)');
    expect(copyLoop).toBeGreaterThan(-1);
    expect(pointerLoop).toBeGreaterThan(copyLoop);
    // 失败路径必须明说"指针未换 → 线上仍是上一版"，并 exit 1
    const failIdx = b.indexOf('✗ 发布失败');
    expect(failIdx).toBeGreaterThan(-1);
    expect(b.slice(failIdx, failIdx + 400)).toContain('线上仍是上一版');
  });

  it('锁4：三个后处理脚本都认 DIST_DIR（否则仍会往线上 dist 写）', () => {
    expect(read('scripts/merge_retained_assets.mjs')).toContain("process.env.DIST_DIR || 'dist'");
    expect(read('scripts/copy_cesium_static.mjs')).toContain("process.env.DIST_DIR || 'dist'");
    expect(read('scripts/css_color_mix_fix.mjs')).toContain("process.env.DIST_DIR || 'dist'");
  });

  it('锁5：证据文件记录实测（构建期间 311/311 都是 200、worker exit 计数未增）', () => {
    const p = 'docs/evidence/_tmp_b3608_staged_build.json';
    expect(existsSync(path.join(root, p))).toBe(true);
    const ev = JSON.parse(read(p));
    expect(ev.measure.live_http_during_build.samples).toBeGreaterThan(100);
    expect(ev.measure.live_http_during_build.nonOk).toBe(0);
    expect(ev.measure.server_errors_delta.after_two_staged_builds_total_worker_exit)
      .toBe(ev.measure.server_errors_delta.before_builds_total_worker_exit);
    expect(ev.measure.swap_check.dist_prev_leftovers).toBe(0);
  });
});
