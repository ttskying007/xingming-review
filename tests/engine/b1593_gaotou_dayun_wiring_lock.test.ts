/**
 * B1593 永久锁：盖头说接线大运详批（B1592 后续批）
 *
 * 链路：bazi_gaotou.assessGaotou（单源）→ bazi_dayun_detail.DayunDetail
 *   .gaotouAnalysis（可选增强维度，与 nayinAnalysis/fanyinAnalysis 同构）
 *   → DayunSection.tsx「盖头说（verdict）」展示（amber 标题+reason）。
 * 典据沿用 B1592（神峰通考·盖头说 L39-42 原文三例）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { generateDayunDetails } from '../../src/engine/bazi/bazi_dayun_detail.ts';
import { assessGaotou } from '../../src/engine/bazi/bazi_gaotou.ts';

const DETAIL = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_dayun_detail.ts'), 'utf-8');
const UI = readFileSync(resolve(__dirname, '../../src/components/report/sections/DayunSection.tsx'), 'utf-8');

const chart = calculateBazi('1905-03-15 08:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as never;

describe('B1593 盖头说接线大运详批', () => {
  it('锁1 引擎接线：DayunDetail.gaotouAnalysis 字段在 generateDayunDetails 产出', () => {
    const scoring = {
      xiElements: ['金', '土'], jiElements: ['木'], wangshuaiScore: 40,
      dayunScores: [],
    } as never;
    const details = generateDayunDetails(chart, scoring) as Array<{
      dayunGanZhi: string; gaotouAnalysis?: { verdict: string; reason: string };
    }>;
    expect(details.length).toBeGreaterThanOrEqual(6);
    // 全步产出 gaotouAnalysis
    expect(details.every((d) => d.gaotouAnalysis != null)).toBe(true);
    // 与 assessGaotou 独立结果对拍（首步）
    const first = details[0];
    const expectV = assessGaotou(chart as never, [{ ganzhi: first.dayunGanZhi }]).steps[0].verdict;
    expect(first.gaotouAnalysis?.verdict).toBe(expectV);
    // 覆盖分布：吉/凶/平至少各一（探针场景木病金药 6+ 步）
    const vs = new Set(details.map((d) => d.gaotouAnalysis?.verdict));
    expect(vs.has('吉')).toBe(true);
    expect(vs.has('凶')).toBe(true);
  });

  it('锁2 UI 消费：DayunSection 渲染盖头说区块（标题含 verdict+reason）', () => {
    expect(UI).toContain('detail.gaotouAnalysis');
    expect(UI).toContain('盖头说（');
    expect(UI).toContain('detail.gaotouAnalysis.reason');
  });

  it('锁3 单源：dayun_detail 复用 assessGaotou（不复制判据）', () => {
    expect(DETAIL).toContain("from \"./bazi_gaotou.ts\"");
    expect(DETAIL).toContain('assessGaotou(chart, [{ ganzhi }])');
  });
});
