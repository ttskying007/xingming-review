/**
 * B913 永久测试：紫微闰月策略（adjustLeapMonth）守门锁 + 语料锚定
 *
 * 背景：`adjustLeapMonth`（紫微三派闰月处理）原为模块内函数、零专属测试覆盖。
 * 本批次补锁并勘正注释（B913）。
 *
 * 语料锚（本轮取证）：
 * ①《紫微斗数全书》安星法第一节原文：「又若闰月正月生者要在二月内起安身命，
 *   凡有闰月具要依此为例」——支持三合派/通行本「整月归下月」。
 * ②梁若瑜（飞星派）明文：「閏月的正常排盤，是閏月的 1~15日，使用閏月當月的月令；
 *   如果是閏月的 16~30日，使用閏月下個月的月令」——支持 15 日界（当月/下月）。
 * ③异文（照录不改）：梁若瑜个人实务用 10/20 日界「上旬 1-10 当月令、下旬 21-30
 *   下月令、中旬 11-20 需两盘校对」；本引擎默认采用其公开规范 15 日界。
 *
 * 勘正说明：原 `solar_term` 注释「飞星派：按节气分月（简化处理：视同split策略）」
 * 不准确——梁派非按节气，系按日数 15 日界（行为与 split 同式）。
 */
import { describe, it, expect } from 'vitest';
import { adjustLeapMonth, LEAP_MONTH_STRATEGIES } from '../../src/engine/ziwei/ziwei_engine';
import { readFileSync } from 'node:fs';

describe('B913: 闰月策略行为锁（三派）', () => {
  it('非闰月：任何策略均不调整（原月返回）', () => {
    for (const s of ['split', 'next', 'solar_term'] as const) {
      expect(adjustLeapMonth(6, 1, false, s)).toBe(6);
      expect(adjustLeapMonth(6, 20, false, s)).toBe(6);
    }
  });

  it('split（中州派）：1-15 归上月、16-30 归下月', () => {
    expect(adjustLeapMonth(6, 1, true, 'split')).toBe(6);
    expect(adjustLeapMonth(6, 15, true, 'split')).toBe(6);
    expect(adjustLeapMonth(6, 16, true, 'split')).toBe(7);
    expect(adjustLeapMonth(6, 30, true, 'split')).toBe(7);
  });

  it('next（三合派/全书）：整月归下月（任意日均 +1）', () => {
    expect(adjustLeapMonth(6, 1, true, 'next')).toBe(7);
    expect(adjustLeapMonth(6, 15, true, 'next')).toBe(7);
    expect(adjustLeapMonth(6, 30, true, 'next')).toBe(7);
  });

  it('solar_term（飞星派/梁若瑜）：1-15 当月月令、16-30 下月月令', () => {
    expect(adjustLeapMonth(6, 1, true, 'solar_term')).toBe(6);
    expect(adjustLeapMonth(6, 15, true, 'solar_term')).toBe(6);
    expect(adjustLeapMonth(6, 16, true, 'solar_term')).toBe(7);
    expect(adjustLeapMonth(6, 30, true, 'solar_term')).toBe(7);
  });

  it('默认/未知策略：原月返回（default 分支）', () => {
    expect(adjustLeapMonth(6, 20, true, 'unknown' as any)).toBe(6);
  });

  it('日界精确：15 vs 16 为唯一分界（三派一致处）', () => {
    for (const s of ['split', 'solar_term'] as const) {
      expect(adjustLeapMonth(4, 15, true, s)).toBe(4);
      expect(adjustLeapMonth(4, 16, true, s)).toBe(5);
    }
  });
});

describe('B913: 语料锚与勘正锁', () => {
  it('策略描述含语料锚（全書原文 + 梁若瑜 + 勘正注记）', () => {
    expect(LEAP_MONTH_STRATEGIES.next.description).toContain('二月内起安身命');
    expect(LEAP_MONTH_STRATEGIES.next.description).toContain('紫微斗数全书');
    expect(LEAP_MONTH_STRATEGIES.solar_term.description).toContain('梁若瑜');
    expect(LEAP_MONTH_STRATEGIES.solar_term.description).toContain('勘正');
    expect(LEAP_MONTH_STRATEGIES.solar_term.description).not.toContain('按节气分月');
  });

  it('源码含勘正说明与异文注记（10/20 日界照录不改）', () => {
    const src = readFileSync(new URL('../../src/engine/ziwei/ziwei_engine.ts', import.meta.url), 'utf8');
    expect(src).toContain('B913 勘正');
    expect(src).toContain('非按节气');
    expect(src).toContain('10/20 日界');
    expect(src).toContain('两盘校对');
  });
});