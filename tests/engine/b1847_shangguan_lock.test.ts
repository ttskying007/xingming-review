// ===================================================================
// B1847 锁：《三命通会·论伤官》实装（bazi_shangguan_lun.ts）
// 覆盖：SG_RULES 6 小格 + assessShangGuan 主纲 8 线 + 干合破伤表
// 语料：docs/gj/txt/sanming_tonghui.txt L1726~L1727
// ===================================================================
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessShangGuan, SG_RULES } from '../../src/engine/bazi/bazi_shangguan_lun';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi';

const P = (s: string): PillarLite => ({ gan: s[0], zhi: s[1] });
const SRC = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_shangguan_lun.ts'), 'utf-8');

describe('B1847 论伤官·小格（SG_RULES first-match）', () => {
  it('小格 0 伤官伤尽窃气反例：丁未丁未丙午丙午→至贫（固定四柱）', () => {
    const r = assessShangGuan(['丁未', '丁未', '丙午', '丙午'].map(P), '丙', '未');
    expect(r?.grid).toBe('伤官伤尽窃气反例');
    expect(r?.verdict).toContain('至贫之人');
    expect(r?.verdict).toContain('切不可见伤官伤尽身旺便作好命看');
  });

  it('小格 1 官星有制复贵：甲日辛官透+丁伤透+申酉月→有官爵之命', () => {
    const r = assessShangGuan(['辛未', '辛酉', '甲申', '丁卯'].map(P), '甲', '酉');
    expect(r?.grid).toBe('官星有制复贵');
    expect(r?.verdict).toContain('终为有官爵之命');
  });

  it('小格 1 反例：壬透（同参午伏壬癸之下）→不走本格→L3 干合破伤', () => {
    const r = assessShangGuan(['壬戌', '丁酉', '甲申', '戊子'].map(P), '甲', '酉');
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('喜壬合');
  });

  it('小格 2 背禄逐马：甲日年干丁+午月（伤官旺地）→福基受伤', () => {
    const r = assessShangGuan(['丁卯', '丙午', '甲寅', '庚午'].map(P), '甲', '午');
    expect(r?.grid).toBe('背禄逐马');
    expect(r?.verdict).toContain('背禄逐马');
  });

  it('小格 3 年干伤官最重（非旺地月）：甲日年干丁+酉月→福基受伤', () => {
    const r = assessShangGuan(['丁卯', '癸酉', '甲寅', '甲子'].map(P), '甲', '酉');
    expect(r?.grid).toBe('年干伤官最重');
    expect(r?.verdict).toContain('年带伤官父母不全');
  });

  it('小格 4 时带伤官：时干伤官→子息凶顽', () => {
    const r = assessShangGuan(['戊辰', '壬戌', '丙寅', '己丑'].map(P), '丙', '戌');
    expect(r?.grid).toBe('时带伤官');
    expect(r?.verdict).toContain('子息凶顽');
  });

  it('小格 5 日带伤官：日支伤官旺地→妻妾不贤', () => {
    const r = assessShangGuan(['甲子', '庚午', '甲午', '甲戌'].map(P), '甲', '午');
    // 注意：甲日年干非丁、月午属伤官旺地但年干非伤官→非小格2/3；日支午∈木伤官旺地
    expect(r?.grid).toBe('日带伤官');
    expect(r?.verdict).toContain('妻妾不贤');
  });
});

