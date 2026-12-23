// B3243 滴天髓寒暖燥湿章机判锁（ditiansui_chanwei_clean.txt 卷二十九/三十）
import { describe, it, expect } from 'vitest';
import { assessDitiansuiHannuan } from '../../src/engine/bazi/bazi_ditiansui_hannuan.ts';

describe('B3244 众寡+震兑追加判', () => {
  it('强众敌寡（语例 戊辰乙丑戊戌辛酉——土党众官星孤）', () => {
    const a = assessDitiansuiHannuan([P('戊', '辰'), P('乙', '丑'), P('戊', '戌'), P('辛', '酉')]);
    const h = a.find(n => n.key === '强众敌寡');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('强寡敌众（语例 癸丑壬戌丙午庚寅——丙孤水众）', () => {
    const a = assessDitiansuiHannuan([P('癸', '丑'), P('壬', '戌'), P('丙', '午'), P('庚', '寅')]);
    const h = a.find(n => n.key === '强寡敌众');
    expect(h).toBeTruthy();
  });

  it('震兑五理·春木用火攻（语例 丙寅庚寅甲申乙丑）', () => {
    const a = assessDitiansuiHannuan([P('丙', '寅'), P('庚', '寅'), P('甲', '申'), P('乙', '丑')]);
    const h = a.find(n => n.key === '震兑五理');
    expect(h).toBeTruthy();
    expect(h!.verdict).toContain('火以攻之');
  });

  it('震兑五理·夏木用水润', () => {
    const a = assessDitiansuiHannuan([P('庚', '午'), P('壬', '午'), P('甲', '申'), P('庚', '午')]);
    const h = a.find(n => n.key === '震兑五理');
    expect(h).toBeTruthy();
    expect(h!.verdict).toContain('水以润之');
  });

  it('无对峙不注震兑', () => {
    const a = assessDitiansuiHannuan([P('甲', '子'), P('丁', '卯'), P('戊', '午'), P('庚', '午')]);
    expect(a.find(n => n.key === '震兑五理')).toBeUndefined();
  });
});

const P = (g: string, z: string) => ({ gan: g, zhi: z });

describe('B3243 滴天髓寒暖燥湿章', () => {
  it('寒甚暖有气（语例 甲申丙子庚辰戊寅——寅中火根）', () => {
    const a = assessDitiansuiHannuan([P('甲', '申'), P('丙', '子'), P('庚', '辰'), P('戊', '寅')]);
    const h = a.find(n => n.key === '寒甚暖有气');
    expect(h).toBeTruthy();
    expect(h!.negative).toBeUndefined();
  });

  it('寒甚暖无气 → 负注（语例 己酉丙子庚辰甲申——丙无根）', () => {
    const a = assessDitiansuiHannuan([P('己', '酉'), P('丙', '子'), P('庚', '辰'), P('甲', '申')]);
    const h = a.find(n => n.key === '寒甚暖无气');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('暖至寒有根（语例 丁丑丙午丙午壬辰——丑辰湿土）', () => {
    const a = assessDitiansuiHannuan([P('丁', '丑'), P('丙', '午'), P('丙', '午'), P('壬', '辰')]);
    const h = a.find(n => n.key === '暖至寒有根');
    expect(h).toBeTruthy();
    expect(h!.negative).toBeUndefined();
  });

  it('暖至寒无根 → 负注（语例 癸未丁巳丙午癸巳——癸无根）', () => {
    const a = assessDitiansuiHannuan([P('癸', '未'), P('丁', '巳'), P('丙', '午'), P('癸', '巳')]);
    const h = a.find(n => n.key === '暖至寒无根');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('木火伤官要湿（通则合成例：甲日火二+辰）', () => {
    const a = assessDitiansuiHannuan([P('甲', '午'), P('丙', '寅'), P('甲', '辰'), P('丙', '子')]);
    const h = a.find(n => n.key === '木火伤官要湿');
    expect(h).toBeTruthy();
  });

  it('木火伤官遇燥 → 负注（通则合成例：甲日火二+未戌）', () => {
    const a = assessDitiansuiHannuan([P('甲', '午'), P('丙', '寅'), P('甲', '戌'), P('丙', '寅')]);
    const h = a.find(n => n.key === '木火伤官遇燥');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('金水伤官要燥（通则合成例：庚日水二+戌）', () => {
    const a = assessDitiansuiHannuan([P('庚', '子'), P('丁', '亥'), P('庚', '戌'), P('丁', '丑')]);
    const h = a.find(n => n.key === '金水伤官要燥');
    expect(h).toBeTruthy();
  });

  it('金水伤官遇湿 → 负注（语例 丙辰辛丑庚辰丙子）', () => {
    const a = assessDitiansuiHannuan([P('丙', '辰'), P('辛', '丑'), P('庚', '辰'), P('丙', '子')]);
    const h = a.find(n => n.key === '金水伤官遇湿');
    expect(h).toBeTruthy();
    expect(h!.negative).toBe(true);
  });

  it('非寒暖极结构不注（水党=2 金党不计）', () => {
    const a = assessDitiansuiHannuan([P('甲', '子'), P('丁', '卯'), P('戊', '午'), P('庚', '午')]);
    expect(a.length).toBe(0);
  });
});
