// B3239 滴天髓地支章机判锁（ditiansui_chanwei_clean.txt @12360-12440）
import { describe, it, expect } from 'vitest';
import { assessDitiansuiDizhi } from '../../src/engine/bazi/bazi_ditiansui_dizhi.ts';

const P = (g: string, z: string) => ({ gan: g, zhi: z });

describe('B3239 滴天髓地支章', () => {
  it('生方逢冲：寅申/巳亥冲判', () => {
    const a = assessDitiansuiDizhi([P('甲', '寅'), P('壬', '申'), P('癸', '巳'), P('癸', '亥')]);
    expect(a.filter(n => n.quote === '生方怕动').length).toBe(2); // 寅申+巳亥 两对
    expect(a.every(n => n.negative)).toBe(true);
    const b = assessDitiansuiDizhi([P('丙', '寅'), P('庚', '申'), P('戊', '子'), P('辛', '酉')]);
    expect(b.some(n => n.verdict.includes('寅申'))).toBe(true);
  });

  it('败地逢冲：子午/卯酉冲判（中性与司令活看）', () => {
    const a = assessDitiansuiDizhi([P('辛', '卯'), P('丁', '酉'), P('戊', '子'), P('戊', '午')]);
    expect(a.filter(n => n.quote === '败地逢冲仔细推').length).toBe(2);
    expect(a.every(n => !n.negative)).toBe(true); // 败地冲非必然凶，活看
  });

  it('库冲不注（互斥照录登记）', () => {
    const a = assessDitiansuiDizhi([P('辛', '未'), P('辛', '丑'), P('戊', '辰'), P('壬', '戌')]);
    expect(a.length).toBe(0); // 丑未冲+辰戌冲均库冲→不注
  });

  it('无冲不注', () => {
    const a = assessDitiansuiDizhi([P('甲', '寅'), P('丙', '卯'), P('戊', '辰'), P('庚', '巳')]);
    expect(a.length).toBe(0); // 无六冲对
  });
});
