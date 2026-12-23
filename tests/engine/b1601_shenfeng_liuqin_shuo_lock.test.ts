/**
 * B1601 永久锁：神峰通考·六亲说限域实装
 *
 * 语证：docs/gj/txt/shenfeng_tongkao.txt L41-42。判据域：
 * ①年宫临财官→祖宗荣显 / 年宫坐比劫无财官→根基浅薄白手成家；
 * ②月令官杀司权→损伤兄弟 / 月令比肩→鸿雁成行；
 * ③地支藏干比劫≥4见→比劫重重损父；
 * ④辰戌丑未四字全→天地四狱难为子息（二字不畏不判——原文明确）。
 * 十神判定复用 getTenGod 单源（bazi_engine），藏干复用 ZHI_CANG_GAN 单源。
 * 孤鸾四日不实装（原文有反驳性辨析，婚域 FP 风险，登记候选池）。
 */
import { describe, it, expect } from 'vitest';
import { assessLiuqinShenfeng } from '../../src/engine/bazi/bazi_liuqin_shenfeng';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1601 神峰通考·六亲说判据锁', () => {
  it('锁1 年宫临财官→祖宗荣显（癸日主巳年藏财官）', () => {
    // 癸丑日主：巳藏丙(正财)戊(正官)庚(正印)→年宫临财官之地
    const r = assessLiuqinShenfeng(mkChart('乙巳', '己卯', '癸丑', '丙辰'));
    const hit = r.rules.find((x) => x.domain === '年宫祖宗');
    expect(hit?.verdict).toBe('祖宗荣显');
    expect(hit?.citation).toContain('年上财官');
  });

  it('锁2 月令官杀司权→损伤兄弟；月令比肩→鸿雁成行', () => {
    // 甲日主：申藏庚(七杀)→月令官杀
    const r1 = assessLiuqinShenfeng(mkChart('甲子', '壬申', '甲午', '甲子'));
    expect(r1.rules.find((x) => x.domain === '月宫兄弟')?.verdict).toBe('损伤兄弟');
    // 甲日主：寅藏甲(比肩)→月令比肩
    const r2 = assessLiuqinShenfeng(mkChart('甲子', '丙寅', '甲午', '甲子'));
    expect(r2.rules.find((x) => x.domain === '月宫兄弟')?.verdict).toBe('鸿雁成行');
  });

  it('锁3 辰戌丑未四字全→天地四狱；二字→不判（原文「止犯二字亦不畏」）', () => {
    const full = assessLiuqinShenfeng(mkChart('壬戌', '壬辰', '壬丑', '壬未'));
    expect(full.rules.find((x) => x.domain === '子息四狱')?.verdict).toBe('天地四狱');
    const two = assessLiuqinShenfeng(mkChart('乙巳', '己卯', '癸丑', '丙辰')); // 丑+辰=2
    expect(two.rules.find((x) => x.domain === '子息四狱')).toBeUndefined();
  });

  it('锁4 单源复用：ruleBasis 标注与语证引用链', () => {
    const r = assessLiuqinShenfeng(mkChart('乙巳', '己卯', '癸丑', '丙辰'));
    expect(r.ruleBasis).toBe('神峰通考·六亲说');
    expect(r.citations.length).toBe(r.rules.filter((x) => x.hit).length);
  });
});
