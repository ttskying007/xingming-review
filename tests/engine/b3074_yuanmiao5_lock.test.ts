/**
 * B3074 元妙论批五锁（bazi_yuanmiao_7.ts，12 判）
 * 语证：现行语料 @470560~@471850（元妙论全段真缺口；批一~四=B2143/45/47/49）
 * 坑记录：getTenGodLocal（B3070）财官两支反置修复——丁日庚曾误判「正官」（实为偏财），全局单源化后 yuanmiao_7 首次暴露；
 * 四库全备+逢大海(亥)在四柱支位(4位)下不可并存→⑦降级为库全判+诚实登记（B249 诚实化红线）。
 * 免 SW：纯引擎注记增量。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanmiao5 } from '../../src/engine/bazi/bazi_yuanmiao_7.ts';
import { getTenGodLocal } from '../../src/engine/bazi/bazi_xinjing_3.ts';

const P = (s: string) => s.split(' ').map((g) => ({ gan: g[0], zhi: g[1] }));
const ranks = (y: string, m: string, d: string, h: string) =>
  assessYuanmiao5(P(`${y} ${m} ${d} ${h}`), P(`${d}`).map((p) => p.gan)[0]).hits.map((x) => x.rank);

describe('B3074 元妙论批五 12 判', () => {
  it('①木疏季土——季月土叠+干木恰一', () => {
    expect(ranks('戊戌', '己未', '甲寅', '乙卯')).toEqual(['木疏季土']);
  });
  it('②四正刑合——四正≥2+刑对', () => {
    expect(ranks('甲子', '丁卯', '甲午', '甲子')).toEqual(['四正刑合']);
  });
  it('③秋木无根——乙日秋月全无木根（从妇定性）', () => {
    expect(ranks('庚申', '丙戌', '乙酉', '甲申')).toEqual(['秋木无根']);
  });
  it('④夏金失地——辛日夏月全无金根（配夫荣）', () => {
    expect(ranks('丙午', '甲午', '辛未', '庚卯')).toEqual(['夏金失地']);
  });
  it('⑤专禄带食伤——日坐专禄+食伤透（权持外阃）', () => {
    expect(ranks('甲戌', '丙寅', '甲寅', '丁卯')).toEqual(['专禄带食伤']);
  });
  it('⑥羊刃入官煞——刃支在柱+官杀透（威镇边疆）', () => {
    expect(ranks('甲申', '壬申', '甲辰', '辛卯')).toEqual(['羊刃入官煞']);
  });
  it('⑦四库全备——库四支全（多触财破文书=设计内）', () => {
    expect(ranks('甲辰', '壬戌', '辛丑', '己未')).toEqual(['四库全备', '财破文书']);
  });
  it('⑧三奇遇天门——三奇+戌/亥', () => {
    expect(ranks('丙戌', '甲午', '乙亥', '丁卯')).toEqual(['三奇遇天门']);
  });
  it('⑨春金多火——金日春月火透≥2', () => {
    expect(ranks('丙寅', '庚辰', '庚申', '丁丑')).toEqual(['春金多火']);
  });
  it('⑩夏金叠火——金日夏月火透≥2（太偏党）', () => {
    expect(ranks('丁巳', '丙午', '庚午', '丙戌')).toEqual(['夏金叠火']);
  });
  it('⑪秋水重金——水日秋月金透≥2', () => {
    expect(ranks('庚戌', '庚戌', '壬子', '乙巳')).toEqual(['秋水重金']);
  });
  it('⑫财破文书——印财同透', () => {
    expect(ranks('乙丑', '甲辰', '丁卯', '庚寅')).toEqual(['财破文书']);
  });
  it('零触对照——元妙五判全零', () => {
    expect(ranks('甲子', '癸酉', '戊寅', '壬子')).toEqual([]);
  });
  it('十神单源修复——丁日庚=正财/壬=正官（B3070 反置修复回归锚；异阴阳=正财/正官）', () => {
    expect(getTenGodLocal('丁', '庚')).toBe('正财');
    expect(getTenGodLocal('丁', '辛')).toBe('偏财');
    expect(getTenGodLocal('丁', '壬')).toBe('正官');
    expect(getTenGodLocal('丁', '甲')).toBe('正印');
  });
  it('语料 quote 短锚——12 判语证现行坐标', () => {
    const src = readFileSync('src/engine/bazi/bazi_yuanmiao_7.ts', 'utf8');
    for (const q of ['木疎季土培成稼穑之禾', '子午卯酉带刑合犯者多淫', '秋木无根从妇福禄贵崇髙', '夏金失地配夫荣功名显达', '专禄带食伤权持外阃', '羊刃入官煞威镇邉疆', '四库全备龙变化逢大海为九五之尊', '三竒局秀凤腾翔遇天门', '春金多火冬水盛金无制伏不天则贫', '夏金叠火秋水重金太偏党非贫即贱', '数科不第只因财破文书']) {
      expect(src).toContain(q);
    }
  });
  it('comprehensive 接线——ymv5 注记', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf8');
    expect(src).toContain("import { assessYuanmiao5 } from './bazi_yuanmiao_7.ts'");
    expect(src).toContain('const ymv5 = assessYuanmiao5(shidiPillars, chart.day.gan)');
    expect(src).toContain('【三命通会·元妙论·${ym5.rank}】');
  });
});
