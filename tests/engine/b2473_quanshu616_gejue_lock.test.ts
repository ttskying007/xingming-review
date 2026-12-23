/** B2473 锁：紫微全书第616篇戊段歌诀+后半实装
 *
 * 歌诀原文：「巳亥紫府相加会，左右扶持福不轻；更加化吉为全美，富贵双全到终生。」
 * 后半原文：「此贪居巳亥遇昌曲，虽富贵不久。」
 * 实装两格局：
 * ①「巳亥紫府相加会」superior：命居巳亥+紫微三方+天府三方+左辅/右弼同命宫（新增
 *   any_star_in_palace 条件类型=starNames 任一星在指定宫 OR 语义）；break=命宫有煞。
 *   探针：4 干支×12月×12时×29日 扫描可达（甲子 2/4 h10 命巳等；稀有 ~1-2%）。
 * ②「贪居巳亥昌曲」inferior：命居巳亥+贪狼坐命+昌曲同宫（探针 432 盘 2 触发）。
 * 诚实登记（不实装项）：戊段「日月化忌反吉」（韫龄注「在一定情况下是对的」语义不稳）、
 * 「女人限逢丧吊产妇严防」（限运层+现代适配争议）、「帝居辰戌太岁限逢主灾凶」（韫龄注
 * 「此论并不准确」明确否定）——三者均不实装。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { detectPatterns, ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const SRC = resolve(__dirname, '../../src/engine/ziwei/ziwei_patterns.ts');

describe('B2473 第616篇歌诀/后半锁', () => {
  it('锁1 any_star_in_palace 条件类型在案（OR 语义）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain('"any_star_in_palace"');
    expect(src).toContain('B2473');
  });

  it('锁2 巳亥紫府相加会：甲子 2/4 h10 盘触发 superior 无破', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 2, lunarDay: 4, hour: 10, yearGan: '甲', yearZhi: '子', gender: 'male' });
    expect(['巳', '亥']).toContain(chart.palaces[chart.mingGong].dizhi);
    const p = detectPatterns(chart).find((x) => x.name === '巳亥紫府相加会');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('superior');
    expect(p!.broken).toBeFalsy();
  });

  it('锁3 贪居巳亥昌曲：丁卯 5/15 h1 盘触发 inferior', () => {
    const chart = calculateZiweiChart({ lunarYear: 1987, lunarMonth: 5, lunarDay: 15, hour: 1, yearGan: '丁', yearZhi: '卯', gender: 'male' });
    const p = detectPatterns(chart).find((x) => x.name === '贪居巳亥昌曲');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('inferior');
  });

  it('锁4 白名单收录 2 名 + 戊段恰 4 格（B2472 两+B2473 两）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain("'巳亥紫府相加会', '贪居巳亥昌曲'");
    const names = ZIWEI_PATTERNS.filter((p) => p.source.includes('戊段')).map((p) => p.name);
    expect(names.sort()).toEqual(['巳亥紫府相加会', '昌曲阳地', '禄朝垣', '贪居巳亥昌曲'].sort());
  });
});
