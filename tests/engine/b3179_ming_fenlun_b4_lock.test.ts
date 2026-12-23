import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessMingFenlun, MING_TABLE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3179 命宫分论批四锁（贪狼/巨门，177 行）', () => {
  it('锁1 表结构 177 行+源码锚+批四注释', () => {
    expect(MING_TABLE.length).toBeGreaterThanOrEqual(177); // B3180 批五续装后 212（下限口径 B3097 先例）
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3179 批四续（贪狼/巨门）');
  });

  it('锁2 贪狼矩阵（子午丁己福厚/丑未武曲火贵格/巳亥陷廉贞不耐久/女命双面）+实盘触达', () => {
    expect(MING_TABLE.some((r) => r.star === '贪狼' && r.dizhi?.includes('子') && r.needYearGan?.includes('丁') && r.verdict.includes('福厚'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '贪狼' && r.dizhi?.includes('丑') && r.companion === '武曲' && r.needSha === '火星' && r.verdict.includes('贵格'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '贪狼' && r.dizhi?.includes('巳') && r.needXian && r.verdict.includes('不耐久'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '贪狼' && r.needGender === 'female' && r.needXian && r.verdict.includes('娼婢'))).toBe(true);
    let hit = false;
    for (let d = 1; d <= 30 && !hit; d++) for (let h = 0; h < 12 && !hit; h++) {
      const c = calculateZiweiChart({ lunarYear: 1986, lunarMonth: 1, lunarDay: d, hour: h, yearGan: '丙', yearZhi: '寅', gender: 'male' } as never);
      const ming = c.palaces[c.mingGong];
      if (ming.mainStars.includes('贪狼') && ming.dizhi === '巳') {
        const notes = assessMingFenlun(c);
        expect(notes.some((n) => (n.note ?? '').includes('为福不耐久'))).toBe(true);
        hit = true;
      }
    }
    expect(hit).toBe(true);
  });

  it('锁3 巨门矩阵（石中隐玉/子卯合局/卯宫擎羊破局/辰戌主贵丁困/丑未不得地）', () => {
    expect(MING_TABLE.some((r) => r.star === '巨门' && r.dizhi?.includes('子') && r.verdict.includes('石中隐玉格') && r.shaVerdict)).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '巨门' && r.companion === '禄存' && r.dizhi?.includes('卯') && r.verdict.includes('合局'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '巨门' && r.dizhi?.length === 1 && r.dizhi[0] === '卯' && r.companion === '擎羊' && r.verdict.includes('破局'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '巨门' && r.dizhi?.includes('辰') && r.shaVerdict?.includes('丁生人困'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '巨门' && r.dizhi?.includes('丑') && r.needNoMiaoWang && r.verdict.includes('财官格'))).toBe(true);
  });

  it('锁4 亮度矛盾照录负断言（贪狼辰戌/巨门卯酉不挂 needMiao/needXian 硬判）', () => {
    expect(MING_TABLE.some((r) => r.star === '贪狼' && r.dizhi?.includes('辰') && r.needMiao)).toBe(false);
    expect(MING_TABLE.some((r) => r.star === '贪狼' && r.dizhi?.includes('辰') && r.needXian)).toBe(false);
    expect(MING_TABLE.some((r) => r.star === '巨门' && r.dizhi?.includes('卯') && r.companion === '天机' && (r.needMiao || r.needXian))).toBe(false);
  });
});
