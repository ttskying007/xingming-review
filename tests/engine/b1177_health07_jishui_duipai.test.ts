/**
 * B1177 永久锁：bazi_health_07 岁运双忌（忌神结党）HEALTH_EVENT 规则
 *
 * 语证：《滴天髓阐微》何知章任注（docs/gj/txt/ditiansui_chanwei.txt L3053）
 * 「岁运又不来扶喜抑忌，又不与忌神结党者……岁运又党助忌神，伤我喜神，
 *   辗转相攻，凶祸多端，到老不吉」；L3028「岁运不逢忌神无害，一遇忌神必凶」。
 *
 * 判据：流年干或支五行 = yongshen.jiShen，且大运干或支五行同党（= jiShen）。
 * 定量标定（B1175 15 例生卒真值库，时辰占位 12:00 口径）：
 *  - 卒年触发 5/15 = 33.3%（蒋 1975 / 周 1976 / 孙 1925 / 慈禧 1908 / 曾国藩 1872）
 *  - 全期触发率 11.8% = 双忌年基线（B1177 探针实测），卒年富集 2.8×
 *  - 毛 1976 卒年不触发（忌水，丙辰火土双非忌）——防择优偏差锚
 *  - 单忌年（干忌 26.7%/支忌 33.3% vs 基线 20%/19%）富集不足 2×，不采
 *  - 岁运并临卒年判据 B1176 已标定阴性（1/16），本规则为 HEALTH 凶窗信号，
 *    非卒年充要判据，输出语义为「可能/风险」，不写必然断语。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { HEALTH_RISK_EVENT_RULES } from '../../src/engine/bazi/event_rules_health_risk.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { analyzeYongShen } from '../../src/engine/bazi/bazi_yongshen.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const CORPUS = resolve(__dirname, '../../docs/gj/txt/ditiansui_chanwei.txt');

function buildCase(date: string) {
  const chart = calculateBazi(`${date} 12:00`, 0, 0, 'Asia/Shanghai', '男', false) as ReturnType<typeof calculateBazi>;
  const yongshen = analyzeYongShen(chart as never, calculateBaziScoring(chart as never));
  return { chart, yongshen };
}

function runYear(chart: ReturnType<typeof calculateBazi>, yongshen: unknown, birthYear: number, year: number, dayunGanZhi: string) {
  const res = analyzeBaziMonthlyEvents({ chart: chart as never, birthYear, year, dayunGanZhi, sex: '男', yongshen } as never) as unknown as {
    yearlyWindows: Array<{ systemDetails: Array<{ ruleIds: string[] }> }>;
  };
  return (res.yearlyWindows || []).some((w) => (w.systemDetails || []).some((d) => (d.ruleIds || []).includes('bazi_health_07')));
}

describe('B1177 bazi_health_07 岁运双忌', () => {
  it('语证锚点：阐微 L3053 岁运党助忌神原文在库', () => {
    const text = readFileSync(CORPUS, 'utf-8');
    expect(text).toContain('岁运又党助忌神，伤我喜神，辗转相攻，凶祸多端');
  });

  it('规则注册：bazi_health_07 存在且 id 唯一', () => {
    const hits = HEALTH_RISK_EVENT_RULES.filter((r) => r.id === 'bazi_health_07');
    expect(hits).toHaveLength(1);
    const r = hits[0];
    expect(r.eventType).toBe('HEALTH_EVENT');
    expect(r.source).toContain('ditiansui_chanwei.txt L3053');
    expect(r.description).toContain('2.8');
    expect(r.description).toContain('1.78'); // B1181 复标定 40 例富集衰减标注（诚实化）
    expect(r.baseProbability).toBe(0.38);
    const ids = HEALTH_RISK_EVENT_RULES.map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('判据语义：缺 yongshen 或缺大运不触发（fail-safe）', () => {
    const { chart, yongshen } = buildCase('1887-10-31'); // 蒋介石，忌=木
    expect((yongshen as { jiShen: string }).jiShen).toBe('木');
    // 无大运
    expect(runYear(chart, yongshen, 1887, 1975, '')).toBe(false);
    // 有大运但缺 yongshen
    expect(runYear(chart, null, 1887, 1975, '壬寅')).toBe(false);
  });

  it('真值对拍：蒋 1975 乙卯×壬寅运触发；毛 1976 丙辰×丙辰运不触发（防择优锚）', () => {
    const jiang = buildCase('1887-10-31');
    expect(runYear(jiang.chart, jiang.yongshen, 1887, 1975, '壬寅')).toBe(true);
    const mao = buildCase('1893-12-26'); // 忌=水
    expect((mao.yongshen as { jiShen: string }).jiShen).toBe('水');
    expect(runYear(mao.chart, mao.yongshen, 1893, 1976, '丙辰')).toBe(false);
  });

  it('B1180 稳健性锚：25 例真值复标定 2.15×（新命中梁启超 1929 丁卯×戊申运）', () => {
    const lqc = buildCase('1873-02-23');
    expect(runYear(lqc.chart, lqc.yongshen, 1873, 1929, '戊申')).toBe(true);
  });

  it('台账存档：B1175/76/B1177 条目在档', () => {
    const ledger = readFileSync(resolve(__dirname, '../../docs/问题发现台账.md'), 'utf-8');
    expect(ledger).toContain('B1175+B1176');
    expect(ledger).toContain('岁运并临判据决定性标定');
  });
});
