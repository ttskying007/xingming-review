/** B2411 锁：渊海女命总断歌/滚浪桃花 非性别结构判 3 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiNvGe } from '../../src/engine/bazi/bazi_yuanhai_nvge.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiNvGe(mk(s)).map((n) => n.verse);

describe('B2411 渊海女命总断歌/滚浪桃花 3 判', () => {
  it('辰戌相见+阳刃带伤官', () => expect(verses('庚午,丁卯,甲辰,丙戌')).toEqual(['辰戌相见', '阳刃带伤官']));
  it('满盘印损子', () => expect(verses('戊戌,戊戌,庚戌,戊寅')).toEqual(['满盘印损子']));
  it('阳刃带伤官', () => expect(verses('庚午,辛巳,甲午,丁卯')).toEqual(['阳刃带伤官']));
  it('无戌 不触发辰戌判', () => expect(verses('庚午,丁卯,甲辰,丙寅')).toEqual(['阳刃带伤官']));
  it('引语唯一性 4/4', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['辰戌若相见', '淫乱破家', '损子必须定', '驳杂事多端']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiNvGe');
    expect(t).toContain('B2411');
  });
  it('台账含 B2411 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2411（九百六十六');
  });
});
