/**
 * B3961 — 紫微大限/流年链：出生年干支缺推导时兜「甲/子」⇒ 整套十年逐年按甲子起排
 *
 * 前序：B3960 清了四化侧的 `|| "甲"`（flying_star / palace_flying / zihua / xiaoxian）。
 * 本批清的是**报告链**：
 * ```ts
 * // ziwei_dayun_report.generateZiweiDayunReports / ziwei_dayun_enhanced.analyzeLiunianDetails
 * const birthYearGan = chart.yearGanzhi?.[0] || (chart.birthYear ? TIANGAN[..] : "甲");
 * // getLiunianGanZhi 内部：
 * const birthGanIdx = TIANGAN_INDEX[birthYearGan] ?? 0;   // 缺干支 ⇒ 甲子
 * const sihua = sihuaTable[gan] || SIHUA_TABLE[gan] || SIHUA_TABLE["甲"];  // 流年四化兜甲年
 * const birthYear = chart.birthYear || (new Date().getFullYear() - …);     // 编出来的公历年
 * ```
 * 三处叠起来 = 一份**看起来完全正常**的十年表（有年份、有分数、有断语），实际基准是编的。
 * 处置：`resolveBirthGanzhi()` 单一真源（chart 原文 → birthYear 推导 → 无法解析=空串），
 * 无法解析 ⇒ 逐流年明细不产出 + `liunianUnresolved` 留痕 + 面板显示「年份未知」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { resolveBirthGanzhi } from '../../src/engine/ziwei/ziwei_birth_ganzhi';
import {
  getLiunianGanZhi,
  isLiunianGanzhiResolved,
  generateZiweiDayunReports,
} from '../../src/engine/ziwei/ziwei_dayun_report';
import { analyzeLiunianDetails } from '../../src/engine/ziwei/ziwei_dayun_enhanced';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const SRC_REPORT = fs.readFileSync('src/engine/ziwei/ziwei_dayun_report.ts', 'utf8');
const SRC_ENH = fs.readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf8');
const SRC_STRENGTH = fs.readFileSync('src/engine/ziwei/ziwei_yearly_strength.ts', 'utf8');
const SRC_ENGINE = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

const chartOf = () =>
  calculateZiweiChart({
    lunarYear: 1984, lunarMonth: 5, lunarDay: 16, hour: 6,
    yearGan: '甲', yearZhi: '子', gender: 'male',
  });

describe('B3961 出生年干支兜底', () => {
  it('锁1：resolveBirthGanzhi 三态 —— chart / birthYear 推导 / 无法解析(空串，不是甲子)', () => {
    expect(resolveBirthGanzhi({ yearGanzhi: '庚午', birthYear: 1990 })).toEqual({ gan: '庚', zhi: '午', source: 'chart' });
    // 非法 yearGanzhi ⇒ 落到 birthYear 推导
    expect(resolveBirthGanzhi({ yearGanzhi: 'XX', birthYear: 1984 })).toEqual({ gan: '甲', zhi: '子', source: 'birthYear' });
    // 两者都不可得 ⇒ 空串（**不是** 甲/子）
    expect(resolveBirthGanzhi({})).toEqual({ gan: '', zhi: '', source: 'unresolved' });
    expect(resolveBirthGanzhi({ birthYear: NaN })).toEqual({ gan: '', zhi: '', source: 'unresolved' });
    expect(resolveBirthGanzhi({ birthYear: 12 })).toEqual({ gan: '', zhi: '', source: 'unresolved' });
  });

  it('锁2：getLiunianGanZhi 未解析 ⇒ 空串（不再 `?? 0` 展成甲子顺推）', () => {
    expect(isLiunianGanzhiResolved('', '')).toBe(false);
    expect(isLiunianGanzhiResolved('甲', '')).toBe(false);
    expect(getLiunianGanZhi('', '', 1)).toEqual({ gan: '', zhi: '' });
    expect(getLiunianGanZhi('甲', '', 5)).toEqual({ gan: '', zhi: '' });
    // 反证：合法输入一年都不能变（B1013 既有口径）
    expect(getLiunianGanZhi('甲', '子', 1)).toEqual({ gan: '甲', zhi: '子' });
    expect(getLiunianGanZhi('甲', '子', 2)).toEqual({ gan: '乙', zhi: '丑' });
    expect(isLiunianGanzhiResolved('甲', '子')).toBe(true);
  });

  it('锁3：四文件代码里不再有年干支/四化的「甲·子」兜底', () => {
    for (const [name, src] of [
      ['dayun_report', SRC_REPORT],
      ['dayun_enhanced', SRC_ENH],
      ['yearly_strength', SRC_STRENGTH],
      ['ziwei_engine', SRC_ENGINE],
    ] as const) {
      const c = code(src);
      expect(c.includes('|| "甲"'), `${name} 仍兜甲`).toBe(false);
      expect(c.includes("|| '甲'"), `${name} 仍兜甲(单引号)`).toBe(false);
      expect(c.includes('SIHUA_TABLE["甲"]'), `${name} 四化仍兜甲年`).toBe(false);
      expect(c.includes("SIHUA_TABLE['甲']"), `${name} 四化仍兜甲年(单引号)`).toBe(false);
    }
  });

  it('锁4：年干支无法解析 ⇒ 逐流年明细不产出 + liunianUnresolved 留痕（正常盘不受影响）', () => {
    const chart = chartOf();

    // 正常盘：有逐年概要、无留痕
    const ok = generateZiweiDayunReports(chart);
    expect(ok.length).toBeGreaterThan(0);
    expect(ok[0].yearlyOverview.length).toBeGreaterThan(0);
    expect(ok[0].liunianUnresolved).toBeUndefined();

    // 抹掉 yearGanzhi 与 birthYear ⇒ 无法解析
    const broken = { ...chart, yearGanzhi: '', birthYear: undefined } as typeof chart;
    const reports = generateZiweiDayunReports(broken);
    expect(reports.length).toBeGreaterThan(0); // 大限本身仍出（四化自查 chart）
    expect(reports[0].yearlyOverview).toEqual([]); // 逐年概要不再拿甲子顺排
    expect(reports[0].liunianUnresolved).toBe(true);
    expect(reports[0].keyYears).toBeUndefined();

    // 流年明细同样返回空
    expect(analyzeLiunianDetails(broken, reports[0], 0, reports)).toEqual([]);

    // 反证：正常盘的流年明细非空
    expect(analyzeLiunianDetails(chart, ok[0], 0, ok).length).toBeGreaterThan(0);
  });

  it('锁5：面板年份缺失显示「年份未知」（不再渲染 0 年）', () => {
    const ui = fs.readFileSync('src/components/panels/ZiweiDayunTab.tsx', 'utf8');
    expect(ui).toContain('年份未知');
    // 两处渲染（关键年 + 十年概要）都必须带 year>0 守卫：旧写法是直接 `{e.year}年(`
    expect(ui).not.toContain('>{e.year}年(');
    expect(ui).not.toContain('>{yr.year}年/');
    // 反证：守卫存在（不是把年份整段删掉）
    expect(ui).toContain('yr.year > 0');
    expect(ui).toContain('e.year > 0');
  });
});
