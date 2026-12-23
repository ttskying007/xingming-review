import { describe, it, expect } from 'vitest';
import {
  verifySiyuAlgorithms,
  generateSiyuVerificationReport,
  recommendSiyuAlgorithm,
} from '../../src/engine/siyu_verification';
import { SiyuAlgorithmEngine } from '../../src/engine/siyu_algorithm_engine';
import { calculateSiyu } from '../../src/engine/siyu_algorithms';

// ═══════════════════════════════════════
// 四余算法引擎（B2.1 缺口补齐冒烟：siyu_verification/siyu_algorithm_engine/siyu_algorithms）
// 2009-01-26 日食 JD 2454869.5 作为基准输入
// ═══════════════════════════════════════

describe('四余算法验证引擎冒烟', () => {
  it('verifySiyuAlgorithms 返回 4 星、每星 3 算法、推荐算法合法', () => {
    const results = verifySiyuAlgorithms(2454869.5);
    expect(results.length).toBe(4);
    for (const r of results) {
      expect(r.algorithms.length).toBe(3);
      expect(r.consistency).toBeGreaterThanOrEqual(0);
      expect(r.consistency).toBeLessThanOrEqual(1);
      expect(r.stdDev).toBeGreaterThanOrEqual(0);
      expect(['CONSTANT_DRIVE', 'PULSATING_EPHEMERIS', 'GEOCENTRIC_CORRECTED']).toContain(r.recommended);
    }
  });

  it('generateSiyuVerificationReport 字段完整且默认星历完整（B1.5 dataComplete 断言）', () => {
    const report = generateSiyuVerificationReport();
    expect(report.results.length).toBe(4);
    expect(report.testEvents.length).toBeGreaterThan(0);
    expect(report.summary).toContain('四余算法');
    expect(report.dataComplete).toBe(true);
  });

  it('recommendSiyuAlgorithm 返回合法算法', () => {
    expect(['CONSTANT_DRIVE', 'PULSATING_EPHEMERIS', 'GEOCENTRIC_CORRECTED']).toContain(recommendSiyuAlgorithm());
  });

  it('SiyuAlgorithmEngine.calculateStar 输出黄经在 0-360 范围', () => {
    for (const star of ['罗睺', '计都', '紫气', '月孛'] as const) {
      const pos = SiyuAlgorithmEngine.calculateStar(star, 2454869.5, 'GEOCENTRIC_CORRECTED');
      expect(pos.correctedLongitude).toBeGreaterThanOrEqual(0);
      expect(pos.correctedLongitude).toBeLessThan(360);
    }
  });

  it('calculateSiyu 冒烟：默认算法输出非空且各星有黄经', () => {
    const r = calculateSiyu(2454869.5, 'GEOCENTRIC_CORRECTED') as Record<string, { correctedLongitude?: number }>;
    expect(Object.keys(r).length).toBeGreaterThan(0);
    for (const v of Object.values(r)) {
      expect(typeof v.correctedLongitude).toBe('number');
    }
  });
});

// 批次68 曾按《张果星宗》星曜行度散文「二十九年一周天」修正（0.03397036）。
// ★B337 勘误（语料对拍）：同书【紫气算法气星篇】+《星学大成·总龟筭法》双源
// 一字一致载「置积日减一千二百八十八以一万二百二十八大数除之」=10228 日一周天，
// 算式自洽（10228×10÷280=365.28 古度；平行 3 分 57 秒=10/280 古度/日）；散文
// 「二十九年」自带「大约」且与自身「二十九月一宫」（348 月≈10278 日）矛盾。
// 10228 日周期=360/10228=0.0352017166°/日，回归验证年行≈12.855°
describe('紫气 10228 日周期（B337 勘误：算法篇双源）', () => {
  it('紫气年行约 12.855°，10228 日行一周天', async () => {
    const { SiyuAlgorithmEngine } = await import('../../src/engine/siyu_algorithm_engine');
    const jd0 = 2451545.0; // J2000.0
    const a = SiyuAlgorithmEngine.calculateStar('紫气', jd0, 'GEOCENTRIC_CORRECTED');
    const b = SiyuAlgorithmEngine.calculateStar('紫气', jd0 + 365.25, 'GEOCENTRIC_CORRECTED');
    let d = (b.correctedLongitude - a.correctedLongitude + 360) % 360;
    // 年行 = 360×365.25/10228 ≈ 12.855°/年（修正项影响 <0.5°/年）
    expect(Math.abs(d - 360 * 365.25 / 10228)).toBeLessThan(0.5);
    // 速度字段 = 360/10228（speed 有 toFixed(5) 量化，容差 5e-5）
    expect(a.speed).toBeCloseTo(360 / 10228, 5);
  });
});
