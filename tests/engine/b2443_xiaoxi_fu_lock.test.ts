/**
 * B2443：渊海子平《珞琭子消息赋》@53570 语证实装锁（6 判 8 例）
 * 引语唯一性预检：全部 6 引语在 docs/gj/txt/yuanhai_ziping.txt 中各恰 1 次。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiaoxiFu } from '../../src/engine/bazi/bazi_xiaoxi_fu.ts';
import type { XiaoxiHit } from '../../src/engine/bazi/bazi_xiaoxi_fu.ts';

const P = (s: string) => {
  const parts = s.match(/.{2}/g) as string[];
  return parts.map((p) => ({ gan: p[0], zhi: p[1] }));
};

const CASES: Array<[string, string, string[]]> = [
  ['c1', '甲寅乙卯甲子甲辰', ['身旺鬼绝，虽破命而长生', '木气盛而仁昌']],
  ['c2', '庚申庚寅甲午庚午', ['鬼旺身衰，逢建禄而寿夭', '木人困于金乡（甲（寅）深，受困尤甚）']],
  ['c3', '戊辰甲戌甲子甲寅', ['小盈大亏，恐是劫财之地']],
  ['c4', '辛巳丙子甲午丁卯', ['君子可以求官']],
  ['c5', '丁卯壬午庚子己卯', ['庚辛亏而义寡']],
  ['c6', '丙午丁酉庚申戊寅', []],
  ['c7', '辛酉辛申乙酉辛卯', ['木人困于金乡（乙（卯）浅，受困稍缓）']],
  ['c8', '甲寅乙卯甲子庚午', ['君子可以求官']],
];

describe('B2443 珞琭子消息赋 6 判', () => {
  it('8 夹具逐一命中预期', () => {
    for (const [name, s, exp] of CASES) {
      const hits = assessXiaoxiFu(P(s)).map((h: XiaoxiHit) => h.verdict);
      expect(hits, name).toEqual(exp);
    }
  });

  it('6 引语在语料中各恰 1 次（唯一性）', () => {
    const corpus = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of [
      '身旺鬼绝，虽破命而长生',
      '鬼旺身衰，逢建禄而寿夭',
      '小盈大亏，恐是劫财之地',
      '庚辛临于甲乙，君子可以求官',
      '木人困于金乡，寅深卯浅',
      '木气盛而仁昌',
      '庚辛亏而义寡',
    ]) {
      expect(corpus.split(q).length - 1, q).toBe(1);
    }
  });

  it('已装句不重复装判（查重：B1999/B2031/B2071/B2163/B2369）', async () => {
    const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(report).toContain("assessXiaoxiFu(shidiPillars)");
    expect(report).toContain('珞琭子消息赋');
    // 背禄逐马/禄马同乡/天元一气/生月带禄 属既有批次装判，本批不重复
    const engine = readFileSync('src/engine/bazi/bazi_xiaoxi_fu.ts', 'utf-8');
    expect(engine).not.toContain('背禄逐马，守穷途');
    expect(engine).not.toContain('禄马同乡，不三台');
  });

  it('诚实不装清单落档', () => {
    const engine = readFileSync('src/engine/bazi/bazi_xiaoxi_fu.ts', 'utf-8');
    expect(engine).toContain('诚实不装');
    expect(engine).toContain('如蛇在灰如鱔在尘');
  });
});
