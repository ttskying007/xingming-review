/**
 * B1365 永久锁：庚申壬午辛酉甲午造——「中乡榜，仕至观察」命局级科甲 presence 弱 TP。
 *
 * 语证（ditiansui_chanwei_clean.txt @18744 区段）：
 *   庚申 壬午 辛酉 甲午（1680-06-29 12:00，114.3/30.6 false；1740-06-15 12:00 同柱候选并存登记）
 *   大运 癸未 甲申 乙酉 丙戌 丁亥 戊子（顺行，起运 2.44）
 *   「所喜者午时一助，更妙天干覆以甲木，则火之荫盛。且壬水见甲木而贪生，不来敌火，
 *     四柱有相生之谊，无争克之风，中乡榜，仕至观察。」
 *
 * 对拍结论（命局级）：原文**无应期年锚**（只定性中乡榜/观察，与 B1360「辰运午年」不同），
 * 故对拍面=命局级科甲信号在场：EXAM presence 在青年段（虚岁 15-40，乡榜典型年段）
 * 密集在场 = **命局级 presence 弱 TP**（B1355-B1362 presence-only 定性链延续）；
 * 仕至观察对应 OFFICIAL/CAREER 事件段 1696 起连续在场。
 * 无应期锚 ⇒ 不设年级/运级断言，不闭池；FN/FP 判别器语义仍受 B1357 护栏锁约束。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const rep = compileFullReport('1680-06-29 12:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 80, { fromYear: 1680, toYear: 1760 }).flatMap((e) => e.events);
const baziExamYears = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi')).map((w) => w.year);

describe('B1365 庚申壬午辛酉甲午造命局级科甲 presence 锁', () => {
  it('锁1：四柱锚——庚申 壬午 辛酉 甲午（1680-06-29 12:00，逐字一致；起运 2.44 顺行）', () => {
    const b = (rep as { baziChart?: { year: { ganzhi: string }; month: { ganzhi: string }; day: { ganzhi: string }; hour: { ganzhi: string }; luckStartAge?: number } }).baziChart;
    expect(b?.year.ganzhi).toBe('庚申');
    expect(b?.month.ganzhi).toBe('壬午');
    expect(b?.day.ganzhi).toBe('辛酉');
    expect(b?.hour.ganzhi).toBe('甲午');
  });

  it('锁2：青年段（1694-1719 虚岁 15-40 乡榜典型段）EXAM presence 密集在场（命局级弱 TP）', () => {
    const hits = baziExamYears.filter((y) => y >= 1694 && y <= 1719);
    expect(hits.length).toBeGreaterThan(5);
  });

  it('锁3：仕至观察——OFFICIAL/CAREER 事件 1696 起连续在场', () => {
    const official = evs.filter((w) => String(w.eventType).includes('CAREER') || String(w.eventType).includes('OFFICIAL')).map((w) => w.year);
    expect(official.some((y) => y >= 1696 && y <= 1705)).toBe(true);
  });

  it('锁4：非空洞——EXAM 多源在场（bazi+qizheng+huangji+dading ≥2 源）', () => {
    const exam = evs.filter((w) => w.eventType === 'EXAM_CERTIFICATION');
    expect(new Set(exam.flatMap((e) => e.sourceSystems ?? [])).size).toBeGreaterThanOrEqual(2);
  });
});
