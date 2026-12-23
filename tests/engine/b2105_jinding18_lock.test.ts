/**
 * B2105 锁：金鼎神秘赋批十八（财露虚浮+抛乡段 4 判据：财露虚浮/身旺印助/身弱财多/抛乡去井）
 * 教训：比劫/印透须排除日干自身（日干甲计入比劫会同时误杀③正例与误中①反例）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding18 } from '../../src/engine/bazi/bazi_jinding_18.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2105 金鼎神秘赋批十八锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('若夫干头财露支内不藏');
    expect(corpus).toContain('伤劫实地禄马虚浮');
    expect(corpus).toContain('身旺印助一生破败不聚财');
    expect(corpus).toContain('身弱财多外似有余内不足');
    expect(corpus).toContain('年尅月兮相制伏');
    expect(corpus).toContain('三限再临死絶');
    expect(corpus).toContain('逰走他乡');
  });
  it('0.2 台账 B2105 条目已登记', () => {
    expect(ledger).toContain('B2105（六百六十');
  });
  it('1.1 财露虚浮（正例+印透共振排除）', () => {
    const r1 = assessJinding18([{ gan: '戊', zhi: '子' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '卯' }, { gan: '辛', zhi: '卯' }], '甲');
    expect(r1.hits.find((h) => h.rank === '财露虚浮')).toBeDefined();
    expect(r1.hits).toHaveLength(1);
    const r1b = assessJinding18([{ gan: '戊', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '卯' }, { gan: '辛', zhi: '卯' }], '甲');
    expect(r1b.hits.find((h) => h.rank === '财露虚浮')).toBeDefined();
    expect(r1b.hits.find((h) => h.rank === '身旺印助')).toBeUndefined();
  });
  it('1.2 身旺印助（印比双透正例+支藏财根反例）', () => {
    const r2 = assessJinding18([{ gan: '壬', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '卯' }, { gan: '癸', zhi: '卯' }], '甲');
    expect(r2.hits.find((h) => h.rank === '身旺印助')).toBeDefined();
    const r2b = assessJinding18([{ gan: '壬', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '辰' }, { gan: '癸', zhi: '卯' }], '甲');
    expect(r2b.hits).toHaveLength(0);
  });
  it('1.3 身弱财多（财透2+支藏2正例+比透反例）', () => {
    const r3 = assessJinding18([{ gan: '戊', zhi: '戌' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r3.hits.find((h) => h.rank === '身弱财多')).toBeDefined();
    const r3b = assessJinding18([{ gan: '戊', zhi: '戌' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '丑' }], '甲');
    expect(r3b.hits).toHaveLength(0);
  });
  it('1.4 抛乡去井（年克月+日冲时正例+不冲反例）', () => {
    const r4 = assessJinding18([{ gan: '庚', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '戌' }], '甲');
    expect(r4.hits.find((h) => h.rank === '抛乡去井')).toBeDefined();
    const r4b = assessJinding18([{ gan: '庚', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '辰' }], '甲');
    expect(r4b.hits).toHaveLength(0);
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding18([{ gan: '庚', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '戌' }], '甲');
    expect(r.summary).toContain('金鼎神秘赋批十八');
    expect(reportSrc).toContain('assessJinding18');
    expect(reportSrc).toContain('B2105 金鼎神秘赋批十八');
  });
});
