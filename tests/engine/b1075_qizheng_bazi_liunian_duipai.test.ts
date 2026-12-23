/**
 * B1075 永久测试：七政流年 × 八字流年 **跨引擎对拍**（全算例扫）
 *
 * 口径谱系（审计结论，同 B1070 谱系之 bazi 端）：
 * ① 聚合层年干支：八字 AnnualReading.ganzhi（B712 公历年整）≡ 七政
 *    QizhengLiunianYear.ganZhi（B514 公历年整）——两引擎逐年逐字相等；
 * ② 太岁支 = 年干支末位字（两引擎同构）；
 * ③ 年龄轴：虚岁 = year − 出生年 + 1（两引擎一致）；
 * ④ 判别力：两引擎评分均逐年有变化（非恒值退化）。
 */
import { describe, it, expect } from 'vitest';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { generateAnnualReadings } from '../../src/engine/bazi/bazi_annual_reading';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { generateQizhengLiunianReport } from '../../src/engine/qizheng/qizheng_liunian_engine';

const DIRECTIONS = ['吉', '凶', '动而不稳', '平'];

// 资源控制：星历逐年解算重（20 算例全扫曾 OOM）——抽样 3 算例 × 8 年
  const SAMPLE_CASES = ALL_STANDARD_CASES.filter((c) =>
    ['case-a', 'case-b', 'case-c'].includes(c.id)).length >= 3
    ? ALL_STANDARD_CASES.filter((c) => ['case-a', 'case-b', 'case-c'].includes(c.id))
    : ALL_STANDARD_CASES.slice(0, 3);

describe('B1075 七政×八字流年跨引擎对拍（抽样算例）', () => {
  for (const c of SAMPLE_CASES) {
    it(`${c.id} ${c.name}：干支/太岁/虚岁逐年一致 + 判别力`, () => {
      const bazi = calculateBazi(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        c.timeZone,
        c.birthData.gender === 'male' ? '男' : '女',
        false,
      );
      const readings = generateAnnualReadings(bazi);
      const baziByYear = new Map(readings.flatMap((r) => r.annualReadings.map((a) => [a.year, a])));
      const years = [...baziByYear.keys()].filter((y) => y > 0);
      const birthYear = Math.min(...years);

      const chart = generateAstroChart(
        c.dateTimeStr,
        c.birthData.longitude ?? 116.4,
        c.birthData.latitude ?? 39.9,
        {},
        c.timeZone,
        c.birthData.gender === 'male' ? '男' : '女',
      );
      const rep = generateQizhengLiunianReport(chart, {
        startYear: birthYear + 1,
        endYear: birthYear + 8,
      });
      const qzByYear = new Map(rep.yearly.map((y) => [y.year, y]));

      const bzScores: number[] = [];
      const qzScores: number[] = [];
      for (let y = birthYear + 1; y <= birthYear + 8; y++) {
        const bz = baziByYear.get(y);
        const qz = qzByYear.get(y);
        expect(bz, `${c.id} y=${y} 八字流年缺`).toBeTruthy();
        expect(qz, `${c.id} y=${y} 七政流年缺`).toBeTruthy();
        // ① 聚合层年干支逐字相等
        expect(bz!.ganzhi, `${c.id} y=${y} 干支`).toBe(qz!.ganZhi);
        // ② 太岁支同构
        expect(qz!.taiSuiBranch, `${c.id} y=${y} 太岁`).toBe(bz!.ganzhi.slice(-1));
        // ③ 虚岁一致
        expect(qz!.age, `${c.id} y=${y} 虚岁`).toBe(y - birthYear + 1);
        bzScores.push(bz!.score);
        qzScores.push(qz!.score);
      }
      // ④ 判别力：8 年评分非恒值（恒值=退化信号）
      expect(new Set(bzScores).size, `${c.id} 八字流年评分恒值`).toBeGreaterThan(1);
      expect(new Set(qzScores).size, `${c.id} 七政流年评分恒值`).toBeGreaterThan(1);
      for (const d of rep.yearly.map((y) => y.direction)) {
        expect(DIRECTIONS).toContain(d);
      }
    });
  }
});
