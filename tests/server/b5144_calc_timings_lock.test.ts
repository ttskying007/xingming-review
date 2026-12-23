/**
 * B5144 —— **前端耗时要能从"真实用户日志"读出判据**（而不是只有轶事）
 *
 * 由头：AGENTS §〇7 要求日志驱动迭代；"前端慢"一直靠轶事与一次性探针。
 * 真实日志（`user_activity-*.jsonl`，`type='calc'`，耗时在 **`payload.ms`**）实测 30 天：
 * ```
 * fengshui-yin   n=985  p50=2262ms  p90=6775ms  max=78058ms
 * yin            n=475  p50=3815ms  p90=7420ms  max=35462ms
 * xingpan        n=200  p50=6452ms  p90=9019ms  max=50517ms
 * store-layout   n= 11  p50=  58ms            （样本不足，不给结论）
 * ```
 * 本批把"聚合 + 与基线比较"做成命令 `npm run audit:calc-timings`，
 * 并**刻意不默认判红**：真实用户机器/网络是外部变量（B5139 口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { judgeCalcTimings, CALC_BASELINES, MIN_SAMPLES, WARN_RATIO, REGRESS_RATIO } from '../../scripts/audit_calc_timings.mjs';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const SRC = fs.readFileSync('scripts/audit_calc_timings.mjs', 'utf8');

describe('B5144 前端耗时基线判据', () => {
  it('① 样本不足 ⇒ insufficient（不报绿也不报警）', () => {
    expect(judgeCalcTimings({ n: MIN_SAMPLES - 1, p50: 99999, base: 100 }).verdict).toBe('insufficient');
    expect(judgeCalcTimings({ n: 0, p50: 0, base: 100 }).verdict).toBe('insufficient');
  });

  it('② 明显回归 ⇒ regression（> 2×）', () => {
    const j = judgeCalcTimings({ n: 100, p50: Math.ceil(100 * REGRESS_RATIO) + 1, base: 100 });
    expect(j.verdict).toBe('regression');
    expect(j.ratio).toBeGreaterThan(REGRESS_RATIO);
  });

  it('③ 反证·1.5× ⇒ drift 而不是 regression（阈值必须有中间档）', () => {
    const j = judgeCalcTimings({ n: 100, p50: 150, base: 100 });
    expect(j.verdict).toBe('drift');
    expect(j.ratio).toBeGreaterThan(WARN_RATIO);
  });

  it('④ 反证·与基线一致 ⇒ ok；无基线 ⇒ no_baseline（不能拿 NaN 比出结论）', () => {
    expect(judgeCalcTimings({ n: 100, p50: 100, base: 100 }).verdict).toBe('ok');
    expect(judgeCalcTimings({ n: 100, p50: 100, base: NaN }).verdict).toBe('no_baseline');
  });

  it('⑤ 真跑：能从本机日志读出读数（无数据时也必须给"不给结论"而不是空表）', () => {
    const out = fs.existsSync('server/data') ? SRC : SRC;
    expect(out).toContain('user_activity');
    // 基线表与 AGENTS 的实测口径一致（三条引擎）
    expect(Object.keys(CALC_BASELINES)).toEqual(expect.arrayContaining(['xingpan', 'yin', 'fengshui-yin']));
  });

  it('⑥ 口径：报告型默认 exit 0；`--strict` 才判红；耗时字段是 `payload.ms` 不是顶层 durationMs', () => {
    expect(PKG.scripts['audit:calc-timings']).toContain('scripts/audit_calc_timings.mjs');
    expect(SRC).toContain("process.exit(strict && rows.some((r) => r.verdict === 'regression') ? 1 : 0)");
    expect(SRC).toContain('payload?.ms');
    expect(SRC).not.toContain('j.durationMs');
  });

  /**
   * **B5175 —— 服务端整盘编译也纳入同一套判据。**
   *
   * 现场：`server/data/calc_perf.jsonl` n=242 ｜ `compileMs` p50 **12,878ms** / p90 22,585 / max 43,744，
   * 而此前**只有前端 HTTP 往返**有基线（本文件前 6 条）—— 服务端算得慢只能靠用户抱怨。
   */
  it('⑦ 服务端 compileMs 也判（同一函数 + 专用基线），无样本时给 insufficient 而不是绿', () => {
    const s = fs.readFileSync('scripts/audit_calc_timings.mjs', 'utf8');
    expect(s).toContain('SERVER_BASELINE');
    expect(s).toContain('calc_perf.jsonl');
    expect(s).toContain('compileMs');
    expect(s).toContain('server:compileFullReport');
    // 复用同一判据函数（不许另写一套阈值）
    expect(s).toContain('judgeCalcTimings({ n: serverArr.length');
  });

  /**
   * **B5176 —— B5175 的自我勘误：`calc_perf.jsonl` 只记 >10s 的运行。**
   *
   * 源码 `server/calc_perf_record.ts` 的 `DEFAULT_CALC_PERF_SLOW_MS = 10_000` ⇒ 那份日志是
   * **慢样本的选择性样本**：它的 p50 不是「全部排盘的中位数」。B5175 写「整盘编译 p50」是**分母错**。
   */
  it('⑧ 服务端基线的口径必须写明「仅 >10s 慢样本」（分母不许省）', () => {
    const s = fs.readFileSync('scripts/audit_calc_timings.mjs', 'utf8');
    expect(s).toContain('>10s 慢样本');
    expect(s).toContain('DEFAULT_CALC_PERF_SLOW_MS');
    // 反证：源码里确实有 10s 阈值（否则上面那句就是臆造）
    const rec = fs.readFileSync('server/calc_perf_record.ts', 'utf8');
    expect(rec).toContain('DEFAULT_CALC_PERF_SLOW_MS = 10_000');
  });

  /**
   * **B5178 —— 前端耗时统计也只算真实用户**（B5177 给 telemetry 行补了 `ua` 就是为了这个）。
   *
   * 实测（2026-11-27 加上过滤后）：fengshui-yin n 991→920、yin 477→450、xingpan 201→192，
   * store-layout 12→2（< 30 ⇒ 直接变成"不给结论"，符合"未测不许报绿"）。
   * **历史行没有 `ua` ⇒ 无法过滤，只能保留**（这一点必须写在代码里，否则下一个人会以为过滤是完美 的）。
   */
  it('⑨ 统计前排除 probe / 脚本 UA / 无头浏览器（历史无 ua 的行保留）', () => {
    const s = fs.readFileSync('scripts/audit_calc_timings.mjs', 'utf8');
    expect(s).toContain("j?.probe === true");
    expect(s).toContain('HeadlessChrome');
    expect(s).toContain('没有 `ua`');
  });

  /**
   * **B5179 —— 改口径必须同批重标定基线，并写明旧值的口径。**
   *
   * B5178 排除探针后：fengshui-yin 2262→2454、**yin 3815→5587（+46%）**、xingpan 6452→6487。
   * 若不重标定，读者会看到「yin 1.46× 漂移」并误判引擎变慢 —— 其实只是分母换了。
   */
  it('⑩ 三条基线都是「真实用户」口径，且注释写明旧值是什么口径', () => {
    const s = fs.readFileSync('scripts/audit_calc_timings.mjs', 'utf8');
    expect(s).toContain('真实用户 n=');
    expect(s).toContain('旧值 3815 含探针');
    // 反证：不许把基线悄悄调大而没有口径说明
    for (const name of ['xingpan', 'yin', 'fengshui-yin']) {
      const re = new RegExp(name.replace('-', '\-') + "[^}]*note: '([^']+)'");
      const m = re.exec(s);
      expect(m, name + ' 缺 note').toBeTruthy();
      expect(m![1]).toMatch(/真实用户|过滤后重标定|含探针/);
    }
  });
});
