/**
 * B4402 —— 奇门四柱分量只判了"是数值"：`hour:99` / `month:13` / `day:0` 都排出一张盘
 *
 * 实测 `/api/analyze/qimen`（基线 200/29ms）：
 * ```
 * 200  hour:99 ｜ 200  month:13 ｜ 200  day:0 ｜ 400  year:'1990'（这条原有）
 * ```
 * 判据：纯函数逐条 + 接线（`/api/analyze/qimen` 用 `validateQimenParts`）+ 变异扫描覆盖该链。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateQimenParts } from '../../server/birth_input_validation.ts';

const OK = { year: 1990, month: 5, day: 12, hour: 8 };

describe('B4402 奇门四柱分量校验', () => {
  it('① 分量范围：时 0–23 / 月 1–12 / 日 1–31 / 年 1857–2100', () => {
    expect(validateQimenParts({ ...OK, hour: 99 })).toContain('hour 超出范围');
    expect(validateQimenParts({ ...OK, hour: 24 })).toContain('hour 超出范围');
    expect(validateQimenParts({ ...OK, month: 13 })).toContain('month 超出范围');
    expect(validateQimenParts({ ...OK, month: 0 })).toContain('month 超出范围');
    expect(validateQimenParts({ ...OK, day: 0 })).toContain('day 超出范围');
    expect(validateQimenParts({ ...OK, day: 32 })).toContain('day 超出范围');
    expect(validateQimenParts({ ...OK, year: 1800 })).toContain('year 超出范围');
    expect(validateQimenParts({ ...OK, year: 2200 })).toContain('year 超出范围');
  });

  it('② 真实日历：2 月 30 日 / 4 月 31 日拒，闰年 2 月 29 日收', () => {
    expect(validateQimenParts({ ...OK, year: 2023, month: 2, day: 30 })).toContain('没有 30 日');
    expect(validateQimenParts({ ...OK, year: 2023, month: 4, day: 31 })).toContain('没有 31 日');
    expect(validateQimenParts({ ...OK, year: 2000, month: 2, day: 29 })).toBeNull();
    expect(validateQimenParts({ ...OK, year: 2023, month: 2, day: 29 })).toContain('没有 29 日');
  });

  it('③ 缺字段仍走原文案（带 missingFields）', () => {
    expect(validateQimenParts({ year: 1990, month: 5 })).toContain('缺少或非法的入参');
    expect(validateQimenParts({ ...OK, year: '1990' })).toContain('缺少或非法的入参');
  });

  it('④ 反证：合法基线不许被拦', () => {
    expect(validateQimenParts(OK)).toBeNull();
  });

  it('⑤ 接线 + 变异扫描覆盖', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    expect(src).toContain('validateQimenParts(body)');
    expect(src).toContain('missingFields');
    const sweep = fs.readFileSync('scripts/probe_b4397_endpoint_mutation_sweep.mjs', 'utf8');
    expect(sweep).toContain("path: '/api/analyze/qimen',");
    expect(sweep).toContain("name: '2月30日'");
  });
});
