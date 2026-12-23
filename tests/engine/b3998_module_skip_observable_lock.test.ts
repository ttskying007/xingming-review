/**
 * B3998 — 模块跳过必须**可观测**（报告里带原因），且负偏移流年干支要正模
 *
 * 两个发现（都由“边界生辰端到端”暴露）：
 * 1. `solarToLunarAccurate` 有 1857-01-26 ~ 2100 的表范围；越界抛 RangeError，
 *    而紫微/邵子/六爻 runner 只 `logger.warn` 就跳过 ⇒ 报告里只表现为“板块缺失”，看不出原因
 *    （B3557「数据没丢必须包含用户看得见」同族）。
 * 2. 邵子流年干支用 `(a + yearOffset) % 10`：流年早于出生年时结果为**负** ⇒ `TIANGAN[-1]` 是 undefined；
 *    B3969 把“太玄数缺表”改成抛错后，这个负索引会让整个邵子模块被打成跳过（2100-12-31 实测）。
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';

/**
 * B4078 — **文件级超时**：本文件两次 `compileFullReport`（全模块端到端）单跑就要
 * 24.4s + 9.0s；分片并行时 CPU 争抢会撞 60s 全局上限 ⇒ **假红**（B3487 已踩过同类：
 * "更重的文件用文件级 `vi.setConfig({ testTimeout })`"）。串行全跑时它一直是绿的。
 */
vi.setConfig({ testTimeout: 180000 });
import { compileFullReport } from '../../src/engine/processor';

const SZ = fs.readFileSync('src/engine/shaozi/shaozi_engine.ts', 'utf8');
const PROC = fs.readFileSync('src/engine/processor.ts', 'utf8');
const ZW = fs.readFileSync('src/engine/runners/ziwei_runner.ts', 'utf8');

describe('B3998 模块跳过可观测 + 负偏移正模', () => {
  it('锁1：流年干支索引必须正模（两处），不再可能出现负索引', () => {
    // 4 处正模形态：((( … ) % 10) + 10) % 10
    expect(SZ).toContain('(((birthYearGanIdx + yearOffset) % 10) + 10) % 10');
    expect(SZ).toContain('(((birthYearZhiIdx + yearOffset) % 12) + 12) % 12');
    expect(SZ).toMatch(/\(\(\(\(birthData\.yearGan \? TIANGAN\.indexOf/);
    // 反证：裸 `% 10` 的旧写法不得回流
    expect(SZ).not.toContain('const liunianGanIdx = (birthYearGanIdx + yearOffset) % 10;');
  });

  it('锁2（行为）：农历表外 1857-01-01 ⇒ 三模块跳过且**带原因**；表内孕盘不跳过', () => {
    const bad: any = compileFullReport('1857-01-01 00:05:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const skips = bad.moduleSkips ?? [];
    const mods = skips.map((s: { module: string }) => s.module).sort();
    expect(mods).toEqual(['六爻', '紫微斗数', '邵子神数'].sort());
    for (const s of skips) expect(String(s.reason).length).toBeGreaterThan(10);
    expect(skips.every((s: { reason: string }) => /1857|农历|表/.test(s.reason))).toBe(true);

    const ok: any = compileFullReport('1857-02-01 12:00:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');
    expect(ok.moduleSkips ?? []).toEqual([]);
    expect(ok.ziweiChart).toBeTruthy();
  });

  it('锁3（行为）：2100-12-31 边界不再丢邵子（负偏移回归）', () => {
    const r: any = compileFullReport('2100-12-31 23:30:00', 113.3, 23.1, { useTrueSolarTime: true }, 'Asia/Shanghai', '女');
    expect(r.shaoziResult).toBeTruthy();
    expect((r.moduleSkips ?? []).map((s: { module: string }) => s.module)).not.toContain('邵子神数');
  });

  it('锁4：跳过原因由 runner 回传（不是只在日志里）', () => {
    expect(ZW).toContain('ziweiSkippedReason = String');
    /**
     * B4226 迁移（**锁能力不锁字面量**）：条目的类型从 `{module, reason}` 扩成
     * `{module, reason, cause}`（cause 决定"这份报告能不能进缓存"）。判据不变 ——
     * moduleSkips 仍然是"引擎侧回传、报告层汇总"的数组。
     */
    expect(PROC).toMatch(/const moduleSkips: \{ module: string; reason: string; cause: .+ \}\[\] = \[\];/);
    expect(PROC).toContain('Object.assign(report, { moduleSkips })');
  });
});
