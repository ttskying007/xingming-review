import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

/**
 * B3371 — 紫微释义补语证·第四批（八格）
 * 日月照璧 / 日月夹财 / 财禄夹马 / 贪火相逢 / 武曲守垣 / 权禄生逢 / 羊刃入庙 / 文星暗拱
 * 判据与分级零改动；既有判义注记（B2974 几何定谳、暗拱三分口径等）保留。
 */

const corpus = [
  'docs/gj/txt/ziwei_doushu_quanshu.txt',
  'docs/gj/txt/ziwei_quanshu_wikisource.txt',
  'docs/gj/txt/ziwei_taiwei_gusui_fu.txt',
].map((f) => readFileSync(join(__dirname, '../..', f), 'utf8')).join('');

const names = ['日月照璧', '日月夹财', '财禄夹马', '贪火相逢', '武曲守垣', '权禄生逢', '羊刃入庙', '文星暗拱'];
const byName = (n: string) => ZIWEI_PATTERNS.find((p) => p.name === n)!;

describe('B3371 释义补语证·第四批', () => {
  it('锁1：八句语料锚在库', () => {
    for (const q of [
      '日月照璧 日月临田宅宫',
      '【日月夹财，不权则富。',
      '日月夹财，其富何疑',
      '财禄夹马 马守命武禄来',
      '贪火相逢 谓二星守命同',
      '武曲守垣 武守命卯宫是',
      '权禄生逢 二星守命庙旺',
      '羊刃入庙 辰戍丑未守命',
      '文星暗拱贾谊允矣登科',
    ]) expect(corpus.includes(q), q).toBe(true);
  });

  it('锁2：八格释义含「语证」', () => {
    for (const n of names) expect(byName(n).interpretation, n).toContain('语证');
  });

  it('锁3：既有判义注记未被覆盖', () => {
    // B5303：B2974 是内部批次号，B5266 已从 UI 正文清零 ⇒ 改锁该注记的实质内容
    expect(byName('权禄生逢').interpretation).toContain('几何定谳');
    expect(byName('权禄生逢').interpretation).not.toMatch(/B\d{3,5}/);
    expect(byName('文星暗拱').interpretation).toContain('暗拱');
    expect(byName('贪火相逢').interpretation).toContain('陷地不取');
  });
});
