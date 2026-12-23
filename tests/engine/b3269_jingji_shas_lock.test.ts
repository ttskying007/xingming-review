/**
 * B3269 锁：《五行精纪·墓杀/离鄕杀》机判（杀族逐节起例审验后装机）。
 * 语证：wuxing_jingji.txt @121398（墓杀）/@124864（离鄕杀）。
 * 更正锁：轩车杀=B2277 已装、破外杀=B277 已装（B3265 抽样误判 MISS 更正）。
 */
import { describe, it, expect } from 'vitest';
import {
  assessJingjiShas,
  MUSHA_QUOTE, LIXIANG_QUOTE,
  type PillarLite,
} from '../../src/engine/bazi/bazi_jingji_shas.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3269 五行精纪墓杀/离鄕杀', () => {
  it('语证 verbatim 锚', () => {
    expect(MUSHA_QUOTE).toContain('主多坎坷，为事蹇塞，行年至此，亦然');
    expect(LIXIANG_QUOTE).toBe('以上日时犯者，主离鄕并祖业，子午卯酉上安命者同。');
  });

  it('墓杀·申子辰人月日时见辰命中', () => {
    const hits = assessJingjiShas([P('甲', '子'), P('丙', '寅'), P('戊', '辰'), P('庚', '申')], '子');
    const ms = hits.filter(h => h.sha === '墓杀');
    expect(ms.length).toBe(1);
    expect(ms[0].detail).toBe('子人日支见辰（异方三命入墓）');
    expect(ms[0].verdict).toContain('主多坎坷，为事蹇塞');
  });

  it('墓杀·年支自坐本局墓支不计（辰年见辰月外无墓支）', () => {
    const hits = assessJingjiShas([P('甲', '辰'), P('丙', '寅'), P('戊', '午'), P('庚', '申')], '辰');
    expect(hits.filter(h => h.sha === '墓杀').length).toBe(0);
  });

  it('墓杀·四局全映射（寅午戌→戌/巳酉丑→丑/亥卯未→未）', () => {
    expect(assessJingjiShas([P('甲', '寅'), P('丙', '戌'), P('戊', '午'), P('庚', '申')], '寅')
      .filter(h => h.sha === '墓杀').length).toBe(1);
    expect(assessJingjiShas([P('乙', '巳'), P('丁', '丑'), P('己', '酉'), P('辛', '卯')], '巳')
      .filter(h => h.sha === '墓杀').length).toBe(1);
    expect(assessJingjiShas([P('丙', '亥'), P('戊', '未'), P('庚', '卯'), P('壬', '子')], '亥')
      .filter(h => h.sha === '墓杀').length).toBe(1);
  });

  it('离鄕杀·日/时支见本局旺支命中（将星同位凶读声明）', () => {
    const hits = assessJingjiShas([P('甲', '寅'), P('丙', '子'), P('戊', '午'), P('庚', '辰')], '寅');
    const lx = hits.filter(h => h.sha === '离鄕杀');
    expect(lx.length).toBe(1);
    expect(lx[0].detail).toBe('寅人日支见午（三合中见类）');
    expect(lx[0].verdict).toContain('将星同位凶读');
    expect(lx[0].verdict).toContain('主离鄕并祖业');
  });

  it('离鄕杀·月支见旺支不命中（原文限日时）', () => {
    const hits = assessJingjiShas([P('甲', '寅'), P('丙', '午'), P('戊', '辰'), P('庚', '申')], '寅');
    expect(hits.filter(h => h.sha === '离鄕杀').length).toBe(0);
  });

  it('并列多命中+负例+柱数不足', () => {
    // 子人：日支辰(墓)+时支子(旺)——墓杀+离鄕杀齐出
    const both = assessJingjiShas([P('甲', '子'), P('丙', '寅'), P('戊', '辰'), P('庚', '子')], '子');
    const shas = both.map(h => h.sha).sort();
    expect(shas).toEqual(['离鄕杀', '墓杀'].sort());
    expect(assessJingjiShas([P('甲', '午'), P('丙', '寅'), P('戊', '辰'), P('庚', '申')], '午').length).toBe(0);
    expect(assessJingjiShas([P('甲', '子'), P('丙', '寅'), P('戊', '辰')], '子').length).toBe(0);
  });

  it('登记锁：红线/起例不全八节不装——模块内无其判据', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/bazi/bazi_jingji_shas.ts', 'utf-8');
    for (const name of ['三公杀', '吞餤杀', '三战杀', '爪牙杀', '天印杀', '自刑杀', '沐浴杀', '暗金杀']) {
      expect(src).toContain(`【${name}】`);
    }
    expect(src).not.toContain("sha: '三公杀'");
    expect(src).not.toContain("sha: '沐浴杀'");
    // 更正锁：轩车杀=B2277 已装
    expect(src).toContain('B2277 论杂气已装');
  });

  it('综合报告接线静态语证', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessJingjiShas(shidiPillars, chart.year.zhi)");
    expect(src).toContain('【五行精纪·${js.sha}】');
  });
});
