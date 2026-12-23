/**
 * B3397 — 紫微释义补语证·第十七批（A 线穿插收口批）
 *
 * 本批做两件事：
 * ① 11 条「原文已引但缺语证标记」条目统一补前缀（四等诀/第611篇/第616篇/定贫贱局）；
 * ② **把剩余无锚条目分类登记**，避免未来把「无锚」当作「待补」硬造引用：
 *    - UNVERIFIED（B223/B224 已登记：格名不见于现库原文，按义理推断）
 *    - NO_SOURCE（现代白话释义，无古籍逐字依据；本轮不补，保持现状）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

const QUOTED = ['兼文武格', '文星朝命格', '火贵格', '三方吉化全美', '命陷煞凑带疾', '纳音主星得地', '纳音主星刑忌', '巳亥紫府相加会', '贪居巳亥昌曲', '生不逢时', '君子在野'];
/** B223/B224 已登记的「无逐字明文」推定格——**不得补语证**（补即伪造） */
const UNVERIFIED = ['天府朝垣', '明珠出海', '雄宿朝元', '文星拱命', '廉府同临', '天府化科', '左辅化科', '右弼化科', '女命红鸾天喜', '贞烈贤淑格', '女命桃花犯主', '女命破军夫宫', '女命巨门夫宫', '女命紫微天相', '女命贪狼居陷地', '女命天相右弼福临', '机月同梁女命', '太阳落陷女命克夫'];

describe('B3397 释义补语证·第十七批 + 无锚分类登记', () => {
  it('锁1：11 条 QUOTED 均含「语证」', () => {
    for (const n of QUOTED) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁2：语料锚在库（抽样四等诀/611/616/定贫贱局）', () => {
    for (const q of ['论兼文武格', '纳音所属何星', '凡人安命便看本宫主星庙地', '命坐空亡逢廉贞是也']) {
      expect(corpus.includes(q), q).toBe(true);
    }
  });

  it('锁3：UNVERIFIED 清单**不得**出现语证（防伪造引用）', () => {
    for (const n of UNVERIFIED) {
      const p = byName(n);
      expect(p, n).toBeDefined();
      expect(p.interpretation, n).not.toContain('语证');
    }
  });
});
