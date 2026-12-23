/**
 * B3065 金声玉振赋批六收官锁（B2065-B2069 挂账清偿 6 判）
 * 语料：继善篇末段@461500-462435（现行坐标）=B2065-B2069 金声玉振赋段（旧锚 448300-449460 为语料重排前偏移）。
 * 实装：①壬坐煞清两态（壬日日支辰/戌+戊透己不透=清/己同透=混杂警示）
 *       ②偏财食官（偏财+正官+食神三透→荣华有准）③用神入墓（用神透干+其五行墓支在柱→进取无缘）
 *       ④六害辜恩（六害支组≥2→辜恩负义）⑤地天泰（日柱戊申+柱见辛亥）⑥云雷屯（日柱壬子+柱见乙卯）。
 * 查重定谳：木火相照/金水相涵=jishan_pian4 木火通明+miaoxuan 金白水清同象已布不装；地天泰/云雷屯通会注柱对
 * 与妙选纳音义理格不重复（机判首批）；三刑失合等 13 判=jinsheng_3/4/5 在库。
 * 诚实不装（维持另批）：归禄岁运细法/印不如财量化/从革外干头/曲直义理/贵人干贵表差异/总结句。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJinsheng6 } from '../../src/engine/bazi/bazi_jinsheng_6.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const root = join(__dirname, '../..');
const src = readFileSync(join(root, 'src/engine/bazi/bazi_jinsheng_6.ts'), 'utf-8');
const rep = readFileSync(join(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi } as PillarLite);

describe('B3065 金声玉振赋批六锁（语证 verbatim+6 判触发）', () => {
  it('语证 verbatim 6 锚在源码', () => {
    expect(src).toContain('壬水坐下阳土透煞切勿透官');
    expect(src).toContain('偏财见官兼食神荣华有凖');
    expect(src).toContain('身主用神或入墓进取无縁');
    expect(src).toContain('六害多逢辜恩负义');
    expect(src).toContain('地天泰故斯人挺生');
    expect(src).toContain('云雷屯则经纶显设');
  });

  it('①壬坐煞清：壬戌日+戊透无己=清；己同透=混杂', () => {
    const r1 = assessJinsheng6([P('壬', '申'), P('戊', '申'), P('壬', '戌'), P('庚', '子')], '壬');
    expect(r1.hits.some((h) => h.rank === '壬坐煞清')).toBe(true);
    const r2 = assessJinsheng6([P('壬', '申'), P('戊', '申'), P('壬', '戌'), P('己', '未')], '壬');
    expect(r2.hits.some((h) => h.rank === '壬坐混杂')).toBe(true);
    const r3 = assessJinsheng6([P('壬', '申'), P('辛', '酉'), P('壬', '戌'), P('庚', '子')], '壬');
    expect(r3.hits.some((h) => h.rank.startsWith('壬坐'))).toBe(false);
  });

  it('②偏财食官三透：甲日戊+辛+丙', () => {
    const r = assessJinsheng6([P('戊', '辰'), P('丙', '寅'), P('甲', '午'), P('辛', '未')], '甲');
    expect(r.hits.some((h) => h.rank === '偏财食官')).toBe(true);
  });

  it('③用神入墓：甲日食神丙透+火墓戌在柱', () => {
    const r = assessJinsheng6([P('丁', '卯'), P('丙', '寅'), P('甲', '午'), P('庚', '戌')], '甲');
    expect(r.hits.some((h) => h.rank === '用神入墓')).toBe(true);
    const r2 = assessJinsheng6([P('丁', '卯'), P('丙', '寅'), P('甲', '午'), P('庚', '申')], '甲');
    expect(r2.hits.some((h) => h.rank === '用神入墓')).toBe(false);
  });

  it('④六害辜恩：两组六害支（子未+丑午）', () => {
    const r = assessJinsheng6([P('甲', '子'), P('庚', '午'), P('己', '未'), P('丁', '丑')], '己');
    expect(r.hits.some((h) => h.rank === '六害辜恩')).toBe(true);
    const r2 = assessJinsheng6([P('甲', '子'), P('庚', '午'), P('己', '卯'), P('丁', '卯')], '己');
    expect(r2.hits.some((h) => h.rank === '六害辜恩')).toBe(false);
  });

  it('⑤地天泰：日柱戊申+柱见辛亥', () => {
    const r = assessJinsheng6([P('戊', '申'), P('壬', '戌'), P('戊', '申'), P('辛', '亥')], '戊');
    expect(r.hits.some((h) => h.rank === '地天泰')).toBe(true);
    const r2 = assessJinsheng6([P('戊', '申'), P('壬', '戌'), P('戊', '申'), P('辛', '卯')], '戊');
    expect(r2.hits.some((h) => h.rank === '地天泰')).toBe(false);
  });

  it('⑥云雷屯：日柱壬子+柱见乙卯', () => {
    const r = assessJinsheng6([P('壬', '子'), P('壬', '寅'), P('壬', '子'), P('乙', '卯')], '壬');
    expect(r.hits.some((h) => h.rank === '云雷屯')).toBe(true);
    const r2 = assessJinsheng6([P('壬', '子'), P('壬', '寅'), P('壬', '子'), P('乙', '酉')], '壬');
    expect(r2.hits.some((h) => h.rank === '云雷屯')).toBe(false);
  });

  it('comprehensive 接线锚（B3065 批六）', () => {
    expect(rep).toContain("import { assessJinsheng6 } from './bazi_jinsheng_6.ts'; // B3065 金声玉振赋批六");
    expect(rep).toContain('【三命通会·金声玉振赋·${jh6.rank}】');
  });

  it('查重定谳锚：木火通明/金白水清同象在库（本批不装）', () => {
    expect(readFileSync(join(root, 'src/engine/bazi/bazi_jishan_pian4.ts'), 'utf-8')).toContain('木火通明');
    expect(readFileSync(join(root, 'src/engine/bazi/bazi_miaoxuan_geju.ts'), 'utf-8')).toContain('金白水清');
  });
});
