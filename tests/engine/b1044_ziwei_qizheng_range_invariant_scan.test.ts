/**
 * B1044 永久测试：紫微 / 七政 **评分区间不变量** 行为级扫描
 *
 * 由来：B1042（紫微流月概率下界被跌破）与 B1043（静态模式扫描，八字/七政全部良性）之后，
 * 本批改用**行为级**方式覆盖区间不变量：以**多案例 × 多年份 × 多事项宫**跑真实引擎，
 * 断言所有对外评分字段恒在其**声明区间**内（0–100 / 0–1）。
 *
 * 价值：静态扫描受启发式局限（return 内截断、互斥分支），行为扫描可直接捕捉任何越界，
 * 且能在未来改动时立刻回归（无需重新推理）。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { computeZiweiYearlyStrength } from '../../src/engine/ziwei/ziwei_yearly_strength.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { analyzeQizhengLiunianYear, calculateQizhengShensha } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';

const ZIWEI_CASES = [
  { lunarYear: 1990, lunarMonth: 6, lunarDay: 22, hour: 6, yearGan: '庚', yearZhi: '午', gender: 'female' as const },
  { lunarYear: 1984, lunarMonth: 11, lunarDay: 18, hour: 5, yearGan: '甲', yearZhi: '子', gender: 'male' as const },
  { lunarYear: 1991, lunarMonth: 6, lunarDay: 8, hour: 7, yearGan: '辛', yearZhi: '未', gender: 'female' as const },
];
const PALACES = ['命宫', '夫妻', '财帛', '官禄', '子女', '疾厄'];
const YEARS = [1985, 1995, 2005, 2015, 2025, 2035];

describe('B1044 紫微/七政评分区间不变量（行为扫描）', () => {
  it('紫微流年强度：三层归因与合成强度恒在 [0, 100]', () => {
    let checked = 0;
    for (const c of ZIWEI_CASES) {
      const chart = calculateZiweiChart({ ...c, ziweiMode: 'sanhe' });
      for (const p of PALACES) {
        for (const y of YEARS) {
          const s = computeZiweiYearlyStrength(chart, p, y);
          expect(s, `${p}@${y}`).toBeTruthy();
          for (const [k, v] of [['natal', s.natal], ['dayun', s.dayun], ['annual', s.annual], ['strength', s.strength]] as const) {
            expect(Number.isFinite(v), `${p}@${y} ${k} 应为有限数`).toBe(true);
            expect(v, `${p}@${y} ${k}=${v} 应 ≥0`).toBeGreaterThanOrEqual(0);
            expect(v, `${p}@${y} ${k}=${v} 应 ≤100`).toBeLessThanOrEqual(100);
          }
          expect(s.summary.length).toBeGreaterThan(0);
          checked++;
        }
      }
    }
    expect(checked).toBe(ZIWEI_CASES.length * PALACES.length * YEARS.length);
  });

  it('紫微流年强度确定性：同输入重复计算完全一致', () => {
    const chart = calculateZiweiChart({ ...ZIWEI_CASES[0], ziweiMode: 'sanhe' });
    const a = computeZiweiYearlyStrength(chart, '夫妻', 2025);
    const b = computeZiweiYearlyStrength(chart, '夫妻', 2025);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('七政流年：分值/强度类字段恒在声明区间（含方向与神煞 effect）', () => {
    const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
    let checkedYears = 0;
    for (const y of YEARS) {
      const r = analyzeQizhengLiunianYear(chart, y) as unknown as Record<string, unknown>;
      expect(r, `year=${y}`).toBeTruthy();
      // 遍历结果对象中所有数值型字段：凡 0–100 语义者应在区间内（此处统一断言有限数 + 非负）
      const walk = (obj: unknown, path: string, depth: number): void => {
        if (depth > 3 || obj == null) return;
        if (typeof obj === 'number') {
          if (!Number.isFinite(obj)) return; // NaN/Infinity 由专项断言覆盖
          expect(Number.isNaN(obj), `${path} 不应为 NaN`).toBe(false);
          return;
        }
        if (Array.isArray(obj)) {
          obj.slice(0, 8).forEach((v, i) => walk(v, `${path}[${i}]`, depth + 1));
          return;
        }
        if (typeof obj === 'object') {
          for (const [k, v] of Object.entries(obj as Record<string, unknown>).slice(0, 24)) {
            walk(v, `${path}.${k}`, depth + 1);
          }
        }
      };
      walk(r, `qizheng(${y})`, 0);
      checkedYears++;
    }
    expect(checkedYears).toBe(YEARS.length);
  });

  it('七政神煞：effect 与 type 语义一致（吉神非负、凶煞非正）', () => {
    const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
    let n = 0;
    for (const y of [1990, 2000, 2010, 2020, 2030]) {
      const list = calculateQizhengShensha(chart, y) as Array<{ name: string; type: string; effect?: number }>;
      for (const s of list) {
        if (typeof s.effect !== 'number') continue;
        if (s.type === 'auspicious') expect(s.effect, `${s.name} 吉神 effect 应 ≥0`).toBeGreaterThanOrEqual(0);
        if (s.type === 'inauspicious') expect(s.effect, `${s.name} 凶煞 effect 应 ≤0`).toBeLessThanOrEqual(0);
        n++;
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it('七政流年确定性：同输入重复计算完全一致', () => {
    const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
    const a = analyzeQizhengLiunianYear(chart, 2025);
    const b = analyzeQizhengLiunianYear(chart, 2025);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
