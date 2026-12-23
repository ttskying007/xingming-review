/**
 * B1738 化格配支分等锁
 * 出处：《神峰通考·人元消息赋》L3026（四组分等+丁壬原文缺）。
 * 口径：日干月干五合成立后以月支定级；月支不在等组→grade=null。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessHuageGrade } from '../../src/engine/bazi/bazi_huage_grade';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mk(dayGan: string, monthGan: string, monthZhi: string): BaziChart {
  return {
    year: { gan: '甲', zhi: '子', hiddenGans: [] },
    month: { gan: monthGan, zhi: monthZhi, hiddenGans: [] },
    day: { gan: dayGan, zhi: '午', hiddenGans: [] },
    hour: { gan: '庚', zhi: '申', hiddenGans: [] },
  } as unknown as BaziChart;
}

describe('B1738 化格配支分等（神峰通考·人元消息赋 L3026）', () => {
  it('甲己化土：寅/未上、丑/酉中、亥/子下', () => {
    expect(assessHuageGrade(mk('甲', '己', '寅'))?.grade).toBe('上');
    expect(assessHuageGrade(mk('己', '甲', '未'))?.grade).toBe('上'); // 双序对称
    expect(assessHuageGrade(mk('甲', '己', '丑'))?.grade).toBe('中');
    expect(assessHuageGrade(mk('甲', '己', '酉'))?.grade).toBe('中');
    expect(assessHuageGrade(mk('甲', '己', '亥'))?.grade).toBe('下');
    expect(assessHuageGrade(mk('甲', '己', '子'))?.grade).toBe('下');
  });

  it('乙庚化金：申/卯上、丑/酉中、午/亥下', () => {
    expect(assessHuageGrade(mk('乙', '庚', '申'))?.grade).toBe('上');
    expect(assessHuageGrade(mk('庚', '乙', '卯'))?.grade).toBe('上');
    expect(assessHuageGrade(mk('乙', '庚', '午'))?.grade).toBe('下');
  });

  it('丙辛化水：巳/寅上、辰/酉中、亥/子下', () => {
    expect(assessHuageGrade(mk('丙', '辛', '巳'))?.grade).toBe('上');
    expect(assessHuageGrade(mk('辛', '丙', '辰'))?.grade).toBe('中');
    expect(assessHuageGrade(mk('丙', '辛', '亥'))?.grade).toBe('下');
  });

  it('戊癸化火：子/卯上、巳/寅中、戌/亥下', () => {
    expect(assessHuageGrade(mk('戊', '癸', '子'))?.grade).toBe('上');
    expect(assessHuageGrade(mk('癸', '戊', '寅'))?.grade).toBe('中');
    expect(assessHuageGrade(mk('戊', '癸', '戌'))?.grade).toBe('下');
  });

  it('丁壬化木：grade=null 且 missingInSource=true（原文即缺）', () => {
    const r = assessHuageGrade(mk('丁', '壬', '亥'));
    expect(r?.combo).toBe('丁壬化木');
    expect(r?.grade).toBeNull();
    expect(r?.missingInSource).toBe(true);
  });

  it('月支不在等组→grade=null 但 missingInSource=false（不臆断）', () => {
    const r = assessHuageGrade(mk('甲', '己', '卯'));
    expect(r?.grade).toBeNull();
    expect(r?.missingInSource).toBe(false);
  });

  it('非五合日干月干→null', () => {
    expect(assessHuageGrade(mk('甲', '庚', '寅'))).toBeNull();
    expect(assessHuageGrade(mk('丙', '庚', '巳'))).toBeNull();
  });

  it('basisZhi 记录月支、combo 命名五组齐备', () => {
    expect(assessHuageGrade(mk('甲', '己', '寅'))?.basisZhi).toBe('寅');
    expect(assessHuageGrade(mk('戊', '癸', '子'))?.combo).toBe('戊癸化火');
  });

  it('B1738 接线锁：bazi_patterns 化格 details 注入分等附注', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_patterns.ts', import.meta.url), 'utf-8');
    expect(src).toContain("import { assessHuageGrade } from './bazi_huage_grade.ts'");
    expect(src).toContain('配支分等：月支');
  });
});
