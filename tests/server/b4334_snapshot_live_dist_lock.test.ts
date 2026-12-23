/**
 * B4334 —— **构建期快照必须读"线上 dist"，不能继承 `DIST_DIR=dist_next`**
 *
 * 现场（2026-11-11）：连续三次 `npm run build` 都打印
 * `[assets-retain] 无上一版 assets（首次构建）` + `合并上一版资源 0 个`。
 * 根因：`build_all.mjs` 的 `sh()` 会带上共享 `env`（`DIST_DIR=dist_next`），而成功切换后 `dist_next` 已被改名
 * ⇒ **每次都当作首次构建** ⇒ 保留机制（B3508：给已打开页面保留旧 hash）自 B3608「暂存构建」起**一直是空转**。
 *
 * 修复后在**真实 dist** 上播种验证：`合并上一版资源 2 个`、`B4329 因引用闭包不全跳过 1 个`、`check_dist_assets` 全绿。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BUILD = fs.readFileSync('scripts/build_all.mjs', 'utf8');

describe('B4334 快照读线上 dist', () => {
  it('① build_all 的 sh 支持 env 覆盖', () => {
    expect(BUILD).toContain('function sh(cmd, envOverride)');
    expect(BUILD).toContain('envOverride ? { ...env, ...envOverride } : env');
  });

  it('② 快照步骤显式指定 DIST_DIR=线上 dist（不继承 STAGE）', () => {
    expect(BUILD).toContain("sh('node scripts/snapshot_dist_assets.mjs', { DIST_DIR: process.env.LIVE_DIST || 'dist' })");
  });

  it('③ 反证：不许出现"裸调用快照"（那会继承 DIST_DIR=dist_next）', () => {
    expect(BUILD).not.toContain("sh('node scripts/snapshot_dist_assets.mjs');");
  });

  it('④ 行为：snapshot 脚本对 DIST_DIR 生效（build_all 依赖这个契约）', () => {
    const root = 'tests/fixtures/_audit_b4334';
    fs.mkdirSync(root, { recursive: true });
    const work = fs.mkdtempSync(path.join(root, 'case-'));
    const live = path.join(work, 'live');
    const snap = path.join(work, 'snap');
    fs.mkdirSync(path.join(live, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(live, 'assets', 'index-AAAAAAAA.js'), 'export const a=1;');
    execFileSync(process.execPath, ['scripts/snapshot_dist_assets.mjs'], {
      encoding: 'utf8',
      env: { ...process.env, DIST_DIR: live, RETAIN_SNAP_DIR: snap },
    });
    expect(fs.existsSync(path.join(snap, 'index-AAAAAAAA.js'))).toBe(true);
    fs.rmSync(work, { recursive: true, force: true });
  });
});
