/**
 * B1585 永久锁：千里命稿三胞胎例（乙亥/己卯/壬午 三时辰变体）考证与格局对拍
 *
 * 典据（qianli_minggao.txt L3306-3311）：雁峰飘流客函询——青衣婢同日产三孩：
 *  - 女婴（初落）乙亥/己卯/壬午/癸卯：「伤官太重，官星无力，乏印绶制伤保身，
 *    一无可取，本年乙亥伤官更历，恐即夭殇」（寿元域不实装，红线 4）。
 *  - 次男 乙亥/己卯/壬午/丙午：「伤官得禄于卯月，正官得禄于午时，时上丙财，
 *    泄木生火，应作从财格论」。
 *  - 三男 乙亥/己卯/壬午/丁未：「交互得禄且为纯粹化木之格，八字无金，行运又无金，
 *    大贵之徵，出冠多士」（科甲域命局级断言）。
 * 考证：乙亥年卯月壬午日命中 1875-03-21 / 1935-03-07 两案；主锚 1935（成书邻近、
 *   释文「本年乙亥」）；三时辰 癸卯(5-7)/丙午(11-13)/丁未(13-15) 在引擎可复现。
 * 对拍（detectBaziPatterns，b1186 配方 calculateBaziScoring 喂入）：
 *  - 女婴 ws=32.65 → 伤官格 ✓（「伤官太重」方向命中）；
 *  - 三男 ws=25.51 → 从儿格（从食伤=从木）≈ 原书「纯粹化木之格」（语义映射命中，
 *    B1186 从格判据：专旺从弱方向）；
 *  - 次男 ws=20.41 → 原书断从财 vs 引擎识别时上偏财格/财官双美（正格）——
 *    壬禄在亥（年支亥为本气根），引擎按 B1186 书例锚定判据拒绝从格，
 *    **流派分歧诚实登记**（b1298 学派分歧先例），不改判据。
 * 流年 EXAM 通道：三造 1954-63 庚辰运同为 5 年召回——presence-only（B1357 口径）
 *   不区分三命优劣；命局级优劣判据需 n≥2 语证链，本批不实装（红线 4）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring.ts';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns.ts';

const QL = readFileSync(resolve(__dirname, '../../docs/gj/txt/qianli_minggao.txt'), 'utf-8');
const gz = (p: { ganzhi?: string }) => p?.ganzhi ?? '';

function chartOf(iso: string, sex: '男' | '女') {
  return calculateBazi(iso, 121.47, 31.23, 'Asia/Shanghai', sex, false) as unknown as {
    year: { ganzhi?: string }; month: { ganzhi?: string }; day: { ganzhi?: string }; hour: { ganzhi?: string };
  };
}
function patternNames(iso: string, sex: '男' | '女'): string[] {
  const chart = chartOf(iso, sex) as never;
  const scoring = calculateBaziScoring(chart) as never;
  return (detectBaziPatterns(chart, scoring) as Array<{ patternName?: string }>)
    .map((p) => p.patternName ?? '');
}

describe('B1585 三胞胎例 考证与格局对拍', () => {
  it('锁1 考证：乙亥/己卯/壬午 三时辰变体在引擎可复现（1935 主锚）', () => {
    expect([gz(chartOf('1935-03-07 06:00', '女').hour)]).toEqual(['癸卯']);
    expect([gz(chartOf('1935-03-07 12:00', '男').hour)]).toEqual(['丙午']);
    expect([gz(chartOf('1935-03-07 14:00', '男').hour)]).toEqual(['丁未']);
    const base = chartOf('1935-03-07 12:00', '男');
    expect([gz(base.year), gz(base.month), gz(base.day)]).toEqual(['乙亥', '己卯', '壬午']);
  });

  it('锁2 典据锚：三胞胎函询释文与三柱串在场', () => {
    expect(QL).toContain('同日产生三孩');
    expect(QL).toContain('乙亥己卯壬午丙午');
    expect(QL).toContain('乙亥己卯壬午丁未');
    expect(QL).toContain('纯粹化木之格');
    expect(QL).toContain('恐即夭殇');
  });

  it('锁3 女婴：伤官格在场（伤官太重方向命中）', () => {
    const pats = patternNames('1935-03-07 06:00', '女');
    expect(pats).toContain('伤官格');
  });

  it('锁4 三男：从儿格在场（≈原书纯粹化木之格，语义映射）', () => {
    const pats = patternNames('1935-03-07 14:00', '男');
    expect(pats).toContain('从儿格');
  });

  it('锁5 次男：流派分歧登记——壬禄在亥有本气根，引擎不成从财格', () => {
    const pats = patternNames('1935-03-07 12:00', '男');
    expect(pats).not.toContain('从财格');
    expect(pats).toContain('时上偏财格');
  });
});
