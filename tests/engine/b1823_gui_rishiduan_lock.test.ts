/**
 * B1823（三百七十七）六癸日十二时断锁测试
 * 语料：《三命通会》卷八 L4776~L5054（六癸日壬子~癸亥 12 段 × 6 癸日柱：丑卯巳未酉亥）。
 * 诚实不实装：命例引证/诗诀局名/行运细则/跨段联注（同 B1817/B1819/B1821 口径）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  GUI_RI_SHIDUAN_RULES,
  assessGuiRishiduan,
  assessRenRishiduan,
  type PillarLite,
} from '../../src/engine/bazi/bazi_liushi_rishiduan.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B1823 六癸日十二时断 规则表规模', () => {
  it('规则总数 ≥ 175（12 段总纲 + 日柱细断 + 季节分断）', () => {
    expect(GUI_RI_SHIDUAN_RULES.length).toBeGreaterThanOrEqual(175);
  });

  it('12 个时柱段全覆盖（五鼠遁戊癸起壬子）', () => {
    const segs = [...new Set(GUI_RI_SHIDUAN_RULES.map(r => r.hourGanZhi))];
    expect(segs).toEqual(['壬子', '癸丑', '甲寅', '乙卯', '丙辰', '丁巳', '戊午', '己未', '庚申', '辛酉', '壬戌', '癸亥']);
  });

  it('每段恰有 1 条总纲（dayZhi=*）', () => {
    for (const h of ['壬子', '癸丑', '甲寅', '乙卯', '丙辰', '丁巳', '戊午', '己未', '庚申', '辛酉', '壬戌', '癸亥']) {
      const stars = GUI_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h && r.dayZhi === '*');
      expect(stars.length, h).toBe(1);
    }
  });

  it('每条规则 verdict/quote 非空（verdict ≥ 3 字 / quote ≥ 5 字）', () => {
    for (const r of GUI_RI_SHIDUAN_RULES) {
      expect(r.verdict.length, `${r.hourGanZhi}${r.dayZhi} verdict`).toBeGreaterThan(2);
      expect(r.quote.length, `${r.hourGanZhi}${r.dayZhi} quote`).toBeGreaterThan(4);
    }
  });
});

describe('B1823 判定语义', () => {
  it('癸亥日壬子时亥月（纯亥）→ 飞天禄马大贵', () => {
    const hit = assessGuiRishiduan([P('癸', '亥'), P('癸', '亥'), P('癸', '亥'), P('壬', '子')], '癸', '亥', '壬', '子', '亥');
    expect(hit).not.toBeNull();
    expect(hit!.dayZhi).toBe('亥');
    expect(hit!.verdict).toContain('飞天禄马');
  });

  it('癸巳日壬子时辰月 → 不贵终富', () => {
    const hit = assessGuiRishiduan([P('庚', '辰'), P('戊', '辰'), P('癸', '巳'), P('壬', '子')], '癸', '巳', '壬', '子', '辰');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('不贵终富');
  });

  it('癸丑日癸丑时午月 → 拱禄格午月平常', () => {
    const hit = assessGuiRishiduan([P('戊', '午'), P('己', '未'), P('癸', '丑'), P('癸', '丑')], '癸', '丑', '癸', '丑', '午');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('午月平常');
  });

  it('癸卯日甲寅时亥月 → 亥卯木月至贵', () => {
    const hit = assessGuiRishiduan([P('辛', '亥'), P('乙', '亥'), P('癸', '卯'), P('甲', '寅')], '癸', '卯', '甲', '寅', '亥');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('至贵');
  });

  it('癸未日乙卯时辰月 → 辰戌申子月贵', () => {
    const hit = assessGuiRishiduan([P('庚', '辰'), P('甲', '申'), P('癸', '未'), P('乙', '卯')], '癸', '未', '乙', '卯', '辰');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toBe('辰戌申子月贵');
  });

  it('癸酉日戊午时纯午月 → 寅午戌化火合局（未日）+ 子年子贵（酉日）分野', () => {
    const h1 = assessGuiRishiduan([P('戊', '午'), P('戊', '午'), P('癸', '未'), P('戊', '午')], '癸', '未', '戊', '午', '午');
    expect(h1).not.toBeNull();
    expect(h1!.verdict).toContain('寅午戌化火合局');
    const h2 = assessGuiRishiduan([P('壬', '子'), P('壬', '子'), P('癸', '酉'), P('戊', '午')], '癸', '酉', '戊', '午', '子');
    expect(h2).not.toBeNull();
    expect(h2!.verdict).toContain('子年子贵');
  });

  it('癸亥日庚申时子月 → 子申近侍有权', () => {
    const hit = assessGuiRishiduan([P('壬', '子'), P('辛', '亥'), P('癸', '亥'), P('庚', '申')], '癸', '亥', '庚', '申', '子');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('子申近侍有权');
  });

  it('癸亥日癸亥时亥月 → 冬月飞天禄马贵显', () => {
    const hit = assessGuiRishiduan([P('癸', '亥'), P('癸', '亥'), P('癸', '亥'), P('癸', '亥')], '癸', '亥', '癸', '亥', '亥');
    expect(hit).not.toBeNull();
    expect(hit!.verdict).toContain('飞天禄马');
  });

  it('非癸日 → null（不串壬表）', () => {
    expect(assessGuiRishiduan([P('癸', '亥'), P('癸', '亥'), P('壬', '子'), P('庚', '子')], '壬', '子', '壬', '子', '子')).toBeNull();
    expect(assessRenRishiduan([P('癸', '亥'), P('癸', '丑'), P('癸', '丑'), P('癸', '丑')], '癸', '丑', '癸', '丑', '丑')).toBeNull();
  });

  it('非六癸日柱（辰等）→ null（锁原文六支口径：丑卯巳未酉亥）', () => {
    const hit = assessGuiRishiduan([P('庚', '辰'), P('甲', '辰'), P('癸', '辰'), P('壬', '子')], '癸', '辰', '壬', '子', '子');
    expect(hit).toBeNull();
  });
});

describe('B1823 语料保真锚点（繁体原文引文）', () => {
  const anchors: Array<[string, string]> = [
    ['壬子', '日祿歸時'],
    ['癸丑', '支得隱鬼'],
    ['甲寅', '刑合財官'],
    ['乙卯', '食神干旺'],
    ['丙辰', '身坐官庫'],
    ['丁巳', '癸合財官'],
    ['戊午', '化氣成火局'],
    ['己未', '鬼旺身衰'],
    ['庚申', '專印合祿'],
    ['辛酉', '明暗梟神'],
    ['壬戌', '水火既濟'],
    ['癸亥', '祿馬飛天格'],
  ];
  for (const [hz, kw] of anchors) {
    it(`${hz} 段总纲引文含「${kw}」`, () => {
      const star = GUI_RI_SHIDUAN_RULES.find(r => r.hourGanZhi === hz && r.dayZhi === '*');
      expect(star).toBeDefined();
      expect(`${star!.verdict}${star!.quote}`).toContain(kw);
    });
  }
});

describe('B1823 报告接线', () => {
  const reportSrc = readFileSync(
    resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'),
    'utf-8',
  );
  it('assessGuiRishiduan 已导入', () => {
    expect(reportSrc).toContain('assessGuiRishiduan');
  });
  it('huaqiNotes push 含「六癸日」与《三命通会》六癸日十二时断出处', () => {
    expect(reportSrc).toContain('`六癸日${guiShiduan.hourGanZhi}时·${scope}：${guiShiduan.verdict}');
    expect(reportSrc).toContain('《三命通会》六癸日十二时断》');
  });
});
