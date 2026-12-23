/**
 * B1341 锁：bazi 侧死亡年召回缺口定因归档（health FN 登记锁）
 *
 * 现状：health truth 池 n=6+1FN，bazi 侧 FN 2（琼林 1786、妓女造 1932）、
 * qizheng 侧 6/7 全召回——跨系互补格局。
 *
 * 定因（B1341 探针）：
 * 1. 妓女造 1932：useTrueSolarTime 默认口径下 bazi HEALTH 在场，证据「流年【壬申】
 *    干【壬】属忌神【水】；大运【壬午】同党助忌，岁运结党；忌神得势辗转相攻，
 *    防健康受损/凶祸」——判据存在且与原文「一片汪洋，丙火歼灭，恐防其寿」机理同构；
 *    FN 根因=useTrueSolarTime:false 权威口径下日柱漂移（乙卯→语证 vs 丙辰→真太阳时），
 *    忌神判定随之翻转。属口径敏感，非规则缺失。
 * 2. 琼林造 1786：亡年 bazi 全正向信号（CAREER/WEALTH/EXAM/BIRTH），无 health 族
 *    触发——判据未覆盖该四柱构型，诚实登记，无一般性语证不实装（B1243 红线）。
 *
 * 本锁为 FN 档案锁（b990 体例）：未来任何 health 域改动若使 FN 翻转须显式更新本锁。
 */
import { describe, expect, it } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

// 模块级单次编译（历史命例全量 compile >30s）
const qiongRep = compileFullReport('1748-06-20 14:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const qiongEvents = collectReportEventWindows(qiongRep, 40, { fromYear: 1784, toYear: 1788 }).flatMap((e) => e.events);

const jinvRepDefault = compileFullReport('1905-03-17 00:00', 121.47, 31.23, {} as never, 'Asia/Shanghai', '女') as never;
const jinvDefaultEvents = collectReportEventWindows(jinvRepDefault, 40, { fromYear: 1930, toYear: 1934 }).flatMap((e) => e.events);

const jinvRepFalse = compileFullReport('1905-03-17 00:00', 121.47, 31.23, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '女') as never;
const jinvFalseEvents = collectReportEventWindows(jinvRepFalse, 40, { fromYear: 1930, toYear: 1934 }).flatMap((e) => e.events);

describe('B1341 bazi 侧死亡年召回缺口定因归档', () => {
  it('锁1：妓女造 1932——默认口径 bazi HEALTH「岁运结党」判据在场（机理存在证明）', () => {
    const hits = jinvDefaultEvents.filter((w) => w.year === 1932 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].evidence.join('')).toContain('岁运结党');
  });

  it('锁2：妓女造 1932——useTrueSolarTime:false 权威口径 bazi HEALTH 缺席（FN 口径敏感性定因）', () => {
    const hits = jinvFalseEvents.filter((w) => w.year === 1932 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBe(0);
  });

  it('锁3：琼林造 1786——bazi HEALTH 缺席（FN 档案：判据未覆盖，无语证不实装）', () => {
    const hits = qiongEvents.filter((w) => w.year === 1786 && w.eventType === 'HEALTH_EVENT' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBe(0);
  });
});
