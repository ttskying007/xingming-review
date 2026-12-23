/**
 * B4231 — `/api/calculate` 分段耗时的**可复跑命令**（此前只能手搓探针）
 *
 * ## 起点
 * 1. `server/data/calc_perf.jsonl` **只记 >10s 的运行**（B3747）⇒ 里面的分布是选择性样本，
 *    拿它算"平均每段多久"会系统性偏高（同进程实测 3–4s，文件里全是 10s+）。
 * 2. 要回答"现在慢在哪"，正确姿势是真打几个不同生辰读 `_perf.segments`（B3592：分段来自 worker，
 *    随响应带回）—— 但此前每个会话都手搓一个一次性探针。
 *
 * ## 本批
 * `scripts/audit_calc_segments.mjs` + `npm run audit:calc-segments`：
 * 跑 N 个不同生辰（默认 3，间隔 400ms），聚合每段合计/单次/占比；`--json` 机读；未知参数 exit 2。
 *
 * ## 实测（2026-11-10，本机生产实例）
 * `compileFullReport 总计 3,047ms/次`：`runBazi 901ms(26%)`、`bazi综合报告 804ms(23%)`、
 * `inferAnnualEvents 309ms(9%)`、`百年大运流年批算 180ms(5%)`、`runZiwei 84ms(2%)`。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const SRC = readFileSync(new URL('../../scripts/audit_calc_segments.mjs', import.meta.url), 'utf8');
const PKG = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

describe('B4231 锁：分段聚合工具', () => {
  it('有 npm 入口（没有入口的测量等于不存在）', () => {
    expect(PKG.scripts['audit:calc-segments']).toBe('node scripts/audit_calc_segments.mjs');
  });

  it('未知参数 exit 2（不许静默当"没数据"）', () => {
    expect(SRC).toContain('未知参数');
    expect(SRC).toContain('process.exit(2)');
  });

  it('读的是响应里的 `_perf.segments`（不是 calc_perf.jsonl 的选择性样本）', () => {
    expect(SRC).toContain('_perf?.segments');
    // 只允许在"提醒"句里出现 calc_perf.jsonl；脚本不许把它当数据源读取
    expect(/readFileSync\([^)]*\.jsonl/.test(SRC)).toBe(false);
    // 反面提醒必须写进输出（否则下一个人又会去用那份文件）
    expect(SRC).toContain('只记 >10s 的运行');
  });

  it('命中样本的口径写清楚：segments 来自当初计算，wall 不可比', () => {
    expect(SRC).toContain("cache=hit 的样本：segments 来自当初那次计算");
  });

  it('多生辰 + 间隔（不许同时压满 worker 池）', () => {
    expect(SRC).toContain('CATALOGUE');
    expect(SRC).toContain('await new Promise((r) => setTimeout(r, 400))');
  });
});
