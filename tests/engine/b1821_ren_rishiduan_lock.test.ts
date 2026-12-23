/**
 * B1821（三百七十五）六壬日十二时断锁测试
 * 语料：《三命通会》卷八 L4500~L4776（六壬日庚子~辛亥 12 段 × 6 壬日柱：子寅辰午申戌）。
 * 诚实不实装：命例引证/诗诀局名/行运细则/跨段联注合并（同 B1817/B1819 口径）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  REN_RI_SHIDUAN_RULES,
  assessRenRishiduan,
  assessXinRishiduan,
  type PillarLite,
} from '../../src/engine/bazi/bazi_liushi_rishiduan.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B1821 六壬日十二时断 规则表规模', () => {
  it('规则总数 ≥ 220（12 段总纲 + 日柱细断 + 季节分断）', () => {
    expect(REN_RI_SHIDUAN_RULES.length).toBeGreaterThanOrEqual(220);
  });

  it('12 个时柱段全覆盖（五鼠遁：庚子/辛丑/壬寅/癸卯/甲辰/乙巳/丙午/丁未/戊申/己酉/庚戌/辛亥）', () => {
    const segs = [...new Set(REN_RI_SHIDUAN_RULES.map(r => r.hourGanZhi))];
    expect(segs).toEqual(['庚子', '辛丑', '壬寅', '癸卯', '甲辰', '乙巳', '丙午', '丁未', '戊申', '己酉', '庚戌', '辛亥']);
  });

  it('每段恰有 1 条总纲（dayZhi=*）', () => {
    for (const h of ['庚子', '辛丑', '壬寅', '癸卯', '甲辰', '乙巳', '丙午', '丁未', '戊申', '己酉', '庚戌', '辛亥']) {
      const stars = REN_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h && r.dayZhi === '*');
      expect(stars.length, h).toBe(1);
    }
  });

  it('每条规则 verdict/quote 非空（quote ≥ 5 字 / verdict ≥ 4 字）', () => {
    for (const r of REN_RI_SHIDUAN_RULES) {
      expect(r.verdict.length, `${r.hourGanZhi}${r.dayZhi} verdict`).toBeGreaterThan(3);
      expect(r.quote.length, `${r.hourGanZhi}${r.dayZhi} quote`).toBeGreaterThan(4);
    }
  });
});

describe('B1821 判定语义', () => {
  it('壬子日庚子时辰月 → 杂气财官（月支 test）', () => {
    const hit = assessRenRishiduan([P('庚', '午'), P('戊', '辰'), P('壬', '子'), P('庚', '子')], '壬', '子', '庚', '子', '辰');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('杂气财官');
  });

  it('壬子日庚子时纯子 → 纯壬子羊刃贫防', () => {
    const hit = assessRenRishiduan([P('壬', '子'), P('壬', '子'), P('壬', '子'), P('庚', '子')], '壬', '子', '庚', '子', '子');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('羊刃贫防');
  });

  it('壬辰日甲辰时辰月 → 壬骑龙背大贵', () => {
    const hit = assessRenRishiduan([P('庚', '午'), P('戊', '辰'), P('壬', '辰'), P('甲', '辰')], '壬', '辰', '甲', '辰', '辰');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('壬骑龙背');
  });

  it('壬寅日壬寅时 → 壬趋艮格（无条件细断命中）', () => {
    const hit = assessRenRishiduan([P('庚', '午'), P('戊', '寅'), P('壬', '寅'), P('壬', '寅')], '壬', '寅', '壬', '寅', '午');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('壬趋艮格');
  });

  it('壬子日丙午时子午字重 → 水火既济极品', () => {
    const hit = assessRenRishiduan([P('庚', '午'), P('丙', '子'), P('壬', '子'), P('丙', '午')], '壬', '子', '丙', '午', '子');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('水火既济');
  });

  it('壬寅日丁未时亥卯未 → 丁壬化木（月支+他支）', () => {
    const hit = assessRenRishiduan([P('癸', '亥'), P('乙', '卯'), P('壬', '寅'), P('丁', '未')], '壬', '寅', '丁', '未', '亥');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('丁壬化木');
  });

  it('壬申日戊申时亥月 → 偏官有制吉（长生居申）', () => {
    const hit = assessRenRishiduan([P('辛', '亥'), P('己', '亥'), P('壬', '申'), P('戊', '申')], '壬', '申', '戊', '申', '亥');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('偏官有制吉');
  });

  it('壬戌日庚戌时纯戌 → 纯戌贵', () => {
    const hit = assessRenRishiduan([P('庚', '戌'), P('丙', '戌'), P('壬', '戌'), P('庚', '戌')], '壬', '戌', '庚', '戌', '戌');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('纯戌贵');
  });

  it('壬午日辛亥时丑月 → 丑月风宪', () => {
    const hit = assessRenRishiduan([P('辛', '丑'), P('庚', '寅'), P('壬', '午'), P('辛', '亥')], '壬', '午', '辛', '亥', '丑');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('丑月风宪');
  });

  it('非壬日 → null（不串庚/辛表）', () => {
    expect(assessRenRishiduan([P('庚', '午'), P('戊', '子'), P('庚', '子'), P('丙', '子')], '庚', '子', '庚', '子', '子')).toBeNull();
    expect(assessRenRishiduan([P('癸', '卯'), P('乙', '卯'), P('癸', '卯'), P('癸', '卯')], '癸', '卯', '庚', '子', '子')).toBeNull();
  });

  it('非六壬日柱（丑/未等）→ null（锁原文六支口径：子寅辰午申戌）', () => {
    const hit = assessRenRishiduan([P('庚', '午'), P('己', '丑'), P('壬', '丑'), P('庚', '子')], '壬', '丑', '庚', '子', '子');
    expect(hit).toBeNull();
  });

  it('辛日判定不受壬表影响（互斥）', () => {
    const hit = assessXinRishiduan([P('庚', '午'), P('己', '丑'), P('辛', '丑'), P('戊', '子')], '辛', '丑', '戊', '子', '丑');
    expect(hit).not.toBeNull();
  });
});

describe('B1821 语料保真锚点（繁体原文引文）', () => {
  const anchors: Array<[string, string]> = [
    ['庚子', '刃旺身强'],
    ['辛丑', '官印得位'],
    ['壬寅', '水火既濟'],
    ['癸卯', '身死刃生'],
    ['甲辰', '壬騎龍背'],
    ['乙巳', '財旺身絶'],
    ['丙午', '祿馬三奇'],
    ['丁未', '夫從妻化'],
    ['戊申', '水土混濁'],
    ['己酉', '敗處逢生'],
    ['庚戌', '梟臨財庫'],
    ['辛亥', '日祿居時'],
  ];
  for (const [hz, kw] of anchors) {
    it(`${hz} 段总纲引文含「${kw}」`, () => {
      const star = REN_RI_SHIDUAN_RULES.find(r => r.hourGanZhi === hz && r.dayZhi === '*');
      expect(star).toBeDefined();
      expect(`${star!.verdict}${star!.quote}`).toContain(kw);
    });
  }
});

describe('B1821 报告接线', () => {
  const reportSrc = readFileSync(
    resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'),
    'utf-8',
  );
  it('assessRenRishiduan 已导入', () => {
    expect(reportSrc).toContain('assessRenRishiduan');
  });
  it('huaqiNotes push 含「六壬日」与《三命通会》六壬日十二时断出处', () => {
    expect(reportSrc).toContain('`六壬日${renShiduan.hourGanZhi}时·${scope}：${renShiduan.verdict}');
    expect(reportSrc).toContain('《三命通会》六壬日十二时断》');
  });
});
