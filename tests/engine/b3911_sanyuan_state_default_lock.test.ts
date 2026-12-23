/**
 * B3911 — 三元（禄/命/身）：长生状态缺表不许当"中等"，更不许因此判"主胜于本"
 *
 * 旧写法 `STATE_SCORES[state] || 50`：
 * ①三条分析会写成「命元中等，根基一般」—— 一条凭默认值给出的命理判断；
 * ②比较段 `tgScore > dzScore + 10` ⇒ 缺表那元天然 50，只要另一元是"死/绝"(10–30)，
 *   就会输出「**主胜于本，多出资荫**」这种带古籍口吻的裁断。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeSanyuan } from '../../src/engine/bazi/bazi_nayin.ts';
import type { MinimalChart } from '../../src/engine/bazi/bazi_nayin.ts';

const SRC = fs.readFileSync('src/engine/bazi/bazi_nayin.ts', 'utf8');

// 入参契约：各柱用 `ganzhi` 串联（见 analyzeSanyuan 实现），不是 gan/zhi 分开
function chart(dayGanzhi: string): MinimalChart {
  return {
    year: { ganzhi: '甲子' },
    month: { ganzhi: '丙寅' },
    day: { ganzhi: dayGanzhi },
    hour: { ganzhi: '甲子' },
  } as unknown as MinimalChart;
}

describe('B3911 三元缺表不产生结论', () => {
  it('锁1：正常命例三元可解析（resolved=true，分数是数字）', () => {
    const r = analyzeSanyuan(chart('甲子'));
    expect(r.resolved).toBe(true);
    expect(typeof r.overallScore).toBe('number');
    expect(r.comparison).toContain('主'); // 正常文案里会出现"主/本"字样
  });

  it('锁2：缺表分支明确"不做裁断"且 overallScore 为 null（不是 50）', () => {
    // 直接把状态表打空不可行 ⇒ 用源码锁定 + 校验类型契约
    expect(SRC.includes('STATE_SCORES[tgState] || 50')).toBe(false);
    expect(SRC.includes('STATE_SCORES[dzState] || 50')).toBe(false);
    expect(SRC.includes('STATE_SCORES[nyState] || 50')).toBe(false);
    expect(SRC).toContain('不作裁断');
    expect(SRC).toContain('overallScore: null');
  });

  it('锁3：类型里 overallScore 允许 null 且带 resolved 标记（下游不能假装是数字）', () => {
    expect(SRC).toContain('overallScore: number | null;');
    expect(SRC).toContain('resolved: boolean;');
  });
});
