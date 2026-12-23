/**
 * B1362 永久锁：戊戌癸亥两气成象造——丙寅运登科甲运级弱 TP（B1361 延伸，n=2）。
 * 语证（ditiansui_chanwei_clean.txt @27330 区段）：
 *   戊戌 癸亥 戊戌 癸亥（1658-11-29 22:00，114.3/30.6 false；1718-11-15 同柱候选并存登记）
 *   大运 甲子 乙丑 丙寅 丁卯 戊辰 己巳（顺行，起运 2.41）
 *   「此水土各半，两气成象……运至丙寅，寒逢阳，运登科甲，仕至郡守」
 * 对拍结论（运级）：丙寅运窗（≈1679-1689 虚岁 22-32，登科甲典型年段）
 *   EXAM presence 8 年在场 = **运级弱 TP 第 2 例**（B1361 丙寅造同质）；
 *   与 B1357/B1361 合并裁定：bazi EXAM presence-only 背景信号定性在正负锚下稳定，
 *   无可分离阈值，不实装判别器。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1658-11-29 22:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 40, { fromYear: 1670, toYear: 1700 }).flatMap((e) => e.events);
const examYears = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi')).map((w) => w.year);

describe('B1362 戊戌癸亥造丙寅运登科甲弱 TP 锁', () => {
  it('锁1：四柱锚——戊戌 癸亥 戊戌 癸亥（1658-11-29 22:00，逐字一致）', () => {
    const b = (rep as { baziChart?: { year: { ganzhi: string }; month: { ganzhi: string }; day: { ganzhi: string }; hour: { ganzhi: string } } }).baziChart;
    expect(b?.year.ganzhi).toBe('戊戌');
    expect(b?.month.ganzhi).toBe('癸亥');
    expect(b?.day.ganzhi).toBe('戊戌');
    expect(b?.hour.ganzhi).toBe('癸亥');
  });

  it('锁2：丙寅运窗（1679-1689「运登科甲」）EXAM presence 在场（运级弱 TP n=2）', () => {
    const hits = examYears.filter((y) => y >= 1679 && y <= 1689);
    expect(hits.length).toBeGreaterThan(0);
  });

  it('锁3：非空洞——全程 EXAM 事件多源在场（背景信号连续）', () => {
    const exam = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION');
    expect(exam.length).toBeGreaterThan(0);
    expect(new Set(exam.flatMap((e) => e.sourceSystems ?? [])).size).toBeGreaterThan(1);
  });
});
