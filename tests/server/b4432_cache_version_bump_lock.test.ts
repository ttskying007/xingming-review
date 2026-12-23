/**
 * B4432 —— 「改了判据必须 bump 引擎缓存版本」**只有一行注释、没有机制**
 *
 * 现场：`FS_ENGINE_CACHE_VERSION` 停在 `2026-11-08-39`，其后 **7 批**改了阴宅判据/分数
 * （B4409 种子点 / B4410 三盘归一化 / B4412 地形限制 / B4419 坡度换算 / B4423 砂峰显著性 /
 *  B4424 白虎开口 / B4428 明细口径）。后果：
 *   ① TTL（10 分钟）内同坐标同 DEM 命中**旧判据**报告 ⇒ "改了没效果"（B3387 同款）；
 *   ② **连自己的测量都会被污染**（B4427 的分数采集可能混了旧条目）。
 *
 * 处置：升到 `2026-11-13-40`（注释逐条写明这 7 批改了什么）+ 新闸门
 * `scripts/audit_cache_version_bump.mjs`（`npm run audit:cache-bump`）：以"最后一次 bump 提交"为基线，
 * 列出之后改过判据文件、**却没同时改缓存文件**的提交，超过基线即失败。
 *
 * 判据：
 *  ① 版本号已升级，且注释点名了这 7 批（否则下一个人不知道为什么升）；
 *  ② 闸门实跑通过（drift 0）；
 *  ③ **反证** `--selftest-drift` 必须 exit 1 并点名（证明判据有鉴别力）；
 *  ④ 判据用 `-G` 而非 `-S`（升版本只改值不改次数，`-S` 会回退到很久以前 → 63 个假漂移）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const CACHE = fs.readFileSync('server/fengshui_cache.ts', 'utf8');
const SCRIPT = fs.readFileSync('scripts/audit_cache_version_bump.mjs', 'utf8');
const version = /FS_ENGINE_CACHE_VERSION = '([^']+)'/.exec(CACHE)?.[1];
const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8'));

describe('B4432 缓存版本 bump 机制', () => {
  it('① 版本已升级且注释点名 7 批', () => {
    /**
     * B4434 按能力迁移：**不钉死具体版本号**（每 bump 一次就红 = 噪音），改钉"版本存在 + 仍是 2026-11 之后 +
     * 注释点名那 7 批"。版本号本身由 `b418` 的字面量锁盯着（那道锁要求显式改）。
     */
    // B5593：日期前缀只要求「YYYY-MM-DD-N」，不再钉死 2026-11（跨月就假红）
    expect(CACHE).toMatch(/FS_ENGINE_CACHE_VERSION = '\d{4}-\d{2}-\d{2}-\d+'/);
    for (const b of ['B4409', 'B4410', 'B4412', 'B4419', 'B4423', 'B4424', 'B4428']) {
      expect(CACHE, `注释缺 ${b}`).toContain(b);
    }
  });

  it('② 闸门实跑通过（drift 0）', () => {
    /**
     * B4854 —— 闸门的 `--allow` 必须与 **preflight 同一真源**（B3870 口径：同一不变量只许一份数字）。
     * 从 `preflight_code_hygiene.mjs` 里解析出全部 `--allow <sha>` 传进来，
     * 否则「preflight 绿、本锁红」——两处判据会互相打架。
     */
    const hygiene = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    const allowArgs: string[] = [];
    for (const m of hygiene.matchAll(/--allow',\s*'([0-9a-f]{7,40})'/g)) allowArgs.push('--allow', m[1]);
    const r = spawnSync(process.execPath, ['scripts/audit_cache_version_bump.mjs', '--gate', '--json', ...allowArgs], { encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
    const d = JSON.parse(r.stdout);
    expect(d.version).toMatch(/^\d{4}-\d{2}-\d{2}-\d+$/);
    expect(d.version).toBe(version); // 与源码一致（不钉死具体值）
    expect(d.driftCount).toBe(0);
    expect(d.baselineCommit.length).toBeGreaterThan(5);
  });

  it('③ 反证：--selftest-drift 必须 exit 1 并点名', () => {
    const r = spawnSync(process.execPath, ['scripts/audit_cache_version_bump.mjs', '--selftest-drift'], { encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(`${r.stdout}`).toContain('deadbeef');
    expect(`${r.stdout}`).toContain('漏 bump');
  });

  it('④ 判据用 -G 不用 -S（-S 只认次数变化，升版本抓不到）', () => {
    expect(SCRIPT).toContain("'-G'");
    expect(SCRIPT).not.toMatch(/-SFS_ENGINE_CACHE_VERSION/);
    expect(PKG.scripts['audit:cache-bump']).toContain('audit_cache_version_bump.mjs');
  });
});
