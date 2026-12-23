/**
 * B1332 锁：滴天髓丁酉造/甲午造年级科甲真值对拍（科名星 TP 池达 n=5）
 *
 * 来源：docs/gj/txt/ditiansui_chanwei_clean.txt @63551/@87886 附近：
 * ① 丁酉造（丁酉 乙巳 戊午 丙辰）：「丁丑年湿土生金晦火，又全会金局，发甲入词林，
 *    盖运在辛丑，正岁运皆宜也。」定锚 1777-05-29 辰时（1717 候选逐日扫描无解）。
 *    引擎大运 辛丑@1815 与原文「运在辛丑」直接互证。
 *    真值：1817 丁丑年发甲（40 岁，辛丑运）。
 * ② 甲午造（甲午 丙寅 辛酉 己丑）：「癸酉年登科」「辛运己卯年发甲入词林」。
 *    定锚 1774-02-17 丑时（1714 候选无解）。
 *    真值：1813 癸酉年登科（39 岁）；1819 己卯年发甲（45 岁；引擎辛未运@1820 与原文
 *    「辛运」边界差一年，起运尾数近似，诚实注记）。
 *
 * 对拍结果：
 * - 1817 七政科名星（丁年→火星）处丑宫得地 28/29 采样日 EXAM 在场 = TP；
 *   bazi 天乙贵人+印星透出（study_01 强引动）在场 = TP。
 * - 1813 七政科名星（甲年→木星）处未宫得地 19/3x EXAM 在场 = TP；bazi 缺席（FN）。
 * - 1819 bazi 流年干印星透出 EXAM 在场 = TP；qizheng 缺席（FN）。
 * **七政科名星判据本真值 TP 池 n=5**（案例 A 2002、状元 1756、知县 1726、丁酉 1817、
 * 甲午 1813）——B1324 挂起的 FP 候选面收紧标定门槛（n≥5）达成，B1333 开批。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

describe('B1332 丁酉造/甲午造年级科甲真值对拍', () => {
  const repD = compileFullReport('1777-05-29 08:00', 114.3, 30.6, {
    useTrueSolarTime: false,
  } as never, 'Asia/Shanghai', '男');
  const evD = collectReportEventWindows(repD as never, 40, { fromYear: 1778, toYear: 1857 })
    .flatMap((e) => e.events);
  const repM = compileFullReport('1774-02-17 01:30', 114.3, 30.6, {
    useTrueSolarTime: false,
  } as never, 'Asia/Shanghai', '男');
  const evM = collectReportEventWindows(repM as never, 40, { fromYear: 1775, toYear: 1854 })
    .flatMap((e) => e.events);

  it('锁1：丁酉造大运辛丑@1815 与原文「丁丑年发甲，运在辛丑」互证', () => {
    const lucks = (repD as { baziChart: { majorLucks: Array<{ ganzhi: string; startYear: number }> } }).baziChart.majorLucks;
    expect(lucks.find((l) => l.ganzhi === '辛丑')!.startYear).toBe(1815);
  });

  it('锁2：丁酉造 1817（丁丑）发甲真值年 bazi+qizheng EXAM 双系在场（TP）', () => {
    const exam = evD.filter((w) => w.year === 1817 && w.eventType === 'EXAM_CERTIFICATION');
    const sys = new Set(exam.flatMap((w) => w.sourceSystems ?? []));
    expect(sys.has('bazi')).toBe(true);
    expect(sys.has('qizheng')).toBe(true);
    const kz = exam.find((w) => w.sourceSystems?.includes('qizheng'))!;
    expect(kz.evidence.join('')).toContain('定科名星');
  });

  it('锁3：甲午造 1813（癸酉）登科真值年七政科名 EXAM 在场（TP，bazi 缺席=FN）', () => {
    const exam = evM.filter((w) => w.year === 1813 && w.eventType === 'EXAM_CERTIFICATION');
    const sys = new Set(exam.flatMap((w) => w.sourceSystems ?? []));
    expect(sys.has('qizheng')).toBe(true);
    expect(sys.has('bazi')).toBe(false);
    expect(exam.find((w) => w.sourceSystems?.includes('qizheng'))!.evidence.join('')).toContain('定科名星');
  });

  it('锁4：甲午造 1819（己卯）发甲真值年 bazi EXAM 在场（TP，印星引动）', () => {
    const exam = evM.filter((w) => w.year === 1819 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(exam.length).toBeGreaterThan(0);
    expect(exam[0].evidence.join('')).toContain('印星');
  });
});
