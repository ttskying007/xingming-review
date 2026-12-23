/**
 * B1360 永久锁：庚辰造科甲域年级 FN（bazi 侧）——滴天髓 @14260 语证。
 * 语证（ditiansui_chanwei_clean.txt @14200 区段）：
 *   辛未 乙未 庚辰 丁亥（1631-08-05 22:00，114.3/30.6 false）
 *   大运 甲午 癸巳 壬辰 辛卯 庚寅 己丑（逆行）「辰运午年，财印皆有生扶，中乡榜」
 * 历法+运程双契合唯一解：1631-08-05（辛未年未月庚辰日丁亥时；起运 9.64 逆 →
 *   辰运 1661.2-1671.2 含丙午 1666 虚岁 36）。
 *   1691-07-21 同柱候选被排除：辰运 1715.8-1725.8 不含任何午年（甲午 1714 差 1.8 年）。
 * 对拍结论（B1408 更新）：1666 丙午原为科甲域年级 FN（bazi 侧第 1 例档案锁）。
 *   B1408 依《渊海子平·论官星》「官星须得印綬则发」+ 本例语证「财、印皆有生扶，中乡榜」
 *   实装 bazi_study_04（流年官杀透干×印绶得位）→ 1666 翻转为 TP：流年干丙七杀透出、
 *   月支未/日支辰本气戊己土印绶得位（财印皆有生扶的引擎化：印在支不透干亦算得位）。
 *   蒋邦彦「早登乡榜」（B1351）仍待核：若有语证年份未亮保持登记。
 *   七政科名星背景信号连续年在场（presence 泛化，B1357 标定口径）不变。
 * FN 锁体例（b990）→ B1408 翻转更新：原 expect(0) 档案锁依语证+典据实装后翻转，
 *   翻转时锁体改为 TP 断言并附语证（体例要求显式更新并附语证，已附）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1631-08-05 22:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 40, { fromYear: 1655, toYear: 1675 }).flatMap((e) => e.events);

describe('B1360 庚辰造科甲域年级 FN 锁', () => {
  it('锁1：四柱锚——辛未 乙未 庚辰 丁亥（1631-08-05 22:00，逐字一致）', () => {
    const b = (rep as { baziChart?: { year: { ganzhi: string }; month: { ganzhi: string }; day: { ganzhi: string }; hour: { ganzhi: string } } }).baziChart;
    expect(b?.year.ganzhi).toBe('辛未');
    expect(b?.month.ganzhi).toBe('乙未');
    expect(b?.day.ganzhi).toBe('庚辰');
    expect(b?.hour.ganzhi).toBe('丁亥');
  });

  it('锁2：1666（丙午·辰运午年·中乡榜）bazi EXAM 在场 = TP（B1408 由 FN 翻转，study_04 官杀×印绶判据）', () => {
    const hits = evs.filter((w) => w.year === 1666 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBeGreaterThan(0); // B1408 翻转：原 FN 档案锁，语证+典据实装后翻转（见文件头注释）
    const ev = hits.map((h) => h.evidence?.join('')).join('');
    expect(ev).toMatch(/官星值年/);
    expect(ev).toMatch(/印绶/);
  });

  it('锁3：非空洞——同域正向背景信号在场（1655-1675 EXAM 事件存在且七政科名星源连续）', () => {
    const exam = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION');
    expect(exam.length).toBeGreaterThan(0);
    const systems = new Set(exam.flatMap((e) => e.sourceSystems ?? []));
    expect(systems.has('qizheng')).toBe(true);
  });
});
