/**
 * B3069 金玉赋批六补遗锁（4 判，B2125-B2133 五批 28 判后真缺口）
 * 语证（现行坐标 @466798-468167）：①「柱中若逢华葢遇二徳乃清贵之人」②「煞旺要天赦二徳呈祥」
 * ③「月令值食神健旺善饮食而姿质丰盈」④「财星入墓少许刑冲必发」。
 * 查重定谳：①与 jinyu_2⑥「财星入墓必定刑妻」同 anchor 词异义两判并立（彼=刑妻/此=刑冲必发）；
 * 食神制煞=patterns 已装；岁运句群=岁运域维持；中和/身旺何劳印绶=评分制语义句登记；爵星=表未考证登记。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJinyu6 } from '../../src/engine/bazi/bazi_jinyu_6.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const root = join(__dirname, '../..');
const src = readFileSync(join(root, 'src/engine/bazi/bazi_jinyu_6.ts'), 'utf-8');
const rep = readFileSync(join(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
const corpus = readFileSync(join(root, 'docs/古籍原文/三命通会_殆知阁.txt'), 'utf-8');

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi } as PillarLite);

describe('B3069 金玉赋批六锁（语证 verbatim+4 判触发）', () => {
  it('语料原文 4 锚在语段（现行坐标 466798-468167）', () => {
    const seg = corpus.slice(466798, 468167);
    expect(seg).toContain('华葢遇二徳');
    expect(seg).toContain('天赦二徳呈祥');
    expect(seg).toContain('月令值食神健旺');
    expect(seg).toContain('财星入墓少许刑冲必发');
  });

  it('①华盖逢二德：华盖支+天德/月德触发；缺德不触', () => {
    // 甲子年（华盖辰），寅月天德丁/月德丙——柱透丙=月德
    const r = assessJinyu6([P('甲', '子'), P('丙', '寅'), P('甲', '辰'), P('庚', '午')], '甲');
    expect(r.hits.some((h) => h.rank === '华盖逢二德')).toBe(true);
    const r2 = assessJinyu6([P('甲', '子'), P('戊', '寅'), P('甲', '辰'), P('庚', '午')], '甲');
    expect(r2.hits.some((h) => h.rank === '华盖逢二德')).toBe(false);
  });

  it('②煞旺天赦二德呈祥：七杀透+天德触发', () => {
    // 庚日金，丙=七杀；寅月天德丁不透、月德丙透=七杀本身亦月德——判命中
    const r = assessJinyu6([P('甲', '子'), P('丙', '寅'), P('庚', '辰'), P('壬', '午')], '庚');
    expect(r.hits.some((h) => h.rank === '煞旺天赦二德')).toBe(true);
    const r2 = assessJinyu6([P('甲', '子'), P('戊', '寅'), P('庚', '辰'), P('壬', '午')], '庚');
    expect(r2.hits.some((h) => h.rank === '煞旺天赦二德')).toBe(false);
  });

  it('③月令食神健旺：月支藏干含食神+食神透干触发（甲日寅月藏丙+丙透）；食神不透不触', () => {
    const r = assessJinyu6([P('甲', '戌'), P('丙', '寅'), P('甲', '戌'), P('庚', '午')], '甲');
    expect(r.hits.some((h) => h.rank === '月令食神健旺')).toBe(true);
    // 反例：辰月（藏戊乙癸，无食神）+食神不透
    const r2 = assessJinyu6([P('甲', '戌'), P('戊', '辰'), P('甲', '戌'), P('戊', '辰')], '甲');
    expect(r2.hits.some((h) => h.rank === '月令食神健旺')).toBe(false);
  });

  it('④财墓刑冲必发：财透+墓支+刑冲触发；无刑冲不触', () => {
    // 甲日财=土，墓=辰；柱见辰+子午冲
    const r = assessJinyu6([P('甲', '子'), P('庚', '午'), P('戊', '辰'), P('己', '巳')], '甲');
    expect(r.hits.some((h) => h.rank === '财墓刑冲必发')).toBe(true);
    // 反例：寅午辰未无冲无刑对组（辰未非刑对、寅午半合）
    const r2 = assessJinyu6([P('甲', '寅'), P('庚', '午'), P('戊', '辰'), P('己', '未')], '甲');
    expect(r2.hits.some((h) => h.rank === '财墓刑冲必发')).toBe(false);
  });

  it('接线锚（B3069 批六）+ 查重并立锚', () => {
    expect(rep).toContain("import { assessJinyu6 } from './bazi_jinyu_6.ts'; // B3069 金玉赋批六");
    expect(rep).toContain('【三命通会·金玉赋·${jy6.rank}】');
    expect(src).toContain('必定刑妻'); // 同 anchor 词异义两判并立自证
  });
});
