/**
 * B1408 永久锁：bazi_study_04 官杀值年×印绶得位科甲通道实装（方向 A·科甲域 FN 池翻转）。
 *
 * 缺口来源：B1360 登记科甲域年级 FN 池 n=2（1666 庚辰造官杀混杂年「中乡榜」+ 蒋邦彦「早登乡榜」），
 *   候选判据「官杀年/财印生扶年」待典据支撑。
 * 典据双源（红线 4）：
 *   ①《渊海子平·论官星》yuanhai_ziping.txt L269-270：「大率官星须得印綬、身旺则发；若无伤官破印，
 *      身不弱者便为贵命……必待印綬、官星旺运可发，必得官」；
 *   ②滴天髓任氏注庚辰造语证（B1360 原例）：「辰运午年，财、印皆有生扶，中乡榜」
 *      （ditiansui_chanwei_clean.txt @14200 区段）——印在支（未/辰本气土）不透干亦算得位。
 * 判据窄口径：流年干正官/七杀透出 ＋（命局干透印 或 月/日支本气为印）；
 *   tier='manifestation'（对齐 B1357 presence-only 裁定：通道信号非登科判别器）。
 * 负对照核验：B1326 造（戊日主，1686-1688 流年干比肩/印，无官杀年）不受影响——FN 登记维持；
 *   B1356 负对照 1776-1780 乙酉戊午造（戊日主）窗内无官杀年——新触发不进入。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/bazi/event_rules_study_migration.ts'), 'utf-8');
const YUANHAI = readFileSync(resolve(__dirname, '../../docs/gj/txt/yuanhai_ziping.txt'), 'utf-8');

const rep = compileFullReport('1631-08-05 22:00', 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男') as never;
const evs = collectReportEventWindows(rep, 40, { fromYear: 1655, toYear: 1675 }).flatMap((e) => e.events);

describe('B1408 bazi_study_04 官杀×印绶科甲通道', () => {
  it('锁1 源码：判据窄口径（官杀透干门 + 印绶得位双路）与 manifestation tier 在场', () => {
    expect(SRC).toContain("id: 'bazi_study_04'");
    expect(SRC).toContain("ys !== '正官' && ys !== '七杀'");
    expect(SRC).toContain('ganYinInChart(ctx) || yinZhiBenQi(ctx)');
    expect(SRC).toMatch(/bazi_study_04[\s\S]{0,400}tier: 'manifestation'/);
    expect(SRC).toContain('《渊海子平》·论官星');
  });

  it('锁2 典据锚：《渊海子平》「官星须得印綬…身旺则发」原文在场', () => {
    expect(YUANHAI).toContain('大率官星须得印綬、身旺则发');
    expect(YUANHAI).toContain('必待印綬、官星旺运可发');
  });

  it('锁3 行为：1666 丙午（七杀透干+月/日支本气印）EXAM 在场 = B1360 FN 翻转为 TP', () => {
    const hits = evs.filter((w) => w.year === 1666 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    expect(hits.length).toBeGreaterThan(0);
    const ev = hits.map((h) => h.evidence?.join('')).join('');
    expect(ev).toMatch(/七杀透出，官星值年/);
    expect(ev).toMatch(/印绶得位/);
  });

  it('锁4 1666 翻转证据归因：study_04 证据链（官杀+印绶），非 study_01/02 文昌通道混入', () => {
    const hits = evs.filter((w) => w.year === 1666 && w.eventType === 'EXAM_CERTIFICATION' && w.sourceSystems?.includes('bazi'));
    const ev = hits.map((h) => h.evidence?.join('')).join('');
    expect(ev).not.toMatch(/文昌|学堂/); // 庚日 1666 丙午：午非文昌(亥)/学堂(巳)位——证据必须纯 study_04
  });
});
