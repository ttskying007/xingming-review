/** B3134 姊妹批——B3138 论运篇·论财六财句对拍 4 判锁（bazi_lunyun_cai.ts + 接线） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessLunyunCai } from '../../src/engine/bazi/bazi_lunyun_cai.ts';

const R = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3138 lunyun cai lock', () => {
  it('锁1: 四判触发面', () => {
    expect(assessLunyunCai([R('戊', '辰'), R('丙', '寅'), R('庚', '午'), R('壬', '申')]).hits.map((h) => h.rank)).toContain('子母财');
    expect(assessLunyunCai([R('甲', '午'), R('乙', '丑'), R('庚', '辰'), R('丁', '卯')]).hits.map((h) => h.rank)).toContain('类财煞·幽微煞');
    expect(assessLunyunCai([R('甲', '戌'), R('辛', '丑'), R('丙', '寅'), R('庚', '午')]).hits.map((h) => h.rank)).toContain('财会煞');
    expect(assessLunyunCai([R('甲', '子'), R('丙', '寅'), R('甲', '戌'), R('戊', '申')]).hits.map((h) => h.rank)).toContain('长生财');
  });

  it('锁2: 负例+quote 逐字', () => {
    // 年命金非木→子母财不触发
    expect(assessLunyunCai([R('甲', '子'), R('丙', '寅'), R('庚', '午'), R('壬', '申')]).hits.map((h) => h.rank)).not.toContain('子母财');
    // 非三合起位（年支巳=巳酉丑）配乙庚不触发类财煞
    expect(assessLunyunCai([R('乙', '巳'), R('乙', '丑'), R('庚', '辰'), R('丁', '卯')]).hits.map((h) => h.rank)).not.toContain('类财煞·幽微煞');
    const r2 = assessLunyunCai([R('甲', '午'), R('乙', '丑'), R('庚', '辰'), R('丁', '卯')]).hits;
    expect(r2[0].quote).toContain('幽微煞');
    expect(r2[0].quote).not.toContain(' ');
  });

  it('锁3: 源码锚（NAYIN_MAP 单源+接线串）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_lunyun_cai.ts'), 'utf-8');
    expect(src).toContain('NAYIN_MAP');
    expect(src).toContain('一名幽微煞主名利并行');
    expect(src).toContain('登记不装');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessLunyunCai(shidiPillars)');
    expect(rep).toContain('【三命通会·论运篇·');
  });

  it('锁4: 登记锚（生合财字源讹/名位财歧义）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_lunyun_cai.ts'), 'utf-8');
    expect(src).toContain('「巳人」疑「己」讹');
    expect(src).toContain('食神中见库简化歧义');
  });
});
