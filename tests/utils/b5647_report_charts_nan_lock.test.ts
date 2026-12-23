/**
 * B5647 —— 报告 SVG 生成器的"非有限数"护栏（审计 SIG-05 同类清扫 · 可视化面）。
 *
 * 这些函数把数值直接拼进 SVG 属性（`width="NaN"` / `d="M NaN ..."`）：
 * 一旦上游评分是 NaN/Infinity，导出的 PDF/网页会出现**整块空白且不报错**。
 * 口径：入口折非有限数；`svgScoreBar` 对"值缺失"显示 `—` 而不是假 0。
 */
import { describe, it, expect } from 'vitest';
import {
  svgScoreBar, svgRadar, svgPie, svgTimelineBars, svgConfidenceBar,
  svgLifecycleCurve, svgBaziElements, svgDayunBars, svgTurningPoints,
} from '../../src/utils/report_charts.ts';

const bad = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
const noBad = (svg: string) => {
  expect(svg).not.toContain('NaN');
  expect(svg).not.toContain('Infinity');
};

describe('B5647 · SVG 生成器不得输出 NaN/Infinity', () => {
  it('svgScoreBar：非法值显示 —（不是假 0 分），合法值照旧', () => {
    for (const v of bad) {
      const svg = svgScoreBar('七政', v);
      noBad(svg);
      expect(svg).toContain('—');
    }
    const ok = svgScoreBar('八字', 82);
    expect(ok).toContain('>82</text>');
    expect(ok).not.toContain('—');
  });

  it('svgRadar：单个维度 NaN 不毁整图', () => {
    const svg = svgRadar([
      { name: '龙', score: 80 }, { name: '砂', score: Number.NaN }, { name: '水', score: 60 },
    ]);
    noBad(svg);
    expect(svg).toContain('<polygon');
  });

  it('svgPie：NaN/∞ 占比被剔除，仍有合法扇区', () => {
    const svg = svgPie([
      { name: '吉', value: 3 }, { name: '凶', value: Number.NaN }, { name: '平', value: 1 },
    ]);
    noBad(svg);
    expect(svg).toContain('<path');
    // 全非法 ⇒ 空串（不画假饼）
    expect(svgPie([{ name: 'x', value: Number.NaN }])).toBe('');
  });

  it('svgTimelineBars / svgDayunBars：非有限柱高为 0，不产生 NaN 坐标', () => {
    const items = [{ label: '2024', value: 40 }, { label: '2025', value: Number.NaN }];
    noBad(svgTimelineBars(items));
    noBad(svgDayunBars(items.map(i => ({ ...i, value: i.value }))));
  });

  it('svgConfidenceBar：NaN 置信度 → 0%', () => {
    const svg = svgConfidenceBar(Number.NaN);
    noBad(svg);
    expect(svg).toContain('0%');
  });

  it('svgLifecycleCurve：NaN 年龄被过滤，曲线仍可画', () => {
    const svg = svgLifecycleCurve([
      { age: 10, score: 60 }, { age: Number.NaN, score: 70 }, { age: 12, score: Number.NaN },
      { age: 14, score: 80 },
    ]);
    noBad(svg);
    expect(svg).toContain('<path');
  });

  it('svgBaziElements：NaN 权重被剔除', () => {
    const svg = svgBaziElements([
      { name: '木', value: 2 }, { name: '火', value: Number.NaN },
    ]);
    noBad(svg);
    expect(svg).toContain('木');
    expect(svg).not.toContain('火');
  });

  it('svgTurningPoints：NaN delta 不产生 NaN 标签', () => {
    const svg = svgTurningPoints([
      { age: 20, score: 50, delta: 0 },
      { age: 30, score: 70, delta: Number.NaN },
      { age: 40, score: 55, delta: -20 },
    ]);
    noBad(svg);
  });
});
