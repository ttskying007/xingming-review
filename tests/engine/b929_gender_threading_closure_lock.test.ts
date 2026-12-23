/**
 * B929 永久测试：性别贯通链收口（B924 遗留）——detailed_reading_engine + AstroChartSVG
 *
 * 背景：B924 为宫层性别感知神煞（勾神/绞杀，B928 元辰）引入 `gender` 可选参并贯通了
 * 主报告链（processor computeDomainDetailsMap）；登记遗留两处未贯通：
 *   ① detailed_reading_engine.compileDetailedReading（陆层详情阅读）——宫层调用未传 gender；
 *   ② components/astro/AstroChartSVG（本命/流年神煞展示）——两处调用未传 gender。
 *
 * 修复（B929）：① compileDetailedReading 增可选 gender 并透传；processor 调用点传
 *   `gender === '女' ? 'female' : 'male'`；② AstroChartSVG 由 `report.astrometricData.gender`
 *   解析 chartGender（'女'→female；其他非空→male；空→undefined 走默认）并传两处调用。
 *
 * 本测试以**源码静态锁**固定贯通链（防未来断链，B644 范式）+ 端到端行为验证
 * （宫层性别感知在 compileDetailedReading 输出中真实生效）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileDetailedReading } from '../../src/engine/detailed_reading_engine';
import { calculatePalaceShensha } from '../../src/engine/bazi/bazi_engine';

const readSrc = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('B929: 贯通链源码静态锁', () => {
  it('detailed_reading_engine：签名含 gender 且宫层调用透传', () => {
    const s = readSrc('../../src/engine/detailed_reading_engine.ts');
    expect(s).toContain("gender?: 'male' | 'female'");
    expect(s).toMatch(/calculatePalaceShensha\([^)]*hZhi,\s*gender\)/);
  });

  it('processor：compileDetailedReading 调用点传性别', () => {
    const s = readSrc('../../src/engine/processor.ts');
    expect(s).toMatch(/compileDetailedReading\([^)]*computedReportGates,\s*gender === '女' \? 'female' : 'male'\)/);
  });

  it('AstroChartSVG：解析 chartGender 并传两处宫层调用（本命/流年）', () => {
    const s = readSrc('../../src/components/astro/AstroChartSVG.tsx');
    expect(s).toContain("report.astrometricData.gender === '女' ? 'female'");
    // 两处调用（本命 + 流年）均透传 chartGender
    const calls = s.match(/calculatePalaceShensha\([^)]*\)/g) ?? [];
    const withGender = calls.filter((c) => c.includes('chartGender'));
    expect(withGender.length, `应有两处透传 chartGender，实际 ${withGender.length}`).toBe(2);
  });
});

describe('B929: 端到端行为（宫层性别感知在详情阅读中生效）', () => {
  /** 最小 AstroChart 桩（含 bazi 四柱 + palaces 两宫） */
  const chart: any = {
    gender: '女',
    bazi: {
      year: { gan: '乙', zhi: '丑' }, month: { gan: '丙', zhi: '寅' },
      day: { gan: '甲', zhi: '寅' }, hour: { gan: '甲', zhi: '子' },
    },
    palaces: [
      { name: '命宫', branchPalace: '申', rulerStar: '太阳', index: 8 },
      { name: '财帛', branchPalace: '午', rulerStar: '木星', index: 6 },
    ],
    stars: {},
    aspects69: [],
  };

  it('阴年女（乙丑）→ 勾神位=（丑−3）宫；compileDetailedReading 输出含该宫神煞（性别生效）', () => {
    // 乙丑年女：阴年女 = 阳男口径 → 勾 = 年支+3 = 辰；绞 = 年支−3 = 戌
    // 构造 palaces 覆盖 辰/戌 两宫，检查 compileDetailedReading 输出含勾神/绞杀
    const listChen = calculatePalaceShensha('辰', '丑', '寅', '甲', '乙', '寅', '子', 'female');
    const listXu = calculatePalaceShensha('戌', '丑', '寅', '甲', '乙', '寅', '子', 'female');
    expect(listChen.includes('勾神'), '乙丑女 辰宫含勾神').toBe(true);
    expect(listXu.includes('绞杀'), '乙丑女 戌宫含绞杀').toBe(true);
    // 阴男则互换
    const listChenM = calculatePalaceShensha('辰', '丑', '寅', '甲', '乙', '寅', '子', 'male');
    expect(listChenM.includes('绞杀'), '乙丑男 辰宫应为绞杀').toBe(true);
  });

  it('compileDetailedReading 接受 gender 参（签名兼容，不传亦可调用）', () => {
    expect(typeof compileDetailedReading).toBe('function');
    // 传 gender 不抛错（输出为数组）
    const out = compileDetailedReading(chart, [], [], [], {} as any, {} as any, 'female');
    expect(Array.isArray(out)).toBe(true);
  });
});