/**
 * B1765 龙蛇混杂/猪犬侵凌锁：《三命通会》论天罗地网段
 * 辰年得巳（重）/巳年得辰（轻）/戌年得亥（轻）/亥年得戌（重）；
 * 女命敏感句红线不输出；与主干天罗地网（tianluo/diwang）分层不重复；接线锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { assessLongsheZhuquan } from '../../src/engine/bazi/bazi_longshe_zhuquan.ts';

const P = (pairs: [string, string][]) => pairs.map(([gan, zhi]) => ({ gan, zhi }));

describe('B1765 龙蛇混杂/猪犬侵凌', () => {
  it('四组锚例：辰巳/巳辰/戌亥/亥戌 重轻分级', () => {
    expect(assessLongsheZhuquan('辰', P([['甲', '辰'], ['丙', '寅'], ['己', '巳'], ['庚', '午']])).weight).toBe('重');
    expect(assessLongsheZhuquan('巳', P([['乙', '巳'], ['丙', '寅'], ['戊', '辰'], ['庚', '午']])).weight).toBe('轻');
    expect(assessLongsheZhuquan('戌', P([['甲', '戌'], ['丙', '寅'], ['乙', '亥'], ['庚', '午']])).weight).toBe('轻');
    expect(assessLongsheZhuquan('亥', P([['甲', '亥'], ['丙', '寅'], ['甲', '戌'], ['庚', '午']])).weight).toBe('重');
  });

  it('负例：辰年无巳不中；非四主支（子年）不中', () => {
    expect(assessLongsheZhuquan('辰', P([['甲', '辰'], ['丙', '寅'], ['甲', '卯'], ['庚', '午']])).hit).toBe(false);
    expect(assessLongsheZhuquan('子', P([['甲', '子'], ['丙', '寅'], ['己', '巳'], ['庚', '午']])).hit).toBe(false);
  });

  it('红线锁：女命敏感句不输出；登记句在 detail', () => {
    const r = assessLongsheZhuquan('辰', P([['甲', '辰'], ['丙', '寅'], ['己', '巳'], ['庚', '午']]));
    // 断语部分（首段，分号前）不含敏感句；登记句可提及（诚实化）
    const out = r.detail.split('；')[0];
    expect(out).not.toMatch(/破婚|害子|薄命|抱疾/);
    expect(r.detail).toContain('防象注记');
    expect(r.detail).toContain('女命红线');
  });

  it('分层锁：与主干天罗地网互斥推进（新模块不重复柱支级判定）+ 接线锁', () => {
    const src = readFileSync('src/engine/bazi/bazi_longshe_zhuquan.ts', 'utf-8');
    expect(src).toContain('年支定向交互');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessLongsheZhuquan(chart.year.zhi, maPillars)');
  });
});
