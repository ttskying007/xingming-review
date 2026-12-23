/**
 * B960 永久测试：紫微闰月策略**全链一致**（本命 ⇔ 大限/流年/流月）
 *
 * 审计（B913 遗留：策略只在主链生效，未验证全链）：
 *   - `LEAP_MONTH_STRATEGIES` 三策略：`split`（中州派：闰月 1-15 归本月、16-30 归下月）、
 *     `next`（三合派/通行本《全书》「凡有闰月具要依此为例」：**整月归下月**）、
 *     `solar_term`（飞星派梁若瑜：1-15 用当月、16-30 用下月，B913 勘正为 15 日界）。
 *   - 本命链经 `adjustLeapMonth(month, day, isLeap, strategy)` ✓（`ziwei_engine`）。
 *   - 但 `ziwei_runner` 的**多层飞星四化（流月）**与**流运推算（流月）**两处**硬编码**
 *     「闰月 day > 15 则 month+1」（即 split/solar_term 口径）→ **`next` 策略用户流月错月** ✗
 *     （整月应归下月，而实现只在 16 日后才 +1）。
 *   - 且 `ZiweiChart` **未记录**生效策略 → 下游无法与主链对齐（同 B951 之于 `siyuAlgorithm`）。
 *
 * 修复：① `ZiweiChart` 增 `leapMonthStrategy?` 并在构造时写入生效策略；② runner 两处改用
 * `adjustLeapMonth(..., ziweiChart.leapMonthStrategy ?? modeConfig.leapMonthStrategy ?? 'split')`。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { adjustLeapMonth, LEAP_MONTH_STRATEGIES } from '../../src/engine/ziwei/ziwei_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B960 adjustLeapMonth 三策略语义', () => {
  it('非闰月一律不调整', () => {
    for (const s of ['split', 'next', 'solar_term'] as const) {
      expect(adjustLeapMonth(4, 20, false, s)).toBe(4);
    }
  });

  it('next：闰月整月归下月（与日期无关）——古籍「凡有闰月具要依此为例」', () => {
    for (const day of [1, 10, 15, 16, 25, 30]) {
      expect(adjustLeapMonth(4, day, true, 'next'), `day=${day}`).toBe(5);
    }
  });

  it('split / solar_term：15 日界（≤15 归本月，>15 归下月）', () => {
    for (const s of ['split', 'solar_term'] as const) {
      expect(adjustLeapMonth(4, 15, true, s), `${s} day=15`).toBe(4);
      expect(adjustLeapMonth(4, 16, true, s), `${s} day=16`).toBe(5);
      expect(adjustLeapMonth(4, 1, true, s), `${s} day=1`).toBe(4);
    }
  });

  it('三策略在闰月 16 日时 next 与其余两策略分歧（正是 runner 原硬编码会漏判的场景）', () => {
    expect(adjustLeapMonth(4, 16, true, 'next')).toBe(5);
    expect(adjustLeapMonth(4, 16, true, 'split')).toBe(5);
    // 分歧场景在 1-15 日：next 归下月，split/solar_term 归本月
    expect(adjustLeapMonth(4, 10, true, 'next')).toBe(5);
    expect(adjustLeapMonth(4, 10, true, 'split')).toBe(4);
  });

  it('策略表三条齐备且描述含派别与古籍依据', () => {
    expect(Object.keys(LEAP_MONTH_STRATEGIES).sort()).toEqual(['next', 'solar_term', 'split']);
    expect(LEAP_MONTH_STRATEGIES.next.description).toContain('紫微斗数全书');
    expect(LEAP_MONTH_STRATEGIES.split.description).toContain('中州派');
    expect(LEAP_MONTH_STRATEGIES.solar_term.description).toContain('飞梁'.replace('飞梁', '飞星'));
  });
});

describe('B960 全链一致性（源码锁 + 图表记录）', () => {
  it('ZiweiChart 记录生效策略并在构造时写入', () => {
    const s = read('src/engine/ziwei/ziwei_engine.ts');
    expect(s).toContain('leapMonthStrategy?: LeapMonthConfig["strategy"];');
    expect(s).toContain('leapMonthStrategy: leapStrategy,');
  });

  it('runner 两处流月均经 adjustLeapMonth（无硬编码 15 日规则残留）', () => {
    const s = read('src/engine/runners/ziwei_runner.ts');
    expect(s).toContain('import { adjustLeapMonth }');
    expect((s.match(/adjustLeapMonth\(/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(s).not.toContain('day > 15 ?');
    expect(s).not.toContain('isLeap && lunarNowMs.day > 15');
  });

  it('runner 回退链与主链一致（图表 → mode 配置 → split）', () => {
    const s = read('src/engine/runners/ziwei_runner.ts');
    expect(s).toContain('ziweiChart.leapMonthStrategy ?? modeConfig.leapMonthStrategy ?? "split"');
    const eng = read('src/engine/ziwei/ziwei_engine.ts');
    expect(eng).toContain('data.leapMonthStrategy ?? modeConfig.leapMonthStrategy ?? "split"');
  });
});
