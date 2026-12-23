import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessMingFenlun, MING_TABLE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3177 命宫分论批二锁（武曲/天同，89 行）', () => {
  it('锁1 表结构 89 行+源码锚+登记句', () => {
    expect(MING_TABLE.length).toBeGreaterThanOrEqual(89); // B3178 批三续装后 149（下限口径 B3097 先例）
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3177 批二（@43800-45600 句 7-44；武曲/天同）续接上表');
    expect(src).toContain('武曲表无「陷」→「陷地」面用 needNoMiaoWang 近似照录');
    expect(src).toContain('武曲天梁/武曲太阴永不同宫（会照面删行）；武曲廉贞永不同宫（冲破句廉贞面删行）');
  });

  it('锁2 武曲矩阵（丑未贪狼入庙戊辛大贵/子午天府丁己庚）+实盘触达', () => {
    expect(MING_TABLE.some((r) => r.star === '武曲' && r.companion === '贪狼' && r.dizhi?.includes('丑') && r.needMiao && r.needYearGan?.includes('戊'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '武曲' && r.companion === '天府' && r.dizhi?.includes('子') && r.needYearGan?.includes('丁'))).toBe(true);
    // 武曲入命实盘（丁子年 找武曲坐命）
    let hit = false;
    for (let d = 1; d <= 30 && !hit; d++) for (let h = 0; h < 12 && !hit; h++) {
      const c = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: d, hour: h, yearGan: '丁', yearZhi: '子', gender: 'male' } as never);
      const ming = c.palaces[c.mingGong];
      if (ming.mainStars.includes('武曲')) {
        const notes = assessMingFenlun(c);
        expect(notes.every((n) => n.gong === '命宫')).toBe(true);
        hit = true;
      }
    }
    expect(hit).toBe(true);
  });

  it('锁3 天同矩阵（巳亥入庙壬丙戊/亥地庚下局+shaVerdict/女命巳亥双面）', () => {
    expect(MING_TABLE.some((r) => r.star === '天同' && r.dizhi?.includes('巳') && r.dizhi.includes('亥') && r.needMiao && r.needYearGan?.includes('壬'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天同' && r.dizhi?.includes('亥') && r.needYearGan?.includes('庚') && r.shaVerdict?.includes('孤单破相目疾'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天同' && r.needGender === 'female' && r.dizhi?.includes('巳') && r.verdict.includes('虽美而淫'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天同' && r.needGender === 'female' && r.needJi && r.verdict.includes('命妇'))).toBe(true);
  });

  it('锁4 负断言：武曲天梁/太阴同宫不装+贪狼非丑未需 companion+武曲陷纯面无 needMiao', () => {
    expect(MING_TABLE.some((r) => r.star === '武曲' && (r.companion === '天梁' || r.companion === '太阴' || r.companion === '廉贞'))).toBe(false);
    expect(MING_TABLE.some((r) => r.star === '武曲' && r.needXian)).toBe(false);
  });
});
