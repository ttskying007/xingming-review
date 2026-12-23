/**
 * B3094 择日域对拍锁：四离四绝实装（zr_xj_015《协纪辨方书·义例》）
 * 「冬至夏至春分秋分前一日为四离，立春立夏立秋立冬前一日为四绝，百事忌用。」
 *
 * 实装：zhengwuxing.isSiLiJue（明日黄经达二至二分/四立即触发，astro_ephemeris 高精度 λ，
 * 容差 0.8°≈1 日黄经行程，year<1583 降级不标记）→ inauspiciousFactors「四离日/四绝日」−10 分
 * → extractZeriFeatures FATAL_STARS 新增四离/四绝 → zr_xj_015 引文触发。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { isSiLiJue } from '../../src/engine/date_selection/zhengwuxing';
import { extractZeriFeatures, evaluateZeriClassics } from '../../src/engine/date_selection/zeri_classic_link';
import type { DateCandidate } from '../../src/engine/date_selection/types';

describe('B3094 四离四绝实装', () => {
  it('isSiLiJue 2026 八节气前一日正判（立春02-04/春分03-20/立夏05-05/夏至06-21/立秋08-07/秋分09-23/立冬11-07/冬至12-22 实历）', () => {
    expect(isSiLiJue(2026, 2, 3)).toBe('四绝');
    expect(isSiLiJue(2026, 3, 19)).toBe('四离');
    expect(isSiLiJue(2026, 5, 4)).toBe('四绝');
    expect(isSiLiJue(2026, 6, 20)).toBe('四离');
    expect(isSiLiJue(2026, 8, 6)).toBe('四绝');
    expect(isSiLiJue(2026, 9, 22)).toBe('四离');
    expect(isSiLiJue(2026, 11, 6)).toBe('四绝');
    expect(isSiLiJue(2026, 12, 21)).toBe('四离');
  });

  it('非节气前日不误触（交节当日/普通日/无前日）', () => {
    expect(isSiLiJue(2026, 2, 4)).toBeNull();   // 立春当日
    expect(isSiLiJue(2026, 3, 20)).toBeNull();  // 春分当日
    expect(isSiLiJue(2026, 5, 15)).toBeNull();  // 普通日
    expect(isSiLiJue(2026, 12, 22)).toBeNull(); // 冬至当日
    expect(isSiLiJue(2026, 1, 4)).toBeNull();   // 距小寒一日（非二分二至四立）
  });

  it('跨年边界：2027 立春 02-04 前一日=2027-02-03 四绝；2025 立春 02-03 前一日=2025-02-02 四绝', () => {
    expect(isSiLiJue(2027, 2, 3)).toBe('四绝');
    expect(isSiLiJue(2025, 2, 2)).toBe('四绝');
  });

  it('语料语证：zr_xj_015 四离四绝条文在桶', () => {
    const t = readFileSync('src/engine/classics/zeri_passages.ts', 'utf-8');
    expect(t).toContain('冬至夏至春分秋分前一日为四离，立春立夏立秋立冬前一日为四绝，百事忌用');
    expect(t).toContain("zr('zr_xj_015'");
  });

  it('特征面→引文链：四离日候选触发 zr_xj_015', () => {
    const cand = {
      date: '2026-12-21',
      score: 50,
      auspiciousFactors: [],
      inauspiciousFactors: ['四离日'],
      overallAnalysis: '',
    } as unknown as DateCandidate;
    const feats = extractZeriFeatures(cand);
    expect(feats).toContain('四离');
    const res = evaluateZeriClassics(cand);
    expect(res.evidences.some((e) => e.passageId === 'zr_xj_015')).toBe(true);
  });
});
