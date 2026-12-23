/**
 * B1329 锁：历史命例主轴寿程夹逼 + 滴天髓状元造 dated 对拍
 *
 * 背景（B1329 审计发现）：
 * 1. collectReportEventWindows 默认「近 40 年」窗以当前年锚定，对历史命例（如 1730 年生人）
 *    整窗落到寿程之外；铁板天四声轴外推更可达 2035（年龄 305+）。修复：
 *    ① 主轴窗寿程上界（出生年+80）夹逼 + 历史命例回退寿程末 40 年窗；
 *    ② 铁板事件过滤 [出生年, 寿程上界]。在世命主行为完全不变（b376 等既有锁守此不变量）。
 * 2. 状元造（庚戌 乙酉 甲寅 庚午，1730-09-29 午时）真值「子运辰年大魁天下」
 *    （丙辰年 1756，26 岁，戊子运）——**七政 B1324 科名星判据命中（TP）**：庚年生→金星科名，
 *    1756 丙辰流月金星处亥宫庙旺得地。科名星判据第 2 个本真值 TP 检验例（继案例 A 2002），
 *    B1324 实装的泛化性获古籍古例独立佐证。
 * 3. 八字子平通道（analyzeBaziMonthlyEvents）1756 无 EXAM 窗 → bazi 域诚实 FN：
 *    机理「子运冲破火局去午旺神 + 辰年湿土泄火拱子」为任氏单例批注（同 B1326 裁定），
 *    无一般性法则语证，不实装。
 * 来源：docs/gj/txt/ditiansui_chanwei_clean.txt（B1328 干净底本）
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine';

describe('B1329 历史命例寿程夹逼与状元造对拍', () => {
  // 庚戌 乙酉 甲寅 庚午（1730-09-29 午时，甲日庚午时五鼠遁自洽）
  const report = compileFullReport('1730-09-29 11:30:00', 114.3, 30.6, {
    useTrueSolarTime: false,
  } as never, 'Asia/Shanghai', '男');
  const lifespanEnd = 1730 + 80; // 1810

  it('锁1：默认主轴窗不得产出寿程上界（出生年+80）之后的未来年伪事件（含铁板外推轴）', () => {
    const events = collectReportEventWindows(report).flatMap((e) => e.events);
    const future = events.filter((w) => w.year > lifespanEnd);
    expect(future).toEqual([]);
    // 寿程内仍有事件（回退寿程末 40 年窗而非全空）
    const inLife = events.filter((w) => w.year >= 1730 && w.year <= lifespanEnd);
    expect(inLife.length).toBeGreaterThan(0);
  });

  it('锁2：状元真值年 1756（丙辰，26 岁戊子运）七政科名星 EXAM 在场（TP，科名泛化第 2 例）', () => {
    const events = collectReportEventWindows(report, 40, { fromYear: 1734, toYear: 1830 })
      .flatMap((e) => e.events);
    const exam = events.filter(
      (w) => w.year === 1756 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('qizheng'),
    );
    expect(exam.length).toBeGreaterThan(0);
    expect(exam[0].evidence.join('')).toContain('定科名星');
  });

  it('锁3：八字子平通道 1756 戊子运无 EXAM 窗（bazi 域诚实 FN，判据不实装）', () => {
    const chart = (report as { baziChart: never }).baziChart as never;
    const r = analyzeBaziMonthlyEvents({
      chart, birthYear: 1730, year: 1756, dayunGanZhi: '戊子', sex: 'male',
    } as never) as { yearlyWindows: Array<{ eventType: string }> };
    const exam = (r.yearlyWindows ?? []).filter((w) => w.eventType === 'EXAM_CERTIFICATION');
    expect(exam).toEqual([]);
  });
});
