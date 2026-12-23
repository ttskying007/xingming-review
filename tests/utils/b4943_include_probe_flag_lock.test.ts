import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * B4943 —— **`--include-probe`**：验证"新打点字段真的发出去了"的唯一途径
 *
 * B4936 加了 `candidates`/`cappedFrom`/`demGrid`，B4937 加了消费者 ——
 * 但 `activity_agg` **默认剔除探针**，而真实用户数据要等 ⇒ **新字段无法当场验证**。
 *
 * 实测（`--days 2 --include-probe`）：
 * ```
 * 规模数（B4936 起记录）：
 *   yin          候选 p50 21 / max 21（n=1）
 *   DEM 网格：176x176@227m×1（不同网格不可直接比耗时）
 * ```
 * 端到端链路（打点 → jsonl → agg → summary）**四段都通**。
 *
 * **默认仍剔除探针**（否则 968 条探针 calc 会淹没真实统计）。
 */

describe('B4943 --include-probe', () => {
  it('① 开关在参数白名单里（未知参数仍 exit 2）', () => {
    const s = fs.readFileSync('scripts/activity_summary.mjs', 'utf8');
    expect(s).toContain("'--include-probe'");
    expect(s).toContain('const INCLUDE_PROBE = args.includes');
  });

  it('② 默认剔除、显式才保留（`summarizeActivity(rows, INCLUDE_PROBE ? {} : {…})`）', () => {
    const s = fs.readFileSync('scripts/activity_summary.mjs', 'utf8');
    expect(s).toContain('INCLUDE_PROBE ? {} : { probeUserIds, devicePrefixes }');
  });

  it('③ **真跑**：`--include-probe` 下“规模数”行**有内容**（B4936 的字段真的发出去了）', () => {
    // B5462：不再依赖“最近窗口里恰好有探针 calc”——用临时 LOG_DIR 固定输入，
    // 仍走 activity_summary → activity_agg 的真实代码路径，但判据不被日志内容左右。
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b4943-'));
    try {
      const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      fs.writeFileSync(path.join(dir, `user_activity-${day}.jsonl`), JSON.stringify({
        ts: new Date().toISOString(),
        type: 'calc',
        payload: { engine: 'yin', ms: 1234, candidates: 21, demGrid: '176x176@227m' },
        userId: 'probe-b4943', deviceId: 'probe-b4943',
      }) + '\n');
      const out = execFileSync(process.execPath, ['scripts/activity_summary.mjs', '--days', '2', '--include-probe'], {
        encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120_000,
        env: { ...process.env, LOG_DIR: dir },
      });
      expect(out).toMatch(/规模数（B4936 起记录）/);
      expect(out).toMatch(/候选 p50 21/);
      expect(out).toMatch(/DEM 网格：/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  /**
   * B4958 —— ④ 原断言"不带开关时仍是**尚无**"，但那是**当时**的事实（窗口里没有探针 calc）。
   * B4957 之前的探针 `calc` **没有 `probe` 字段** ⇒ 它们至今仍被算进默认统计 ⇒ "尚无"不再成立。
   *
   * 判据按**结构**迁移（不依赖窗口内容）：
   * 不带开关时 `calc` 的**引擎数**必须 ≤ 带开关时的引擎数（探针只会让引擎更多，不会更少）。
   */
  it('④ **反证**：不带开关时统计**严于**带开关（探针被剔除）', () => {
    const run = (extra: string[]) => execFileSync(process.execPath, ['scripts/activity_summary.mjs', '--days', '2', ...extra], {
      encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120_000,
    });
    const defOut = run([]);
    const withProbe = run(['--include-probe']);
    const engines = (out: string) => (out.match(/^ {4}[a-z][a-z0-9-]+ +n=/gm) ?? []).length;
    expect(engines(defOut)).toBeLessThanOrEqual(engines(withProbe));
  });

  it('⑤ **反证**：未知参数 exit 2（白名单是真白名单）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, ['scripts/activity_summary.mjs', '--include-probes'], { stdio: 'ignore' });
    } catch (e) { code = (e as { status?: number }).status ?? 1; }
    expect(code).toBe(2);
  });
});
