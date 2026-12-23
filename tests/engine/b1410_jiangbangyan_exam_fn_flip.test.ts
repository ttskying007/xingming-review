/**
 * B1410 永久锁：蒋邦彦「早登乡榜」科甲 FN 翻转为 TP（科甲域 FN 池清零）。
 *
 * 缺口来源：B1351/B1355 登记「早登乡榜（早运辛巳/壬午内）EXAM 缺席」= 科甲域运级 FN；
 * B1355 裁定「蒋邦彦 FN 属该造判据未触发的个案缺口」。
 * B1408 实装 bazi_study_04（流年官杀透干×印绶得位，《渊海子平·论官星》+ 滴天髓语证）后：
 *   蒋邦彦造（1880-03-14 02:00，庚辰 己卯 壬寅 辛丑，壬水日主，命局透庚偏印/辛正印）
 *   早运 1887-1906 内官杀年（戊子1888/己丑1889/戊戌1898/己亥1899…）全部点亮 study_04
 *   ——「早登乡榜」FN → TP（运级，宽口径 presence）。
 * 语证（千里命稿 offset≈94121）：「蒋君幼年穷困。劬学无遗。早登乡榜。壬运入仕版。」
 * 运级语证无具体年份（诚实登记：锁早运窗 presence>0，不锁单年应期）。
 * 科甲域 bazi 侧 FN 池现状：年级 0（B1360 已翻转）+ 运级 0（本例翻转）→ **池清零**。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1880-03-14 02:00', 120.16, 30.29, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 60, { fromYear: 1885, toYear: 1907 }).flatMap((e) => e.events);
const examYears = evs
  .filter((w) => w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'))
  .map((w) => w.year);

describe('B1410 蒋邦彦「早登乡榜」FN→TP 翻转（科甲域 FN 池清零）', () => {
  it('锁1：四柱锚——庚辰 己卯 壬寅 辛丑（1880-03-14 02:00，B1351 同锚点不漂移）', () => {
    const b = (rep as { baziChart?: { year: { ganzhi: string }; month: { ganzhi: string }; day: { ganzhi: string }; hour: { ganzhi: string } } }).baziChart;
    expect(b?.year.ganzhi).toBe('庚辰');
    expect(b?.month.ganzhi).toBe('己卯');
    expect(b?.day.ganzhi).toBe('壬寅');
    expect(b?.hour.ganzhi).toBe('辛丑');
  });

  it('锁2：早运（1887-1906，庚辰/辛巳运）bazi EXAM presence>0 = 「早登乡榜」TP（运级宽口径）', () => {
    const early = examYears.filter((y) => y >= 1887 && y <= 1906);
    expect(early.length).toBeGreaterThan(0);
  });

  it('锁3：归因——早运 EXAM 至少一年为 study_04 证据链（官杀值年+印绶），非文昌通道', () => {
    const hits = evs.filter((w) => w.year === 1888 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBeGreaterThan(0);
    const ev = hits.map((h) => h.evidence?.join('')).join('');
    expect(ev).toMatch(/官星值年/);
    expect(ev).toMatch(/印绶/);
    expect(ev).not.toMatch(/文昌|学堂/);
  });
});
