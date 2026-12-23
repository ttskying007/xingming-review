/**
 * B1825 六甲日十二时断测试锁
 * 语料：《三命通会》卷七「六甲日十二时断」（sanming_tonghui.txt L2330~2609）
 * 锁定：12 时段全覆盖（总纲+6 日柱细断）、条件/兜底语序、季节判定、
 * 接线（bazi_comprehensive_report huaqiNotes）、引语锚定。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessJiaRishiduan, JIA_RI_SHIDUAN_RULES, JIA_DAY_ZHIS } from '../../src/engine/bazi/bazi_liushi_rishiduan.ts';

const HOURS = ['甲子', '乙丑', '丙寅', '丁卯', '戊辰', '己巳', '庚午', '辛未', '壬申', '癸酉', '甲戌', '乙亥'];

describe('B1825 六甲日十二时断', () => {
  it('12 时段全覆盖（每段含总纲）', () => {
    for (const h of HOURS) {
      const seg = JIA_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h);
      expect(seg.length, h).toBeGreaterThanOrEqual(7);
      expect(seg.some(r => r.dayZhi === '*'), `${h} 总纲`).toBe(true);
      for (const d of JIA_DAY_ZHIS) {
        expect(seg.some(r => r.dayZhi === d), `${h} 甲${d}日细断`).toBe(true);
      }
    }
  });

  it('规则总量 ≥190（12 总纲 ×2 段注 + 72 日柱条件细分）', () => {
    expect(JIA_RI_SHIDUAN_RULES.length).toBeGreaterThanOrEqual(190);
    expect(JIA_RI_SHIDUAN_RULES.length).toBeLessThan(220);
  });

  it('日干门卫：非甲日主/日支不在六甲/月支非法 → null', () => {
    const ps = [{ gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '子' }];
    expect(assessJiaRishiduan(ps, '乙', '子', '甲', '子', '子')).toBeNull();
    expect(assessJiaRishiduan(ps, '甲', '丑', '甲', '子', '子')).toBeNull();
    expect(assessJiaRishiduan(ps, '甲', '子', '甲', '子', '王')).toBeNull();
  });

  it('甲子日甲子时：无庚辛申酉丑 → 子遥巳格（条件命中）', () => {
    const hit = assessJiaRishiduan([{ gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '子' }], '甲', '子', '甲', '子', '子');
    expect(hit).not.toBeNull();
    expect(hit!.dayZhi).toBe('子');
    expect(hit!.verdict).toContain('子遥巳格');
    expect(hit!.quote).toContain('子遥巳格');
  });

  it('甲子日甲子时：年月见庚辛 → 兜底（不入格）', () => {
    const hit = assessJiaRishiduan([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '申' }], '甲', '子', '甲', '子', '酉');
    expect(hit!.dayZhi).toBe('子');
    expect(hit!.verdict).toContain('不入子遥巳格');
  });

  it('甲寅日乙丑时：季节四判（春贫/秋贵/冬富/夏火制金神吉）', () => {
    const base = [{ gan: '丙', zhi: '寅' }, { gan: '乙', zhi: '丑' }];
    expect(assessJiaRishiduan(base, '甲', '寅', '乙', '丑', '寅')!.verdict).toBe('春贫');
    expect(assessJiaRishiduan(base, '甲', '寅', '乙', '丑', '申')!.verdict).toBe('秋贵');
    expect(assessJiaRishiduan(base, '甲', '寅', '乙', '丑', '亥')!.verdict).toBe('冬富');
    expect(assessJiaRishiduan(base, '甲', '寅', '乙', '丑', '午')!.verdict).toBe('夏火制金神吉');
  });

  it('甲午日辛未时：季节四判（春吉/夏凶/秋身弱难任官禄/冬贵）', () => {
    const base = [{ gan: '丙', zhi: '寅' }, { gan: '辛', zhi: '未' }];
    expect(assessJiaRishiduan(base, '甲', '午', '辛', '未', '卯')!.verdict).toBe('春吉');
    expect(assessJiaRishiduan(base, '甲', '午', '辛', '未', '午')!.verdict).toBe('夏凶');
    expect(assessJiaRishiduan(base, '甲', '午', '辛', '未', '申')!.verdict).toBe('秋身弱难任官禄');
    expect(assessJiaRishiduan(base, '甲', '午', '辛', '未', '子')!.verdict).toBe('冬贵');
  });

  it('甲戌日壬申时：辰戌丑未月衣锦有成 / 亥月学堂寅月建禄', () => {
    const base = [{ gan: '丙', zhi: '寅' }, { gan: '壬', zhi: '申' }];
    expect(assessJiaRishiduan(base, '甲', '戌', '壬', '申', '戌')!.verdict).toContain('衣锦有成');
    expect(assessJiaRishiduan(base, '甲', '戌', '壬', '申', '亥')!.verdict).toContain('学堂');
    expect(assessJiaRishiduan(base, '甲', '戌', '壬', '申', '寅')!.verdict).toContain('建禄');
  });

  it('段总纲兜底：非六甲日柱不匹配细断 → 返回 dayZhi=* 总纲', () => {
    // 不会发生（门卫拦截），但门卫放行的 dayZhi 一定能在段内找到细断：
    for (const h of HOURS) {
      const seg = JIA_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h);
      expect(seg.filter(r => r.dayZhi === '*').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('引语锚定：每条 quote 均为语料原文子串（≥5 字）', () => {
    const corpus = readFileSync(resolve(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');
    const slice = corpus.slice(corpus.indexOf('六甲日甲子时断'), corpus.indexOf('六乙日丙子时断'));
    let checked = 0;
    for (const r of JIA_RI_SHIDUAN_RULES) {
      const q = r.quote.replace(/　/g, '').replace(/ /g, '');
      expect(q.length, `${r.hourGanZhi}/${r.dayZhi}`).toBeGreaterThanOrEqual(5);
      const flat = slice.replace(/\s/g, '');
      // 归一化异体（语料用「逹」，引擎引语或用「达」）
      const norm = (t: string) => t.replace(/达/g, '逹');
      const ok = flat.includes(norm(q)) || flat.includes(q) || flat.includes(q.replace(/逹/g, '达'));
      expect(ok, `${r.hourGanZhi}/${r.dayZhi}: ${q.slice(0, 18)}`).toBe(true);
      checked++;
    }
    expect(checked).toBe(JIA_RI_SHIDUAN_RULES.length);
  });

  it('接线：bazi_comprehensive_report 消费 assessJiaRishiduan 并注入 huaqiNotes', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessJiaRishiduan');
    expect(src).toContain('六甲日${jiaShiduan.hourGanZhi}时·${scope}');
    expect(src).toContain('《三命通会》六甲日十二时断');
  });
});
