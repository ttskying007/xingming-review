/**
 * B5065 —— 保留策略闸门是**时间炸弹**：7 天不构建 `preflight --skip-build` 必红
 *
 * 现场（2026-11-25 09:5x，**没有任何代码改动**）：
 * ```
 * ✗ 发布物体积（保留策略 --check） 失败（8s）
 * [assets-prune] 干跑：338 个文件 59.5MB → 可淘汰 8 个 1.6MB
 * [assets-prune] 淘汰原因：{"age":8}
 * ```
 * 而 preflight 里那行注释写的是「有可淘汰项说明有人在 build_all 之外重建过」——**理由是错的**：
 * 这 8 个文件是 11-18 02:07 一次**正常**构建的产物，被 11-24 23:50 的构建按「保留 7 天」留下
 * （当时 6.3 天），到现在自然过期。⇒ **任何人只要 7 天不构建，preflight 必红**，
 * 且失败文案长得像"构建产物坏了"（读数八条 #4：该维护 ≠ 门禁失败）。
 *
 * 修法：`--check` 只判**策略被违反**（同名份数 / 字节上限 / 级联淘汰 —— 正是 B3841 立项时要防的
 * 33 份 worker × 4MB、dist 815MB）；**只有年龄原因**的过期残留只算警告（构建期会自动清），
 * 但要保留兜底：过期残留字节 ≥ `ASSET_RETAIN_CHECK_MAX_MB`（默认 50MB）仍失败。
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { classifyRetentionCheck, DEFAULT_RETENTION_CHECK_MAX_MB } from '../../scripts/lib/asset_retention.mjs';

const MB = 1048576;
const DAY = 86400000;
/** B5576：本测试 spawn 的闸门证据进临时目录（不再改写 docs/evidence）。 */
const EVID_TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'b5065-evidence-'));

