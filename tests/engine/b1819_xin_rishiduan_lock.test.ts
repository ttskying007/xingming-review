/**
 * B1819（三百七十三）六辛日十二时断锁测试
 * 语料：《三命通会》卷八 L4226~L4500（六辛日戊子~己亥 12 段 × 6 辛日柱）。
 * 诚实不实装：命例引证/诗诀局名（寒门生贵局等 24 局）/行运细则/跨段联注合并。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  XIN_RI_SHIDUAN_RULES,
  assessXinRishiduan,
  assessGengRishiduan,
  type PillarLite,
} from '../../src/engine/bazi/bazi_liushi_rishiduan.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B1819 六辛日十二时断 规则表规模', () => {
  it('规则总数 ≥ 160（12 段总纲 + 日柱细断 + 季节分断）', () => {
    expect(XIN_RI_SHIDUAN_RULES.length).toBeGreaterThanOrEqual(160);
  });

  it('12 个时柱段全覆盖（五鼠遁：戊子/己丑/庚寅/辛卯/壬辰/癸巳/甲午/乙未/丙申/丁酉/戊戌/己亥）', () => {
    const segs = new Set(XIN_RI_SHIDUAN_RULES.map(r => r.hourGanZhi));
    expect(segs).toEqual(new Set(['戊子', '己丑', '庚寅', '辛卯', '壬辰', '癸巳', '甲午', '乙未', '丙申', '丁酉', '戊戌', '己亥']));
  });

  it('每段恰有 1 条总纲（dayZhi=*）', () => {
    for (const h of ['戊子', '己丑', '庚寅', '辛卯', '壬辰', '癸巳', '甲午', '乙未', '丙申', '丁酉', '戊戌', '己亥']) {
      const stars = XIN_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h && r.dayZhi === '*');
      expect(stars.length, h).toBe(1);
    }
  });

  it('每条规则 verdict/quote 非空（quote ≥ 4 字）', () => {
    for (const r of XIN_RI_SHIDUAN_RULES) {
      expect(r.verdict.length, `${r.hourGanZhi}${r.dayZhi} verdict`).toBeGreaterThan(3);
      expect(r.quote.length, `${r.hourGanZhi}${r.dayZhi} quote`).toBeGreaterThan(3);
    }
  });
});

describe('B1819 五鼠遁时柱映射（辛日起戊子）', () => {
  it('辛日十二时柱顺序正确', () => {
    // 辛日：戊子己丑庚寅辛卯壬辰癸巳甲午乙未丙申丁酉戊戌己亥
    const expected = ['戊子', '己丑', '庚寅', '辛卯', '壬辰', '癸巳', '甲午', '乙未', '丙申', '丁酉', '戊戌', '己亥'];
    const segs = [...new Set(XIN_RI_SHIDUAN_RULES.map(r => r.hourGanZhi))];
    expect(segs).toEqual(expected);
  });
});

describe('B1819 判定语义', () => {
  it('辛丑日戊子时丑月 → 杂气财官贵（月支 test）', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('己', '丑'), P('辛', '丑'), P('戊', '子')], '辛', '丑', '戊', '子', '丑');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('杂气财官');
  });

  it('辛丑日戊子时辰月（非丑）→ 纯辰行西运都宪', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('戊', '辰'), P('辛', '丑'), P('戊', '子')], '辛', '丑', '戊', '子', '辰');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('纯辰');
  });

  it('辛丑日己丑时秋 → 孤浊滞申酉月金旺（季节过滤）', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('丁', '酉'), P('辛', '丑'), P('己', '丑')], '辛', '丑', '己', '丑', '酉');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('孤浊滞');
  });

  it('辛巳日癸巳时寅月 → 化贵子午年寅午戌月贵', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('戊', '寅'), P('辛', '巳'), P('癸', '巳')], '辛', '巳', '癸', '巳', '寅');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('化贵');
  });

  it('辛亥日己亥时亥年月再亥 → 飞天禄马（纯亥）', () => {
    const hit = assessXinRishiduan([P('癸', '亥'), P('癸', '亥'), P('辛', '亥'), P('己', '亥')], '辛', '亥', '己', '亥', '亥');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('飞天禄马');
  });

  it('辛卯日丁酉时卯+酉 → 时日并冲', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('己', '卯'), P('辛', '卯'), P('丁', '酉')], '辛', '卯', '丁', '酉', '午');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('时日并冲');
  });

  it('辛未日丙申时春 → 春清贵（季节）', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('戊', '寅'), P('辛', '未'), P('丙', '申')], '辛', '未', '丙', '申', '寅');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('春清贵');
  });

  it('非辛日 → null（不串庚表）', () => {
    expect(assessXinRishiduan([P('庚', '午'), P('戊', '子'), P('庚', '子'), P('丙', '子')], '庚', '子', '戊', '子', '子')).toBeNull();
    expect(assessXinRishiduan([P('甲', '午'), P('丙', '寅'), P('甲', '辰'), P('甲', '子')], '甲', '辰', '甲', '子', '子')).toBeNull();
  });

  it('非六辛日柱（辰/戌等）→ null（锁原文六支口径：丑卯巳未酉亥）', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('戊', '辰'), P('辛', '辰'), P('戊', '子')], '辛', '辰', '戊', '子', '子');
    expect(hit).toBeNull();
  });

  it('庚日判定不受辛表影响（互斥）', () => {
    const hit = assessGengRishiduan([P('庚', '午'), P('戊', '子'), P('庚', '子'), P('丙', '子')], '庚', '子', '丙', '子', '子');
    expect(hit).not.toBeNull();
  });
});

describe('B1819 语料保真锚点（繁体原文引文）', () => {
  const anchors: Array<[string, string]> = [
    ['戊子', '六陰朝陽'],
    ['己丑', '金土相爭'],
    ['庚寅', '天乙貴'],
    ['辛卯', '比肩分財'],
    ['壬辰', '暗金沈水底'],
    ['癸巳', '官印扶身'],
    ['甲午', '鬼旺身衰'],
    ['乙未', '天財入庫'],
    ['丙申', '丙辛化水'],
    ['丁酉', '火金持爭'],
    ['戊戌', '祿同印堂同居'],
    ['己亥', '飛祿合局'],
  ];
  for (const [hz, kw] of anchors) {
    it(`${hz} 段总纲引文含「${kw}」`, () => {
      const star = XIN_RI_SHIDUAN_RULES.find(r => r.hourGanZhi === hz && r.dayZhi === '*');
      expect(star).toBeDefined();
      expect(`${star!.verdict}${star!.quote}`).toContain(kw);
    });
  }
});

describe('B1819 报告接线', () => {
  const reportSrc = readFileSync(
    resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'),
    'utf-8',
  );
  it('assessXinRishiduan 已导入', () => {
    expect(reportSrc).toContain('assessXinRishiduan');
    expect(reportSrc).toContain("from './bazi_liushi_rishiduan.ts'");
  });
  it('huaqiNotes push 含「六辛日」与《三命通会》六辛日十二时断出处', () => {
    expect(reportSrc).toContain('`六辛日${xinShiduan.hourGanZhi}时·${scope}：${xinShiduan.verdict}');
    expect(reportSrc).toContain('《三命通会》六辛日十二时断》');
  });
});
