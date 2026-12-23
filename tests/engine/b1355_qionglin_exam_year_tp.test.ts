/**
 * B1355 永久锁：琼林造科甲域年级 TP（滴天髓 @46902 同例扩展，锚点复用 B1341）。
 * 语证（ditiansui_chanwei_clean.txt @46902）：
 *   戊辰 戊午 戊申 己未（1748-06-20 14:00 绍兴 114.3/30.6 false）
 *   「庚申运，早采芹香；辛酉运辛丑年，饮鹿鸣，宴琼林，云程直上」
 *   → 辛丑 = 1748+33 = 1781 年级科甲真值。
 * 对拍结论：1781 EXAM_CERTIFICATION（bazi：流年逢文昌/学堂/贵人）在场 = **年级 TP**；
 *   科甲域与婚域负向池（B1350 全 FN 闭合）性质不同：正向域在年级锚在场时召回有效，
 *   蒋邦彦「早登乡榜」FN 属该造判据未触发个案，非全域结构性缺陷。
 * 诚实登记：1758-1786 bazi EXAM 命中 31 年次 vs 语证 2-3 年 → 泛化率高（FP 侧），
 *   与 B1333 七政科名 FP 面标定同病，bazi 侧标定待更多语证年锚（池开放，不实装阈值）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1748-06-20 14:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 40, { fromYear: 1758, toYear: 1786 }).flatMap((e) => e.events);

describe('B1355 琼林造科甲域年级 TP 锁', () => {
  it('锁1：1781（辛丑）EXAM_CERTIFICATION bazi 在场（年级 TP）', () => {
    const hits = evs.filter((w) => w.year === 1781 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.map((h) => h.evidence.join('')).join('')).toMatch(/文昌|学堂/);
  });

  it('锁2：非空洞——同域正向事件在场（1758-1786 EXAM 总量>0 且含多源）', () => {
    const exam = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION');
    expect(exam.length).toBeGreaterThan(0);
    const systems = new Set(exam.flatMap((e) => e.sourceSystems ?? []));
    expect(systems.size).toBeGreaterThan(1); // bazi + 七政/铁板等
  });

  it('锁3：四柱复核——戊辰 戊午 戊申 己未（B1341 同锚点；B2454 真值同步：baziChart 为对象结构 year/month/day/hour 各带 ganzhi，无 pillars 数组）', () => {
    const bc = (rep as { baziChart?: { year?: { ganzhi?: string }; month?: { ganzhi?: string }; day?: { ganzhi?: string }; hour?: { ganzhi?: string } } }).baziChart;
    expect(`${bc?.year?.ganzhi} ${bc?.month?.ganzhi} ${bc?.day?.ganzhi} ${bc?.hour?.ganzhi}`).toBe('戊辰 戊午 戊申 己未');
  });
});