/** 跑 `prune_retained_assets.mjs --check` 并回 `{status, out, err}`（**不 pipe** —— pipe 会吃掉退出码） */
function runCheck(env: Record<string, string> = {}) {
  const r = spawnSync(process.execPath, ['scripts/prune_retained_assets.mjs', '--check'], {
    cwd: process.cwd(),
    env: { ...process.env, XMSY_EVIDENCE_DIR: EVID_TMP, ...env },   // B5576：证据不写仓库
    encoding: 'utf8',
  });
  return { status: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}

function makeDist(files: { name: string; ageDays: number; size?: number }[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b5065-'));
  const assets = path.join(dir, 'assets');
  fs.mkdirSync(assets, { recursive: true });
  for (const f of files) {
    const p = path.join(assets, f.name);
    fs.writeFileSync(p, 'x'.repeat(f.size ?? 16));
    if (f.ageDays > 0) {
      const t = (Date.now() - f.ageDays * DAY) / 1000;
      fs.utimesSync(p, t, t);
    }
  }
  return dir;
}

describe('B5065 保留策略 --check 不得把"该维护了"报成"门禁失败"', () => {
  it('锁1：纯判据四态（ok / warn / fail×2）+ 默认阈值常量', () => {
    expect(DEFAULT_RETENTION_CHECK_MAX_MB).toBe(50);
    expect(classifyRetentionCheck({ drop: [] }, 0).level).toBe('ok');
    // 只有年龄原因（小字节）⇒ 警告
    expect(classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'age' }] }, 1.6 * MB).level).toBe('warn');
    // 策略被违反 ⇒ 失败
    expect(classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'per_base' }] }, 4 * MB).level).toBe('fail');
    // 年龄原因但字节超检查预算 ⇒ 失败（兜底）
    expect(classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'age' }] }, 60 * MB).level).toBe('fail');
  });

  it('锁2：策略违反的三种原因（per_base / bytes / cascade）一律 fail，绝不因"只有 age 才重要"而放过', () => {
    for (const reason of ['per_base', 'bytes', 'cascade']) {
      const v = classifyRetentionCheck({ drop: [{ name: 'x-XXXXXXXX.js', reason }] }, 1 * MB);
      expect(v.level, reason).toBe('fail');
      expect(v.violations).toContain(reason);
      expect(v.message).toContain(reason);
    }
  });

  it('锁3：边界与兜底 —— 恰好等于检查上限 fail、小于 warn；NaN/负数/缺 plan 不抛', () => {
    const at = (mb: number) => classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'age' }] }, mb * MB);
    expect(at(50).level).toBe('fail');
    expect(at(49.9).level).toBe('warn');
    expect(classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'age' }] }, Number.NaN).level).toBe('warn');
    expect(classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'age' }] }, -5).level).toBe('warn');
    expect(classifyRetentionCheck(null, 0).level).toBe('ok');
    expect(classifyRetentionCheck(undefined, 0).level).toBe('ok');
    // 自定义阈值优先（含 0/负数 → 回退默认）
    expect(classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'age' }] }, 2 * MB, { checkMaxMb: 1 }).level).toBe('fail');
    expect(classifyRetentionCheck({ drop: [{ name: 'a-AAAAAAAA.js', reason: 'age' }] }, 2 * MB, { checkMaxMb: 0 }).level).toBe('warn');
  });

  it('锁4：真跑三态 —— 只过期 ⇒ exit 0（⚠ 警告）；压阈值 ⇒ exit 1；同名份数超限 ⇒ exit 1', () => {
    // ① 只有年龄原因（两份不同 base，均 10 天前）⇒ 构建期会自动清 ⇒ 不阻断
    const dAge = makeDist([
      { name: 'panel-AAAAAAA1.js', ageDays: 10 },
      { name: 'panel-BBBBBBB2.js', ageDays: 10 },
    ]);
    // ② 同一份产物：把检查字节上限压到 0.001MB（≈1KB）而文件 4KB ⇒ 必失败（证明兜底真的在用）
    const dSmall = makeDist([{ name: 'panel-AAAAAAA1.js', ageDays: 10, size: 4096 }]);
    // ③ 同名份数超限（两份同 base、**新鲜** mtime ⇒ 只有 per_base 一条原因）
    const dPerBase = makeDist([
      { name: 'panel-AAAAAAA1.js', ageDays: 0 },
      { name: 'panel-BBBBBBB2.js', ageDays: 0 },
      { name: 'panel-CCCCCCC3.js', ageDays: 0 },
    ]);
    try {
      const ok = runCheck({ DIST_DIR: dAge });
      expect(ok.status, ok.err).toBe(0);
      expect(ok.err).toContain('⚠ 过期残留 2 个');
      expect(ok.err).toContain('不影响门禁');

      const blocked = runCheck({ DIST_DIR: dSmall, ASSET_RETAIN_CHECK_MAX_MB: '0.001' });
      expect(blocked.status).toBe(1);
      expect(blocked.err).toContain('≥ 检查上限 0.001MB');

      const perBase = runCheck({ DIST_DIR: dPerBase, ASSET_RETAIN_MAX_PER_BASE: '1' });
      expect(perBase.status).toBe(1);
      expect(perBase.err).toContain('保留策略被违反');
      expect(perBase.err).toContain('per_base');
    } finally {
      for (const d of [dAge, dSmall, dPerBase]) fs.rmSync(d, { recursive: true, force: true });
    }
  });

  it('锁5：接线 —— CLI 用的是这个纯判据；preflight 的旧理由（"有人在 build_all 之外重建过"）不再是唯一解释', () => {
    const cli = fs.readFileSync('scripts/prune_retained_assets.mjs', 'utf8');
    expect(cli).toContain('import { planRetention, assetBaseName, collectAssetRefs, classifyRetentionCheck }');
    expect(cli).toContain('const checkVerdict = classifyRetentionCheck(plan, dropBytes, {');
    expect(cli).toContain('ASSET_RETAIN_CHECK_MAX_MB');
    expect(cli).toContain("checkVerdict.level === 'fail'");
    expect(cli).toContain("checkVerdict.level === 'warn'");
    // 旧写法（任何 drop 都 exit 1）不许复活
    expect(cli).not.toContain('if (CHECK && plan.drop.length > 0)');

    const pre = fs.readFileSync('scripts/preflight.mjs', 'utf8');
    expect(pre).toContain('B5065');
    expect(pre).toContain('7 天不构建 preflight 必红');
  });

  it('锁6（反证）：把 "age" 也当违反 ⇒ 现在这份 dist 的 8 个过期残留必被判失败', () => {
    // 直接模拟"旧判据"（drop 非空即失败）与"新判据"的差：真实 dist 上 age-only 必须是 warn 而不是 fail
    const r = runCheck({});
    expect(r.status, r.err).toBe(0);
    expect(r.out).toContain('可淘汰');
    // 旧判据（drop>0 即 exit 1）会让上面这句伴随 status 1 —— 反证新判据确实区分了 age 与违反
    const legacyWouldFail = /可淘汰 (\d+) 个/.exec(r.out) !== null;
    expect(legacyWouldFail).toBe(true);
    expect(r.status).toBe(0);
  });

  /**
   * 同族第二处（B5065b）：**`disk_low` 的提示指向一个"什么也不做"的工具**，且它把主机条件当代码门禁。
   *   · 原提示：`npm run trim:history-full` —— 本机实测 `rowsTrimmed: 0`（25 行 / 每用户 ≤3 条）⇒ 死路；
   *   · 原语义：`<500MB` 判 **FAIL**，而本机 free 在 450–570MB 波动 ⇒ 同一份代码 preflight 红绿交替；
   *     且与 B5064 的构建闸门（<400 硬阻断）口径不一致。
   */
  it('锁7：`disk_low` 拆两档（<500 WARN / <200 FAIL）且提示必须是真能做的动作', () => {
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    // 两档阈值：默认 500 / 200，都可 env 覆盖
    expect(patrol).toContain("diskFreeMb: Number(process.env.PATROL_DISK_FREE_MB || 500)");
    expect(patrol).toContain("diskCriticalMb: Number(process.env.PATROL_DISK_CRITICAL_MB || 200)");
    // 档位：低档 warn、严重档 fail（用正则，不钉缩进/换行 —— B4846 口径：钉结构不钉空白）
    expect(patrol).toMatch(/add\(\s*'warn',\s*'disk_low'/);
    expect(patrol).toMatch(/add\(\s*'fail',\s*'disk_critical'/);
    // 旧写法（<500 直接 fail 且提示只有一个 no-op 工具）不许复活
    expect(patrol).not.toContain("add('fail', 'disk_low'");
    expect(patrol).not.toContain("'npm run trim:history-full')");
    // 提示必须列出真实可做的动作（审计 / 两个 prune / 源码映射）
    for (const action of [
      'node scripts/audit_disk_usage.mjs',
      'node scripts/prune_retained_assets.mjs --apply',
      'node scripts/prune_tmp_artifacts.mjs --apply',
      'dist/*.map',
    ]) {
      expect(patrol, action).toContain(action);
    }
    // 并且必须说明 trim:history-full 的适用面（“只有超量时有效”）
    expect(patrol).toContain('只对“历史库 resultFull 超量”有效');
  });

  /**
   * 同段第三处：**重文件的 testTimeout 低于自身工作量 ⇒ 全量跑必红**（看似偶发，实则阈值错）。
   * 实测 `b4884` ① 单跑 61.95s，而 vitest 默认 60s（B4931/B4429 同族）。
   */
  it('锁8：重文件必须有**文件级** testTimeout（describe 第三参本版本不生效）', () => {
    const src = fs.readFileSync('tests/server/b4884_baseline_numbers_dated_lock.test.ts', 'utf8');
    expect(src).toContain('vi.setConfig({ testTimeout:');
    expect(src).toContain('import { describe, expect, it, vi } from \'vitest\';');
  });
});