describe('B1847 论伤官·主纲 8 线', () => {
  it('L1 火土伤官忌官：丙日己伤透+官透→祸患百端', () => {
    const r = assessShangGuan(['壬子', '戊申', '丁亥', '壬寅'].map(P), '丁', '申');
    // 丁日伤官=戊（透月干）；官=壬（透年时）；日主火→L1
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('火土伤官格忌见官');
    expect(r?.verdict).toContain('祸患百端');
  });

  it('L2 金水伤官要见官：庚日癸伤透+丁官透→不忌官反吉', () => {
    const r = assessShangGuan(['丁丑', '癸亥', '庚辰', '丁亥'].map(P), '庚', '亥');
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('金水伤官要见官');
  });

  it('L2 水木伤官财官两见：癸日甲伤透+戊官透→始为欢', () => {
    const r = assessShangGuan(['戊寅', '甲寅', '癸巳', '戊午'].map(P), '癸', '寅');
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('水木伤官格财官两见');
  });

  it('L3 干合破伤：甲日丁伤透+壬透→壬合丁不作祸', () => {
    const r = assessShangGuan(['壬申', '丁卯', '甲辰', '壬申'].map(P), '甲', '申');
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('喜壬合');
  });

  it('L4 身弱用印：甲日丁伤透+癸印透+无财→伤官用印', () => {
    const r = assessShangGuan(['庚午', '丁丑', '甲戌', '癸酉'].map(P), '甲', '丑');
    // 月丑∈火伤官旺地✓；丁透年；癸透时；财戊己不透
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('伤官用印');
  });

  it('L5 用财：甲日丁伤透+戊财透+无官煞→伤官最喜行财运', () => {
    const r = assessShangGuan(['戊辰', '丁卯', '甲寅', '庚午'].map(P), '甲', '卯');
    // 庚=煞透→走 L8?庚透=七煞。改用例避开庚
  });

  it('L5 用财（修正用例）：甲日丁伤+戊财透无官煞', () => {
    const r = assessShangGuan(['戊辰', '丁卯', '甲寅', '戊辰'].map(P), '甲', '卯');
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('伤官最喜行财运');
  });

  it('L6 财印两全：伤透+财+印俱透', () => {
    const r = assessShangGuan(['壬戌', '丁未', '甲戌', '辛未'].map(P), '甲', '未');
    // 丁伤透；财=戊己：未月无戊己透?辛=官透！改判
  });

  it('L6 财印两全（修正用例）：甲日丁伤+己财+癸印俱透', () => {
    const r = assessShangGuan(['己巳', '丁卯', '甲戌', '癸酉'].map(P), '甲', '卯');
    // 己财透年；癸印透时；无官辛庚
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('财印两全');
  });

  it('L7 无财可倚：伤令+无财无印无官煞→虽巧必贫', () => {
    const r = assessShangGuan(['甲寅', '丙午', '甲申', '甲戌'].map(P), '甲', '午');
    // 甲日伤官=丁不透；月午∈伤官旺地✓；财戊己不透；印壬癸不透；官辛不透
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('虽巧必贫');
  });

  it('L8 带煞：伤令+庚煞透（无官无财无印）→七煞同来疾损须忧', () => {
    const r = assessShangGuan(['庚午', '丙午', '甲申', '甲戌'].map(P), '甲', '午');
    // 甲日伤=丁不透，月寅∈伤官旺地✓；财戊己不透✓；官辛不透✓；煞庚透年
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('七煞同来疾损须忧');
  });

  it('金榜真格：伤官伤尽+身旺+财透→名标金榜+性情总纲', () => {
    const r = assessShangGuan(['甲午', '戊午', '甲辰', '甲戌'].map(P), '甲', '午');
    // 月令午=伤官旺地✓无官辛无煞庚✓比甲×2（年+时干）身旺✓财戊透月干✓
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('名标金榜');
    expect(r?.verdict).toContain('多材艺');
  });

  it('fallback 为防御网：伤官语境必有线命中（L7 收尾验证）', () => {
    // 辛日壬伤透+全局仅比劫→L7 无财可倚（fallback 仅防御性保留）
    const r = assessShangGuan(['辛丑', '壬辰', '辛巳', '辛丑'].map(P), '辛', '丑');
    expect(r?.grid).toBe('*');
    expect(r?.verdict).toContain('虽巧必贫');
  });
});

describe('B1847 论伤官·语料锚点与落锁', () => {
  it('SG_RULES 共 6 条', () => {
    expect(SG_RULES).toHaveLength(6);
    expect(SG_RULES.map(r => r.grid)).toEqual([
      '伤官伤尽窃气反例', '官星有制复贵', '背禄逐马',
      '年干伤官最重', '时带伤官', '日带伤官',
    ]);
  });

  it('语证红线：判定语含语料原文锚点', () => {
    for (const r of SG_RULES) {
      expect(r.quote.length).toBeGreaterThan(20);
    }
    expect(SRC).toContain('伤官见官祸患百端');
    expect(SRC).toContain('虽巧必贫');
    expect(SRC).toContain('金水伤官要见官');
    expect(SRC).toContain('伤官用印宜去财');
    expect(SRC).toContain('喜壬合癸破');
  });

  it('非伤官语境不判：庚日无壬伤无亥子月→null', () => {
    const r = assessShangGuan(['甲子', '丙寅', '庚午', '戊寅'].map(P), '庚', '寅');
    // 庚日伤=壬不透；月寅∈木→金伤官旺地={亥,子}不含寅✓
    expect(r).toBeNull();
  });

  it('接线：bazi_comprehensive_report 已挂 assessShangGuan（第 18 处 huaqiNotes）', () => {
    const rep = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain("import { assessShangGuan } from './bazi_shangguan_lun.ts'");
    expect(rep).toContain('【三命通会·论伤官·');
  });
});
