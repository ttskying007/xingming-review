import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessMingFenlun, MING_TABLE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3178 命宫分论批三锁（廉贞/天府/太阴，149 行）', () => {
  it('锁1 表结构 149 行+源码锚+批三注释', () => {
    expect(MING_TABLE.length).toBeGreaterThanOrEqual(149); // B3179 批四续装后 177（下限口径 B3097 先例）
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3178 批三续（廉贞/天府/太阴，@45600-47400）');
    expect(src).toContain('廉贞戌=利非庙，入庙面互斥照录');
  });

  it('锁2 廉贞矩阵（寅申甲上格/巳亥陷不耐久/天相同宫化恶）+实盘触达', () => {
    expect(MING_TABLE.some((r) => r.star === '廉贞' && r.dizhi?.includes('寅') && r.needYearGan?.includes('甲') && r.verdict.includes('上格'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '廉贞' && r.dizhi?.includes('巳') && r.needXian && r.verdict.includes('弃祖孤单'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '廉贞' && r.companion === '天相' && r.verdict.includes('化其恶'))).toBe(true);
    // 相廉午实盘
    let hit = false;
    for (let d = 1; d <= 30 && !hit; d++) for (let h = 0; h < 12 && !hit; h++) {
      const c = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: d, hour: h, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
      const ming = c.palaces[c.mingGong];
      if (ming.mainStars.includes('廉贞') && ming.mainStars.includes('天相')) {
        const notes = assessMingFenlun(c);
        expect(notes.some((n) => n.quote?.startsWith('子午宫和平与天相同度'))).toBe(true); // 相廉午实盘=丁己甲财官格面触达
        hit = true;
      }
    }
    expect(hit).toBe(true);
  });

  it('锁3 天府矩阵（寅午戌亥卯未己贵格/巳酉丑乙丙戊辛/亥卯未辰酉甲庚不贵/女命紫微命妇）', () => {
    expect(MING_TABLE.some((r) => r.star === '天府' && r.dizhi?.includes('寅') && r.dizhi.includes('未') && r.needYearGan?.includes('己') && r.verdict.includes('贵格'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天府' && r.dizhi?.includes('酉') && r.dizhi.includes('丑') && r.verdict.includes('文武财官格'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天府' && r.dizhi?.includes('辰') && r.needYearGan?.includes('甲') && r.verdict.includes('不贵先大后小'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天府' && r.needGender === 'female' && r.companion === '紫微' && r.verdict.includes('命妇'))).toBe(true);
  });

  it('锁4 太阴矩阵（子丑寅丁戊/卯辰巳陷孤寡/午陷未申利益同干分叉/酉戌亥大贵）+负断言', () => {
    expect(MING_TABLE.some((r) => r.star === '太阴' && r.dizhi?.includes('子') && r.needYearGan?.includes('丁') && r.verdict.includes('财官格'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '太阴' && r.dizhi?.includes('卯') && r.needXian && r.verdict.includes('孤寡不耐久'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '太阴' && r.dizhi?.length === 1 && r.dizhi[0] === '午' && r.needXian)).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '太阴' && r.dizhi?.includes('未') && r.verdict.includes('利益'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '太阴' && r.dizhi?.includes('酉') && r.verdict.includes('大贵'))).toBe(true);
    // 安星律负断言：廉贞天府行不可带 needMiao（戌=利互斥）
    expect(MING_TABLE.some((r) => r.star === '廉贞' && r.companion === '天府' && r.needMiao)).toBe(false);
  });
});
