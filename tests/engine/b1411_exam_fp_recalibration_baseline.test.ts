/**
 * B1411 永久锁：科甲域 FP 面重量化基线（bazi_study_04 加入后的标定池复核）。
 *
 * 背景：B1355 登记琼林造 EXAM 泛化率 ≈1.07 年次/年（31 年次/29 年），B1356 负对照
 * 1775-1780「屡困秋闱」实有 3 触发年，B1361 丁未运负锚窗 presence>5 护栏。
 * B1408 实装 study_04（官杀×印绶，窄口径）后重量化：
 *   ①琼林造 1758-1786：22 年次（0.76/年）——低于 B1355 时基线，泛化率未恶化；
 *   ②乙酉戊午造负对照 1775-1780：仍仅 {1775,1776,1777}——study_04 零新增（戊日主窗内无官杀年）；
 *   ③丙寅造丁未运 1776-1786：7 个触发年 ≥6——维持 B1361 presence>5 护栏之上。
 * 结论：study_04 为「FN 池清零收益、FP 面零膨胀」的净改善实装（P1→P2 收敛登记）。
 * 本锁固化重量化基线，防未来判据漂移导致负对照窗恶化（漂移须显式重审本锁）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

function baziExamYears(birth: string, from: number, to: number): number[] {
  const rep = compileFullReport(birth, 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
  const evs = collectReportEventWindows(rep, 60, { fromYear: from, toYear: to }).flatMap((e) => e.events);
  return [...new Set(evs
    .filter((w) => w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'))
    .map((w) => w.year))].sort((a, b) => a - b);
}

describe('B1411 科甲域 FP 面重量化基线（study_04 后）', () => {
  it('锁1：琼林造 1758-1786 EXAM 年次 ≤29（密度 ≤1.0/年，B1355 泛化率未恶化）', { timeout: 180_000 }, () => {
    const years = baziExamYears('1748-06-20 14:00', 1758, 1787);
    expect(years.length).toBeLessThanOrEqual(29);
    expect(years.length).toBeGreaterThan(0); // 非空洞：1781 TP 年在场
    expect(years).toContain(1781);
  });

  it('锁2：乙酉戊午造负对照 1775-1780 = {1775,1776,1777}（study_04 零新增）', { timeout: 180_000 }, () => {
    const years = baziExamYears('1765-06-01 08:00', 1775, 1781).filter((y) => y <= 1780);
    expect(years).toEqual([1775, 1776, 1777]);
  });

  it('锁3：丙寅造丁未运负锚 1776-1786 触发年 ≥6（B1361 presence>5 护栏维持）', { timeout: 180_000 }, () => {
    const years = baziExamYears('1752-04-18 16:00', 1776, 1787);
    expect(years.length).toBeGreaterThanOrEqual(6);
  });
});
