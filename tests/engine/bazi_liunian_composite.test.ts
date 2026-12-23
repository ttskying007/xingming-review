import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import { generateDayunDetails } from '../../src/engine/bazi/bazi_dayun_detail';
import {
  analyzeAllDayunLiunian,
  composeLiunianScore,
} from '../../src/engine/bazi/geju_dayun_interaction';

// ═══════════════════════════════════════════
// g3-4 流年批算补全：大运权重 0.7 × 流年权重 0.3 合成评分 + 能量链（⑤）
// 语义：流年只增强/减弱大运能量，绝不超越大运基调
// 命例 1972-08-08 08:00 女（与 bazi_year_composite 同夹具）
// ═══════════════════════════════════════════

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

const chart = calculateBazi('1972-08-08 08:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '女', false);
const scoring = calculateBaziScoring(chart);
// processor 层才会填充 dayunDetails；单测需手动补全以覆盖 yo.score 合成路径
scoring.dayunDetails = generateDayunDetails(chart, scoring);
const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;
// 0-79 岁全量逐年
const all = analyzeAllDayunLiunian(chart, scoring, [birthYear, birthYear + 79]);

describe('流年合成评分 composeLiunianScore（0.7/0.3）', () => {
  it('纯函数：大运×0.7 + 流年×0.3，四舍五入并夹取 [0,100]', () => {
    expect(composeLiunianScore(80, 100)).toBe(86);
    expect(composeLiunianScore(80, 20)).toBe(62);
    expect(composeLiunianScore(50, 50)).toBe(50);
    // 高分流年（90）只能把低运（30）推高到 48，不超越大运基调
    expect(composeLiunianScore(30, 90)).toBe(48);
    // 低分流年（10）只能把高运（90）拉低到 66
    expect(composeLiunianScore(90, 10)).toBe(66);
  });

  it('流年只增强/减弱大运能量绝不超越：|合成分-大运分| ≤ |流年分-大运分| + 7', () => {
    expect(all.length).toBeGreaterThan(60);
    for (const r of all) {
      const dy = scoring.dayunScores.find((d) => d.ganZhi === r.dayunGanZhi)!;
      const yo = scoring.dayunDetails
        ?.find((d) => d.dayunGanZhi === r.dayunGanZhi)
        ?.yearlyOverview.find((y) => y.year === r.year);
      const d = dy.score;
      const y = yo?.score ?? d;
      // 0.7 权重保证合成评分比纯流年分更贴近大运（+关系微调 0.3×18≈6 容差 7）
      expect(Math.abs(r.score - d)).toBeLessThanOrEqual(Math.abs(y - d) + 7);
      // 权重上限约束：偏离大运最多 0.3×100 + 微调≈6
      expect(Math.abs(r.score - d)).toBeLessThanOrEqual(40);
    }
  });

  it('逐年合成评分 ≈ round(大运×0.7 + 流年×0.3)（关系微调 ≤ 8 容差）', () => {
    for (const r of all) {
      const dy = scoring.dayunScores.find((d) => d.ganZhi === r.dayunGanZhi)!;
      const yo = scoring.dayunDetails
        ?.find((d) => d.dayunGanZhi === r.dayunGanZhi)
        ?.yearlyOverview.find((y) => y.year === r.year);
      const expected = Math.round(dy.score * 0.7 + (yo?.score ?? dy.score) * 0.3);
      expect(Math.abs(r.score - expected)).toBeLessThanOrEqual(8);
    }
  });
});

describe('流年能量链（relChain ⑤）', () => {
  it('末条为 ⑤ 能量链：含大运/流年干支、身系词、能量±数字、0.7/0.3 算式', () => {
    for (const r of all) {
      const last = r.relChain[r.relChain.length - 1];
      expect(last.startsWith('⑤'), `年份${r.year} 末条应为⑤能量链: ${last}`).toBe(true);
      expect(last).toContain('能量');
      expect(last).toContain(r.dayunGanZhi);
      expect(last).toContain(r.liunianGanZhi);
      expect(last).toMatch(/克身|生身|比助|泄身|耗身/);
      expect(last).toMatch(/能量[+-]\d+/);
      expect(last).toContain('0.7');
      expect(last).toContain('0.3');
    }
  });

  it('能量数字自洽：能量±Z 的 Z = 合成评分 - 大运评分', () => {
    for (const r of all) {
      const last = r.relChain[r.relChain.length - 1];
      const m = last.match(/能量([+-]\d+)/);
      expect(m, `年份${r.year} 能量数字缺失: ${last}`).not.toBeNull();
      const dy = scoring.dayunScores.find((d) => d.ganZhi === r.dayunGanZhi)!;
      expect(parseInt(m![1], 10)).toBe(r.score - dy.score);
    }
  });

  it('吉凶等级与合成评分一致（≥70 吉 / ≤40 凶 / 其余平）', () => {
    for (const r of all) {
      expect(r.level).toBe(r.score >= 70 ? '吉' : r.score <= 40 ? '凶' : '平');
    }
  });
});
