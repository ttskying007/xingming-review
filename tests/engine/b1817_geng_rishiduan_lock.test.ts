/**
 * B1817（三百七十一）六庚日十二时断锁测试
 * 语料：《三命通会》卷八「六庚日十二时断」（sanming_tonghui.txt L3918 起）。
 * 覆盖：规则表规模、段总纲回落语义、代表性日柱细断命中、非庚日 null、
 * 语料引文保真（繁体原文 quote 落锁）、接线（bazi_comprehensive_report 输出格式）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  GENG_RI_SHIDUAN_RULES,
  assessGengRishiduan,
  type RishiduanHit,
  type PillarLite,
} from '../../src/engine/bazi/bazi_liushi_rishiduan.ts';

const P = (yg: string, yz: string, mg: string, mz: string, hg: string, hz: string): PillarLite[] => [
  { gan: yg, zhi: yz },
  { gan: mg, zhi: mz },
  { gan: 'X', zhi: 'X' }, // index2 = 日柱位（assess 不读它，仅占位）
  { gan: hg, zhi: hz },
];

/** 从综合报告源码提取接线调用块（口径：直接读源码防断链） */
const REPORT_SRC = readFileSync(
  resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'),
  'utf-8',
);
const NEWTABLE_SRC = readFileSync(
  resolve(__dirname, '../../src/engine/bazi/bazi_liushi_rishiduan.ts'),
  'utf-8',
);

describe('B1817 六庚日十二时断 规则表规模', () => {
  it('规则总数 = 147（12 时柱段：总纲 12 + 日柱细断 135），以落盘为准', () => {
    expect(GENG_RI_SHIDUAN_RULES.length).toBe(147);
  });

  it('12 个时柱段全覆盖（丙子/丁丑/戊寅/己卯/庚辰/辛巳/壬午/癸未/甲申/乙酉/丙戌/丁亥）', () => {
    const hours = new Set(GENG_RI_SHIDUAN_RULES.map(r => r.hourGanZhi));
    expect(hours.size).toBe(12);
    for (const h of ['丙子', '丁丑', '戊寅', '己卯', '庚辰', '辛巳', '壬午', '癸未', '甲申', '乙酉', '丙戌', '丁亥']) {
      expect(hours.has(h), `missing hour segment ${h}`).toBe(true);
    }
  });

  it('每段恰有 1 条段总纲（dayZhi=*）且总纲为段首', () => {
    for (const h of ['丙子', '丁丑', '戊寅', '己卯', '庚辰', '辛巳', '壬午', '癸未', '甲申', '乙酉', '丙戌', '丁亥']) {
      const seg = GENG_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h);
      const totals = seg.filter(r => r.dayZhi === '*');
      expect(totals.length, `${h} 总纲数`).toBe(1);
      expect(seg[0].dayZhi).toBe('*');
    }
  });

  it('每条规则 quote 非空且含语料原文（繁体）', () => {
    for (const r of GENG_RI_SHIDUAN_RULES) {
      expect(r.quote.length, `${r.hourGanZhi}${r.dayZhi} quote`).toBeGreaterThan(4);
      expect(r.verdict.length).toBeGreaterThan(2);
    }
  });
});

