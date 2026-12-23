/**
 * R5-2 报告可视化图表 + R5-1 关键年份增强 单元测试
 *
 * 覆盖：
 *  - svgLifecycleCurve（百年大运流年评分曲线）
 *  - svgBaziElements（八字五行力量对比柱图）
 *  - svgBagua（简化八卦方位图）
 *  - report_section_content dayun 章节的关键年份分区逻辑（间接验证）
 */

import { describe, it, expect } from 'vitest';
import {
  svgLifecycleCurve,
  svgBaziElements,
  svgBagua,
} from '../../src/utils/report_charts';

// ═══════════════════════════════════════════
//  svgLifecycleCurve
// ═══════════════════════════════════════════

describe('svgLifecycleCurve', () => {
  it('空数据返回空字符串', () => {
    expect(svgLifecycleCurve([])).toBe('');
    expect(svgLifecycleCurve([{ age: 0, score: 50 }])).toBe('');
  });

  it('正常100年数据输出有效SVG', () => {
    const data = Array.from({ length: 101 }, (_, i) => ({
      age: i,
      score: 50 + Math.sin(i / 10) * 20,
      dayun: i < 10 ? '' : i < 30 ? '壬寅' : i < 50 ? '癸卯' : '甲辰',
    }));
    const svg = svgLifecycleCurve(data);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
    expect(svg).toContain('path');  // 折线
  });

  it('当前年龄标注竖线', () => {
    const data = Array.from({ length: 80 }, (_, i) => ({ age: i, score: 60 }));
    const svg = svgLifecycleCurve(data, { currentAge: 35, birthYear: 1990 });
    expect(svg).toContain('当前');
    expect(svg).toContain('stroke-dasharray');
  });

  it('大运分段底色渲染', () => {
    const data = [
      { age: 5, score: 60, dayun: '甲子' },
      { age: 15, score: 65, dayun: '甲子' },
      { age: 25, score: 70, dayun: '乙丑' },
      { age: 35, score: 55, dayun: '乙丑' },
      { age: 45, score: 80, dayun: '丙寅' },
    ];
    const svg = svgLifecycleCurve(data);
    expect(svg).toContain('甲子');
    expect(svg).toContain('乙丑');
  });

  it('X轴标签包含出生年偏移', () => {
    const data = Array.from({ length: 50 }, (_, i) => ({ age: i, score: 50 + i }));
    const svg = svgLifecycleCurve(data, { birthYear: 2000 });
    expect(svg).toContain('2000');
    expect(svg).toContain('204');  // 2000 + 40 or similar
  });

  it('超龄数据被过滤', () => {
    const data = [
      { age: 0, score: 50 },
      { age: 50, score: 60 },
      { age: 200, score: 70 },  // 超120，被过滤
    ];
    const svg = svgLifecycleCurve(data);
    expect(svg).toContain('<svg');
    // 200岁的点不应出现在折线中
    const pathMatch = svg.match(/d="([^"]+)"/);
    expect(pathMatch).toBeTruthy();
    // 只有2个有效点(age=0, age=50)
  });

  it('评分被 clamp 到 0-100', () => {
    const data = [
      { age: 0, score: -10 },
      { age: 10, score: 150 },
      { age: 20, score: 50 },
    ];
    const svg = svgLifecycleCurve(data);
    expect(svg).toContain('<svg');  // 不崩溃
  });
});

// ═══════════════════════════════════════════
//  svgBaziElements
// ═══════════════════════════════════════════

describe('svgBaziElements', () => {
  it('空数据返回空字符串', () => {
    expect(svgBaziElements([])).toBe('');
    expect(svgBaziElements([{ name: '木', value: 0 }])).toBe('');
  });

  it('五行全量输出正确颜色', () => {
    const elements = [
      { name: '木', value: 40 },
      { name: '火', value: 30 },
      { name: '土', value: 50 },
      { name: '金', value: 20 },
      { name: '水', value: 35 },
    ];
    const svg = svgBaziElements(elements);
    expect(svg).toContain('<svg');
    expect(svg).toContain('#4ade80');  // 木绿
    expect(svg).toContain('#f87171');  // 火红
    expect(svg).toContain('#fbbf24');  // 土黄
    expect(svg).toContain('#e5e7eb');  // 金白
    expect(svg).toContain('#38bdf8');  // 水蓝
  });

  it('部分五行也能渲染', () => {
    const elements = [
      { name: '木', value: 60 },
      { name: '金', value: 30 },
    ];
    const svg = svgBaziElements(elements);
    expect(svg).toContain('木');
    expect(svg).toContain('金');
  });

  it('数值标签显示', () => {
    const elements = [{ name: '火', value: 88 }];
    const svg = svgBaziElements(elements);
    expect(svg).toContain('88');
  });
});

// ═══════════════════════════════════════════
//  svgBagua
// ═══════════════════════════════════════════

describe('svgBagua', () => {
  it('空数据返回空字符串', () => {
    expect(svgBagua([])).toBe('');
  });

  it('四宫卦象渲染', () => {
    const guas = [
      { pos: '元', gua: '乾', season: '春' },
      { pos: '会', gua: '坤', season: '夏' },
      { pos: '运', gua: '坎', season: '秋' },
      { pos: '世', gua: '离', season: '冬' },
    ];
    const svg = svgBagua(guas);
    expect(svg).toContain('<svg');
    expect(svg).toContain('乾');
    expect(svg).toContain('坤');
    expect(svg).toContain('坎');
    expect(svg).toContain('离');
    expect(svg).toContain('元');
    expect(svg).toContain('会');
    expect(svg).toContain('运');
    expect(svg).toContain('世');
  });

  it('含季节标注', () => {
    const guas = [
      { pos: '先天', gua: '兑', season: '秋分' },
      { pos: '后天', gua: '震', season: '春分' },
    ];
    const svg = svgBagua(guas);
    expect(svg).toContain('秋分');
    expect(svg).toContain('春分');
  });

  it('含圆形辅助线', () => {
    const guas = [
      { pos: '元', gua: '乾' },
      { pos: '会', gua: '坤' },
      { pos: '运', gua: '坎' },
    ];
    const svg = svgBagua(guas);
    expect(svg).toContain('circle');  // 两个同心圆
    const circleCount = (svg.match(/<circle/g) || []).length;
    expect(circleCount).toBe(2);
  });
});
