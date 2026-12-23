/** B2405 锁：渊海论子息 3 判（增量于 B2383） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiLunZixi } from '../../src/engine/bazi/bazi_yuanhai_lunzixi.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiLunZixi(mk(s)).map((n) => n.verse);

describe('B2405 渊海论子息 3 判', () => {
  it('阳日阳时男重见+杀临长生', () => {
    expect(verses('庚午,辛巳,甲子,丙午')).toEqual(['阳日阳时', '杀临长生']);
  });
  it('阳日阴时先男后女', () => {
    expect(verses('戊申,丁卯,甲子,丁卯')).toEqual(['阳日阴时']);
  });
  it('阴日阴时女重见+杀临长生', () => {
    expect(verses('庚午,辛巳,乙卯,癸未')).toEqual(['阴日阴时', '杀临长生']);
  });
  it('阴日阳时先女后男+杀临长生', () => {
    expect(verses('庚午,辛巳,乙卯,丙子')).toEqual(['阴日阳时', '杀临长生']);
  });
  it('伤官见官子孙凶顽', () => {
    expect(verses('丁卯,庚午,甲子,丁卯')).toEqual(['阳日阴时', '伤官见官']);
  });
  it('引语唯一性 6/6', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['男重见', '先男后女', '女重见', '先女后男', '子孙凶顽', '强父贵子']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiLunZixi');
    expect(t).toContain('B2405');
  });
  it('台账含 B2405 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2405（九百六十');
  });
});