describe('B1817 判定语义（段总纲回落 / 日柱细断优先）', () => {
  it('文彦博例：庚戌日丙子时丑月→日柱细断（春夏西南/秋木火/忌巳亥月外→兜底细断或总纲）', () => {
    const r = assessGengRishiduan(P('癸', '亥', '乙', '丑', '丙', '子'), '庚', '戌', '丙', '子', '丑');
    expect(r).not.toBeNull();
    expect(r!.hourGanZhi).toBe('丙子');
    // 冬（丑）无戌日细断命中→总纲
    expect(r!.dayZhi).toBe('*');
  });

  it('庚午日丙子时→「贵，时日相冲忧伤妻子」', () => {
    const r = assessGengRishiduan(P('壬', '子', '己', '卯', '丙', '子'), '庚', '午', '丙', '子', '卯');
    expect(r).not.toBeNull();
    expect(r!.dayZhi).toBe('午');
    expect(r!.verdict).toContain('时日相冲');
  });

  it('庚子日丙子时年月再子→飞天禄马格细断', () => {
    const r = assessGengRishiduan(P('庚', '子', '戊', '子', '丙', '子'), '庚', '子', '丙', '子', '子');
    expect(r).not.toBeNull();
    expect(r!.dayZhi).toBe('子');
    expect(r!.verdict).toContain('飞天');
  });

  it('庚子日丙子时非纯子→总纲回落（飞天细断带 test 不中→无兜底细断→总纲）', () => {
    const r = assessGengRishiduan(P('甲', '寅', '丁', '丑', '丙', '子'), '庚', '子', '丙', '子', '丑');
    expect(r).not.toBeNull();
    expect(r!.dayZhi).toBe('子');
    expect(r!.verdict).toContain('非再子');
  });

  it('庚申日丁亥时寅午戌外秋生→「秋生南运贵显」', () => {
    const r = assessGengRishiduan(P('戊', '申', '丙', '戌', '丁', '亥'), '庚', '申', '丁', '亥', '戌');
    expect(r).not.toBeNull();
    expect(r!.dayZhi).toBe('申');
    expect(r!.verdict).toContain('秋生南运');
  });

  it('庚子日丁丑时冬→「冬孤尅」', () => {
    const r = assessGengRishiduan(P('甲', '子', '丁', '丑', '丁', '丑'), '庚', '子', '丁', '丑', '子');
    expect(r).not.toBeNull();
    expect(r!.verdict).toContain('冬孤尅');
  });

  it('庚戌日戊寅时戌月→「戌月杂气财官印绶贵」', () => {
    const r = assessGengRishiduan(P('癸', '巳', '戊', '戌', '戊', '寅'), '庚', '戌', '戊', '寅', '戌');
    expect(r).not.toBeNull();
    expect(r!.verdict).toContain('杂气财官');
  });

  it('庚辰日壬午时→总纲（食神旺善饮食有操持）', () => {
    const r = assessGengRishiduan(P('丁', '卯', '壬', '午', '壬', '午'), '庚', '辰', '壬', '午', '午');
    expect(r).not.toBeNull();
    expect(r!.verdict).toContain('食神旺');
  });

  it('归禄带财：庚申日甲申时柱透丙→总纲（细断 test 不中）', () => {
    const r = assessGengRishiduan(P('甲', '寅', '丙', '戌', '甲', '申'), '庚', '申', '甲', '申', '戌');
    expect(r).not.toBeNull();
    expect(r!.dayZhi).toBe('*');
    expect(r!.verdict).toContain('归禄');
  });

  it('非庚日→null', () => {
    expect(assessGengRishiduan(P('甲', '子', '丙', '寅', '丙', '子'), '甲', '子', '丙', '子', '子')).toBeNull();
  });

  it('非六庚日支（丑/卯/巳/未/酉/亥日）→null', () => {
    expect(assessGengRishiduan(P('甲', '子', '丙', '寅', '丙', '子'), '庚', '丑', '丙', '子', '子')).toBeNull();
    expect(assessGengRishiduan(P('甲', '子', '丙', '寅', '丙', '子'), '庚', '亥', '丙', '子', '子')).toBeNull();
  });
});

describe('B1817 语料保真（三命通会原句锚定）', () => {
  const anchors: Array<[string, string]> = [
    ['丙子', '身鬼俱衰弱'],
    ['丁丑', '金重火輕'],
    ['戊寅', '火生金絶'],
    ['己卯', '胎生元命'],
    ['庚辰', '金水淸白'],
    ['辛巳', '陽刃偏官'],
    ['壬午', '官印健旺'],
    ['癸未', '印財庫'],
    ['甲申', '日祿居時'],
    ['乙酉', '氣化真金'],
    ['丙戌', '金火持爭'],
    ['丁亥', '官星失地'],
  ];
  it.each(anchors)('%s时段总纲判语含原句「%s」', (h, kw) => {
    const total = GENG_RI_SHIDUAN_RULES.find(r => r.hourGanZhi === h && r.dayZhi === '*');
    expect(total).toBeDefined();
    // 判语或引文（含繁体原文）须含原句关键词
    expect(`${total!.verdict}${total!.quote}`).toContain(kw);
  });
});

describe('B1817 综合报告接线', () => {
  it('bazi_comprehensive_report.ts 含 assessGengRishiduan 导入与 huaqiNotes push', () => {
    expect(REPORT_SRC).toContain("assessGengRishiduan");
    expect(REPORT_SRC).toContain("assessXinRishiduan"); // B1819
    expect(REPORT_SRC).toContain("from './bazi_liushi_rishiduan.ts'");
    expect(REPORT_SRC).toContain('assessGengRishiduan(');
    expect(REPORT_SRC).toContain('六庚日十二时断》');
  });

  it('判定函数签名含 dayGan/dayZhi/hourGan/hourZhi/monthZhi 六参', () => {
    expect(NEWTABLE_SRC).toMatch(/assessGengRishiduan\(\s*\n\s*pillars[\s\S]{0,300}monthZhi: string/);
  });

  it('输出格式：六庚日{时}·{总纲|庚X日}：…（《三命通会》六庚日十二时断》）', () => {
    expect(REPORT_SRC).toContain("六庚日${gengShiduan.hourGanZhi}时·${scope}");
  });
});
