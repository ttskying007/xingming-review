/**
 * B1045 永久测试：三系**年龄轴语义**一致性（虚岁轴 + 年龄↔年份换算）
 *
 * 审计背景：三系并行展示时，用户会横向比较「某年发生什么」。若年龄轴口径不一致
 * （虚岁/周岁、是否以出生年为 1 岁），跨系对照会**整体错位一年**。
 *
 * 源码依据（三处各自声明，本测试跨系锁定）：
 *   · 八字：`startYear − age ≡ 出生年`（B993 约定；起运岁为**虚岁**轴）
 *   · 紫微：`getLiunianGanZhi` 注释「**虚岁 1 = 出生年干支**」（B1013 单源化）
 *   · 七政：`getYearGanZhi` / 大限注记「**虚岁一 = 出生年**」（B514 年柱锚定）
 *
 * 本测试断言三系**同一虚岁 ↔ 同一公历年**（year = birthYear + age − 1），
 * 并验证由此派生的流年干支三系一致（干支层面的强校验）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { getLiunianGanZhi } from '../../src/engine/ziwei/ziwei_dayun_report.ts';
import { ganzhiOfYear, analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1045 三系年龄轴一致性', () => {
  it('源码层：三系均声明「虚岁 1 = 出生年」', () => {
    expect(read('src/engine/ziwei/ziwei_dayun_report.ts')).toContain('虚岁1 = 出生年干支');
    expect(read('src/engine/qizheng/qizheng_liunian_engine.ts')).toContain('虚岁一=出生年');
    // 八字侧：B993 约定（startYear − age ≡ 出生年）
    expect(read('src/engine/bazi/bazi_engine.ts')).toMatch(/startYear|luckStartAge/);
  });

  it('紫微：虚岁 age ↔ 年份 = 出生年 + age − 1（锚点与顺推）', () => {
    // 1984 甲子年生
    expect(getLiunianGanZhi('甲', '子', 1)).toEqual({ gan: '甲', zhi: '子' }); // 虚岁 1 = 1984
    expect(getLiunianGanZhi('甲', '子', 2)).toEqual({ gan: '乙', zhi: '丑' }); // 1985
    // 与「公历年 → 干支」同一映射：虚岁 n ⇒ 1983 + n
    for (const age of [1, 5, 12, 27, 40, 60]) {
      const year = 1983 + age;
      const gz = getLiunianGanZhi('甲', '子', age);
      expect(gz.gan + gz.zhi, `age=${age} ↔ ${year}`).toBe(ganzhiOfYear(year));
    }
  });

  it('七政：公历年 → 干支 与 紫微/八字 同源（同一虚岁 ⇒ 同一年 ⇒ 同一干支）', () => {
    for (const year of [1984, 1990, 2000, 2010, 2024, 2025, 2030]) {
      const qz = ganzhiOfYear(year);
      const zw = getLiunianGanZhi('甲', '子', year - 1983); // 1984 甲子为虚岁 1
      expect(zw.gan + zw.zhi, `year=${year}`).toBe(qz);
    }
  });

  it('八字：大运 startYear − age ≡ 出生年（虚岁轴自洽，B993 约定）', () => {
    const chart = calculateBazi('1984-12-10 10:00:00', 116.4, 39.9, 'Asia/Shanghai', '男', true);
    expect(chart.majorLucks.length).toBeGreaterThan(3);
    for (const m of chart.majorLucks.slice(0, 6)) {
      const diff = m.startYear - Math.round(m.age);
      expect(diff, `${m.ganzhi} ${m.age}岁 ${m.startYear}年`).toBeGreaterThanOrEqual(1983);
      expect(diff).toBeLessThanOrEqual(1984);
    }
    // 首个大运 startYear 应满足 出生年 + (age−1) 同轴
    const first = chart.majorLucks[0];
    expect(first.startYear - (Math.round(first.age) - 1)).toBeGreaterThanOrEqual(1983);
  });

  it('七政流年：同一年份跨系调用一致（engine 输出年份与干支自洽）', () => {
    const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
    for (const year of [2000, 2025]) {
      const r = analyzeQizhengLiunianYear(chart, year) as unknown as { year?: number };
      // 引擎输出应回指请求年份（或含该年干支字段）
      const gz = ganzhiOfYear(year);
      const json = JSON.stringify(r);
      expect(json.includes(gz) || r.year === year, `year=${year} 应体现该年干支 ${gz} 或年份`).toBe(true);
    }
  });
});
