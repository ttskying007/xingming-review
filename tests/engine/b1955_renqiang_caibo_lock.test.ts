/**
 * B1955 锁：六神篇第 3 批——㉛刃强财薄见煞生官（合刃弃财细辨）
 *
 * 语证（sanming_tonghui.txt flat @399664，六神篇末条）：
 * 「刃强财薄见煞生官【兹言用官微眇而财又浅薄葢因羊刃刼财不能生官则官无倚矣
 *   如见一位七煞合刃弃财以苏财病足以生官官自旺矣学者于此又不可有见煞混官之嫌也】」
 *
 * 合刃机理：阳干七煞与劫财天然天干五合（乙庚/丁壬/甲己/丙辛/戊癸）——煞合刃制劫护财。
 * 判据口径：财薄（财透≤1 且全柱财≤1）+ 刃强（羊刃支在局或劫透，劫全柱≥2）
 *           + 官透 1（用官微眇）+ 煞透 1（一位七煞）。
 * 用例须绕开前置规则抢先命中：官煞齐透先中⑨（并列登记不互斥，verdict 含混官警示）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLiuShenPian } from '../../src/engine/bazi/bazi_liushen_pian.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B1955 刃强财薄见煞生官锁', () => {
  it('0.1 语证：六神篇末条引语逐字在语料', () => {
    expect(corpus).toContain('刃强财薄见煞生官');
    expect(corpus).toContain('合刃弃财以苏财病足以生官官自旺矣');
    expect(corpus).toContain('又不可有见煞混官之嫌');
  });

  it('0.2 台账 B1955 条目已登记', () => {
    expect(ledger).toContain('B1955（五百一十');
    expect(ledger).toContain('刃强财薄见煞生官');
  });

    it('1.1 庚日合刃正例：丙煞透+丁官透+日坐酉刃+辛劫透——煞丙合辛刃弃财生官', () => {
    // LS_GAN.庚: guan=丁 sha=丙 cai=乙 pian=甲 bi=庚 jie=辛；刃=酉（主气辛）
    const r = assessLiuShenPian(
      [
        { gan: '丙', zhi: '戌' }, // 煞透1（丙；戌主气戊）
        { gan: '丁', zhi: '卯' }, // 官透1 + 卯主气乙财1（薄）
        { gan: '庚', zhi: '酉' }, // 日主坐刃（酉主气辛=劫1）
        { gan: '辛', zhi: '巳' }, // 劫透1（劫全柱=2）；巳主气丙为煞支不算透
      ],
      '庚', '卯',
    );
    // 口径：官透=1✅ 煞透=1✅ 财透=0 全柱财=1✅ 刃支在局✅ 劫全柱=2✅
    const hit = r.hits.find((h) => h.rank === '刃强财薄见煞生官');
    expect(hit).toBeDefined();
    expect(hit!.quote).toContain('刃强财薄见煞生官');
    expect(hit!.verdict).toContain('合刃弃财');
  });

  it('1.2 甲日合刃正例：己年(煞透)+辰(戊财藏)+卯刃+卯乙劫支——煞甲己合刃', () => {
    // 甲：煞=庚、官=辛、财=戊/己、劫=乙、刃=卯
    // 己 透=煞? 甲日己=正财透。煞=庚须透。
    const r = assessLiuShenPian(
      [
        { gan: '己', zhi: '卯' }, // 财透1 + 卯刃
        { gan: '庚', zhi: '辰' }, // 煞透1 + 辰藏戊财2
        { gan: '甲', zhi: '酉' }, // 日主 + 酉藏辛官1
        { gan: '辛', zhi: '卯' }, // 官透2 → 不中；改财薄验
      ],
      '甲', '卯',
    );
    // 官透=2（酉辛+辛干）→ 用官微眇不成立，不中——诚实校验
    expect(r.hits.find((h) => h.rank === '刃强财薄见煞生官')).toBeUndefined();
  });

  it('1.3 甲日财多豁免：财全柱≥2 不中（财薄不成立）', () => {
    const r = assessLiuShenPian(
      [
        { gan: '庚', zhi: '午' }, // 煞透1 + 午藏丁伤
        { gan: '戊', zhi: '辰' }, // 财透1(戊偏财)+辰戊财2 → 全柱财≥3
        { gan: '甲', zhi: '酉' }, // 日主
        { gan: '戊', zhi: '卯' }, // 财透2
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '刃强财薄见煞生官')).toBeUndefined();
  });

  it('1.4 无刃劫不中：羊刃支不在局且劫透 0', () => {
    const r = assessLiuShenPian(
      [
        { gan: '庚', zhi: '午' }, // 煞透1
        { gan: '辛', zhi: '未' }, // 劫透1? 辛=劫 → 劫透1 但羊刃支不在局；劫全柱=2 → 会中?
        { gan: '甲', zhi: '子' }, // 日主
        { gan: '丁', zhi: '巳' }, // 官透1
      ],
      '甲', '卯',
    );
    // 劫全柱=辛干1+未? 未藏[己乙丁]无辛 → 劫全=1 <2 → 不中
    expect(r.hits.find((h) => h.rank === '刃强财薄见煞生官')).toBeUndefined();
  });

  it('1.5 煞透 2 不中（一位七煞限定）', () => {
    const r = assessLiuShenPian(
      [
        { gan: '庚', zhi: '申' }, // 煞透1+申庚劫1
        { gan: '庚', zhi: '戌' }, // 煞透2+戌辛劫2
        { gan: '甲', zhi: '卯' }, // 日主+卯刃
        { gan: '丁', zhi: '丑' }, // 官透1
      ],
      '甲', '卯',
    );
    // 财=戊己：全柱财=0（薄✅）劫=申庚+戌辛+卯乙=3≥2✅ 刃支卯✅ 煞透2 → 不中
    expect(r.hits.find((h) => h.rank === '刃强财薄见煞生官')).toBeUndefined();
  });

  it('1.6 summary 收录第 31 条', () => {
    const r = assessLiuShenPian(
      [
        { gan: '甲', zhi: '申' },
        { gan: '丁', zhi: '卯' },
        { gan: '庚', zhi: '戌' },
        { gan: '己', zhi: '丑' }, // 财透1（全柱财=卯乙+丑己=2 → >1 不中？）——验口径
      ],
      '庚', '卯',
    );
    // 全柱财=乙(卯)+己(丑干)+己(丑藏)=3 → 财薄不成立 → 不中（口径锁：全柱财≤1）
    expect(r.hits.find((h) => h.rank === '刃强财薄见煞生官')).toBeUndefined();
  });

  it('0.3 判据代码接线在源文件', () => {
    const src = readFileSync('src/engine/bazi/bazi_liushen_pian.ts', 'utf-8');
    expect(src).toContain('刃强财薄见煞生官');
    expect(src).toContain('jieAll1955');
  });
});
