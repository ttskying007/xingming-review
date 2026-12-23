/**
 * B2915 锁：子平真诠·伤官格 L305-322 assessZhenquanShangGuanGe
 * 域链（结构特异→通用，全早退）：S8 冬金化伤为财→S7 用官（财印辅）→S6 官煞并透→S5 煞印（劫合煞代印制）→
 * S2a 化伤为财（亥未真会）→S4 兼用财印（干头两清）→S3 佩印→S2b 财伤有情（伤官透干+财透）→S1 用财兜底。
 * 古例真锚 11：史春芳（用财）/罗状元（化伤为财）/秦龙图（财伤有情）/孛罗平章（佩印）/都统制+丞相（兼用财印）
 * /蔡贵妃+夏阁老（煞印：夏阁老丁壬劫合煞取清）/丞相（用官）/郑丞相（冬金化财）/官煞并透构造。
 * 探针复验修正记录：①S2a 域后置被 S4 财印抢判→前置（化伤为财时财已转性）②S8 门含己透误吸 S4 例→收严支会
 * ③夏阁老三柱例（壬寅丁未丙寅）无印——劫财丁五合七杀壬代印制煞→heSha 门④化伤为财亥+卯半会不算（乙寅盘误吸）→亥+未真会
 * ⑤史春芳月令藏伤+财透被 S2b 抢→S2b 门收严伤官透干。
 * 诚实登记 defer：①夏木见水/冬金见火「秀之尤秀」气候量强弱（L306 原书自注微之又微不可执）②偏正叠出反不秀量化线（L310）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { assessZhenquanShangGuanGe } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';
import { getTenGod } from '../../src/engine/bazi/bazi_engine.ts';

const root = resolve(__dirname, '../..');

describe('B2915 伤官格域链', () => {
  it('2.1 S1 史春芳用财（壬午己酉戊午庚申）→ 伤官用财转凶为吉', () => {
    const r = assessZhenquanShangGuanGe([
      { gan: '壬', zhi: '午' }, { gan: '己', zhi: '酉' }, { gan: '戊', zhi: '午' }, { gan: '庚', zhi: '申' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('伤官用财转凶为吉');
    expect(r[0].verdict).toContain('转凶为吉');
    expect(getTenGod('戊', '壬')).toBe('偏财');
  });

  it('2.2 S2a 罗状元化伤为财（甲子乙亥辛未戊子）→ 大为秀气（亥未真会）', () => {
    const r = assessZhenquanShangGuanGe([
      { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '亥' }, { gan: '辛', zhi: '未' }, { gan: '戊', zhi: '子' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('伤官化伤为财大为秀气');
    expect(r[0].verdict).toContain('罗状元');
  });

  it('2.3 S2b 秦龙图财伤有情（己卯丁丑丙寅庚寅）→ 财伤有情秀气', () => {
    const r = assessZhenquanShangGuanGe([
      { gan: '己', zhi: '卯' }, { gan: '丁', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '寅' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('伤官财伤有情秀气');
    expect(getTenGod('丙', '己')).toBe('伤官');
    expect(getTenGod('丙', '庚')).toBe('偏财');
  });

  it('2.4 S3 孛罗平章佩印（壬申丙午甲午壬申）→ 印能制伤为贵', () => {
    const r = assessZhenquanShangGuanGe([
      { gan: '壬', zhi: '申' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '申' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('伤官佩印制伤为贵');
    expect(r[0].verdict).toContain('孛罗平章');
  });

  it('2.5 S4 都统制+丞相兼用财印（干头两清隔位不相碍）', () => {
    const a = assessZhenquanShangGuanGe([
      { gan: '丁', zhi: '酉' }, { gan: '己', zhi: '酉' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '子' },
    ]);
    expect(a[0].verse).toBe('伤官兼用财印干头两清');
    const b = assessZhenquanShangGuanGe([
      { gan: '壬', zhi: '戌' }, { gan: '己', zhi: '酉' }, { gan: '戊', zhi: '午' }, { gan: '丁', zhi: '巳' },
    ]);
    expect(b[0].verse).toBe('伤官兼用财印干头两清');
  });

  it('2.6 S5 蔡贵妃+夏阁老煞印（夏阁老劫合煞取清）', () => {
    const a = assessZhenquanShangGuanGe([
      { gan: '己', zhi: '未' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '子' }, { gan: '丙', zhi: '子' },
    ]);
    expect(a[0].verse).toBe('伤官用煞印无财贵格');
    const b = assessZhenquanShangGuanGe([
      { gan: '壬', zhi: '寅' }, { gan: '丁', zhi: '未' }, { gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '辰' },
    ]);
    expect(b[0].verse).toBe('伤官用煞印无财贵格');
    expect(getTenGod('丙', '壬')).toBe('七杀');
    expect(getTenGod('丙', '丁')).toBe('劫财');
  });

  it('2.7 S7 丞相用官（戊申甲子庚午丁丑）→ 金水财印为辅', () => {
    const r = assessZhenquanShangGuanGe([
      { gan: '戊', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '丁', zhi: '丑' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('伤官用官金水财印为辅');
    expect(getTenGod('庚', '丁')).toBe('正官');
  });

  it('2.8 S8 郑丞相冬金化伤为财（丙申己亥辛未己亥）→ 极秀极贵', () => {
    const r = assessZhenquanShangGuanGe([
      { gan: '丙', zhi: '申' }, { gan: '己', zhi: '亥' }, { gan: '辛', zhi: '未' }, { gan: '己', zhi: '亥' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('伤官冬金化伤为财极秀极贵');
    expect(r[0].verdict).toContain('郑丞相');
  });

  it('2.9 S6 官煞并透干头取清（癸日寅月构造）', () => {
    const r = assessZhenquanShangGuanGe([
      { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '寅' }, { gan: '癸', zhi: '亥' }, { gan: '己', zhi: '未' },
    ]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('伤官官煞并透干头取清');
  });

  it('2.10 非伤官盘 0 判（三柱/月令非伤官无透 双路径）', () => {
    expect(assessZhenquanShangGuanGe([
      { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '亥' }, { gan: '辛', zhi: '未' },
    ])).toHaveLength(0);
    expect(assessZhenquanShangGuanGe([
      { gan: '戊', zhi: '戌' }, { gan: '辛', zhi: '酉' }, { gan: '庚', zhi: '申' }, { gan: '丁', zhi: '丑' },
    ])).toHaveLength(0);
  });

  it('2.11 接线：comprehensive_report import + huaqiNotes 循环在位', () => {
    const s = readFileSync(resolve(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(s).toContain('assessZhenquanShangGuanGe');
    expect(s).toContain('【子平真诠·伤官格·');
    expect(s).toContain('——《子平真诠》论伤官）');
  });

  it('2.12 语证行号核实（L305-322 伤官格正文+取运原文在位，1-indexed）', () => {
    const src = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8');
    const lines = src.split('\n');
    expect(lines[306]).toContain('伤官生财，则以伤官为生官之具');
    expect(lines[307]).toContain('至于化伤为财，大为秀气');
    expect(lines[309]).toContain('有伤官佩印者，印能制伤');
    expect(lines[310]).toContain('有伤官兼用财印者，财印相克');
    expect(lines[311]).toContain('有伤官用煞印者，伤多身弱');
    expect(lines[312]).toContain('有伤官用官者，他格不用，金水独宜');
    expect(lines[313]).toContain('若冬金用官，而又化伤为财');
    expect(lines[316]).toContain('伤官取运，即以伤官所成之局');
    expect(lines[317]).toContain('伤官佩印，运行官煞为宜');
    expect(lines[319]).toContain('伤官而用煞印，印运最利');
    expect(lines[321]).toContain('伤官用官，运喜财印');
  });
});
