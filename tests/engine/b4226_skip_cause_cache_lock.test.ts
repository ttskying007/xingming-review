/**
 * B4226 — 瞬时失败的聚合报告**不许进缓存**（B4222 的镜像面）
 *
 * ## 起点
 * `moduleSkips`（B3998）的三个来源（紫微/邵子/六爻）**全部在 `catch` 里产生**：
 * | 类别 | 例子 | 重算有用吗 |
 * |---|---|---|
 * | 表缺项 / 参数非法（确定性） | `年支「X」不在十二支表内`、`六十四卦表缺少卦名` | 没用（下次一样） |
 * | 引擎异常（瞬时/未知） | `Cannot read properties of undefined` | **可能有用** |
 * 而聚合报告被缓存（`/api/calculate`）⇒ 瞬时失败只要发生一次，
 * **缺板块的报告就会被反复命中**，用户点"重新分析"也拿不到完整结果。
 *
 * ## 处置（保守）
 * `classifySkipCause()` **只把明确的表/参数问题判为确定性**，其余（含空原因、未知）一律当瞬时
 * ⇒ 不入缓存。方向明确：错在"多算几次"，不在"悄悄留下坏报告"。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { classifySkipCause, shouldCacheAggregateReport } from '../../src/engine/common/skip_cause.ts';

const SERVER = readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
const PROCESSOR = readFileSync(new URL('../../src/engine/processor.ts', import.meta.url), 'utf8');

describe('B4226 锁1：原因分类（保守方向）', () => {
  it('表缺项 / 参数非法 ⇒ table-gap（确定性，缓存无妨）', () => {
    const cases = [
      '紫微排盘失败：年支「X」不在十二支表内',
      '紫微排盘失败：纳音「Y」不在五行局表内',
      '六十四卦表缺少卦名: 乾为天',
      '爻码→卦名解析失败：CODE_TO_TRIGRAM 表不完整',
      '本命数 999 超出辟卦表范围(181~930)',
      '数字起卦失败：x 必须是正整数（收到 1.5）',
      '数字起卦失败：south索引 9 不在先天八卦数 1-8 内',
      // B4226b：**真实**农历表越界文案（2026-11-10 实测 /api/calculate 的 moduleSkips）
      'solarToLunarAccurate: 公历 1857-1-1 早于查表基准 1857-01-26（数据表 1857-2100），不支持农历转换',
    ];
    for (const c of cases) expect(classifySkipCause(c), c).toBe('table-gap');
  });

  it('引擎异常 / 空原因 / 未知文案 ⇒ engine-error（瞬时，不许缓存）', () => {
    const cases = [
      'TypeError: Cannot read properties of undefined',
      'Maximum call stack size exceeded',
      'Out of memory',
      '完全没见过的文案（既不是表缺项也不是超范围）',
      '',
      null,
      undefined,
    ];
    for (const c of cases) expect(classifySkipCause(c as string), String(c)).toBe('engine-error');
  });
});

describe('B4226 锁2：缓存闸门', () => {
  it('没有 skip ⇒ 必须缓存（反证：否则修 bug 变成"把缓存关掉"）', () => {
    expect(shouldCacheAggregateReport({}).cache).toBe(true);
    expect(shouldCacheAggregateReport({ moduleSkips: [] }).cache).toBe(true);
    expect(shouldCacheAggregateReport(null).cache).toBe(true);
  });

  it('只有表缺项 ⇒ 缓存（否则越界生辰每次都要全量重算）', () => {
    const r = shouldCacheAggregateReport({ moduleSkips: [
      { module: '紫微斗数', reason: '年支「X」不在十二支表内', cause: 'table-gap' },
    ] });
    expect(r.cache).toBe(true);
    expect(r.reason).toContain('确定性失败可缓存');
  });

  it('任一条瞬时 ⇒ 不缓存，且原因里点名（便于排查"为什么每次都重算"）', () => {
    const r = shouldCacheAggregateReport({ moduleSkips: [
      { module: '紫微斗数', reason: '年支「X」不在十二支表内', cause: 'table-gap' },
      { module: '六爻', reason: 'Cannot read properties of undefined', cause: 'engine-error' },
    ] });
    expect(r.cache).toBe(false);
    expect(r.reason).toContain('瞬时');
    expect(r.reason).toContain('六爻');
  });

  it('没有 cause 字段的旧报告 ⇒ 按文案现分类（不能因为缺字段就当成正常）', () => {
    const r = shouldCacheAggregateReport({ moduleSkips: [{ module: '邵子神数', reason: 'boom: unexpected' }] });
    expect(r.cache).toBe(false);
    const ok = shouldCacheAggregateReport({ moduleSkips: [{ module: '邵子神数', reason: '纳音「Z」不在五行局表内' }] });
    expect(ok.cache).toBe(true);
  });
});

describe('B4226 锁3：接线（处理器打 cause、服务端过闸门）', () => {
  it('processor 用静态 import（ESM/vitest 下 require 会静默失效，B4025）', () => {
    expect(PROCESSOR).toContain('import { classifySkipCause } from "./common/skip_cause.ts";');
    expect(PROCESSOR).not.toContain("require('./common/skip_cause')");
  });

  it('三条 skip 都带上 cause', () => {
    const hits = PROCESSOR.match(/cause: classifySkipCause\(/g) ?? [];
    expect(hits.length).toBe(3);
  });

  it('/api/calculate 写缓存必须过闸门，拒绝留痕', () => {
    expect(SERVER).toContain("import { shouldCacheAggregateReport } from './src/engine/common/skip_cause.ts';");
    const gateIdx = SERVER.indexOf('const cacheGate = shouldCacheAggregateReport(out);');
    const setIdx = SERVER.indexOf('setCache(cacheKey, { bodies:', gateIdx);
    expect(gateIdx).toBeGreaterThan(-1);
    expect(setIdx).toBeGreaterThan(gateIdx);
    expect(SERVER.slice(gateIdx, setIdx)).toContain('if (cacheGate.cache)');
    expect(SERVER).toContain('报告不入缓存');
  });
});
