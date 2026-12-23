/**
 * B2181 锁：望斗经上篇宫星断语八线（A 方向·命海卷三望斗经语证）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWangdouShangpian } from '../../src/engine/qizheng/qizheng_wangdou_shangpian.ts';

function mkChart(pal: Record<string, string>, ming: string, shen: string, month: string) {
  const stars: Record<string, { name: string; palaceName: string }> = {};
  for (const [k, v] of Object.entries(pal)) stars[k] = { name: k, palaceName: v };
  return { isDaytime: true, mingGongName: ming, shenGongName: shen, mingDuName: '房', shenDuName: '壁', bazi: { month: { zhi: month } }, stars } as any;
}

describe('B2181 望斗经上篇断语引擎', () => {
  const chart = mkChart({
    太阳: '午', 太阴: '申', 火星: '申', 金星: '巳', 罗睺: '酉', 木星: '子',
  }, '卯', '亥', '未');
  const notes = assessWangdouShangpian(chart);
  const rules = notes.map((n) => n.rule);

  it('1.1 卜商哭子：子女宫(卯+5=申)火星', () => {
    expect(rules).toContain('卜商哭子');
    const n = notes.find((x) => x.rule === '卜商哭子')!;
    expect(n.verdict).toContain('申');
  });
  it('1.2 庄子鼓盆：夫妻宫(卯+2=巳)金星', () => {
    expect(rules).toContain('庄子鼓盆');
    expect(notes.find((x) => x.rule === '庄子鼓盆')!.verdict).toContain('巳');
  });
  it('1.3 六宫有战：奴仆宫(卯+6=酉)罗睺', () => {
    expect(rules).toContain('六宫有战');
  });
  it('1.4 四地空而无星：田宅宫(卯+7=戌)无星', () => {
    expect(rules).toContain('四地空而无星');
  });
  it('1.5 三位有刑：兄弟宫(寅)罗计', () => {
    const c2 = mkChart({ 太阳: '午', 罗睺: '辰' }, '卯', '亥', '未');
    expect(assessWangdouShangpian(c2).map((n) => n.rule)).toContain('三位有刑');
  });
  it('1.6 秋蟾升殿（月支申）/夏日临垣（月支未）', () => {
    const qiu = mkChart({ 太阴: '申' }, '卯', '亥', '申');
    expect(assessWangdouShangpian(qiu).map((n) => n.rule)).toContain('秋蟾升殿');
    expect(rules).toContain('夏日临垣');
  });
  it('1.7 身逢四余：身宫亥见孛', () => {
    const c3 = mkChart({ 月孛: '亥' }, '卯', '亥', '未');
    expect(assessWangdouShangpian(c3).map((n) => n.rule)).toContain('身逢四余');
  });
  it('1.8 财宫曜注：财帛宫(卯+9=寅)木星', () => {
    expect(rules).toContain('财宫曜注');
  });
  it('2.1 引语照录（繁体原文含「五位熒星爲惡曜」）', () => {
    const n = notes.find((x) => x.rule === '卜商哭子')!;
    expect(n.quote).toContain('五位熒星爲惡曜');
  });
  it('3.1 processor 接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessWangdouShangpian');
    expect(p).toContain('qizhengWangdouNotes');
  });
  it('3.2 台账 B2181（七百三十六）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2181（七百三十六');
  });
});
