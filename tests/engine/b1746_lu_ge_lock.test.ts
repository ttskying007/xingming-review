/**
 * B1746 禄格系列锁测试（《三命通会》卷三 论十干禄 L502-514）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  SHISHEN_HE_LU,
  GANZHI_HE_LU,
  assessLuGe,
} from '../../src/engine/bazi/bazi_lu_ge.ts';

describe('B1746 禄格系列', () => {
  it('食神合禄八位表完备（甲乙庚辛各 2 位）', () => {
    expect(SHISHEN_HE_LU['甲']).toEqual(['丙寅', '丙申']);
    expect(SHISHEN_HE_LU['乙']).toEqual(['丁卯', '丁未']);
    expect(SHISHEN_HE_LU['庚']).toEqual(['壬子', '壬辰']);
    expect(SHISHEN_HE_LU['辛']).toEqual(['癸丑', '癸巳']);
  });

  it('食神合禄命中：日干甲，柱见丙申', () => {
    const hits = assessLuGe(['甲子', '丙申', '甲午', '庚午']);
    expect(hits.some(h => h.ge === '食神合禄' && h.detail.includes('丙申'))).toBe(true);
  });

  it('干支合禄：甲寅+亥同现 → 主官职崇重（六合在库核验）', () => {
    const hits = assessLuGe(['己亥', '甲寅', '甲午', '庚午']);
    const g = hits.find(h => h.ge === '干支合禄');
    expect(g).toBeDefined();
    expect(g!.detail).toContain('官职崇重');
    expect(g!.detail).toContain('六合在库');
  });

  it('干支合禄负例：甲寅无亥', () => {
    const hits = assessLuGe(['庚子', '甲寅', '甲午', '庚午']);
    expect(hits.some(h => h.ge === '干支合禄')).toBe(false);
  });

  it('互换贵禄原例锚：庚寅+甲申同现', () => {
    const hits = assessLuGe(['庚寅', '甲申', '甲申', '庚午']);
    expect(hits.some(h => h.ge === '互换贵禄')).toBe(true);
  });

  it('朝元禄：年支寅，日柱甲 → 命中；年支非禄支 → 不命中', () => {
    const hits = assessLuGe(['戊寅', '丙子', '甲午', '庚午']);
    expect(hits.some(h => h.ge === '朝元禄')).toBe(true);
    const none = assessLuGe(['庚子', '丙子', '甲午', '庚午']);
    expect(none.some(h => h.ge === '朝元禄')).toBe(false);
  });

  it('朝元夹合原例锚：癸巳见戊辰/戊午 → 主封爵', () => {
    const hits = assessLuGe(['癸巳', '戊辰', '癸亥', '丁巳']);
    const j = hits.find(h => h.ge === '朝元夹合');
    expect(j).toBeDefined();
    expect(j!.detail).toContain('封爵');
  });

  it('诚实登记锁：生成禄/名位禄/真禄/禄头财/禄头鬼/旬中禄/禄入禄堂/建向近合 未实装', () => {
    const mod = readFileSync(
      new URL('../../src/engine/bazi/bazi_lu_ge.ts', import.meta.url),
      'utf-8',
    );
    for (const kw of ['生成禄', '名位禄', '真禄', '禄头财', '禄头鬼', '旬中禄', '禄入禄堂', '建向近合']) {
      expect(mod).toContain(kw);
    }
  });

  it('接线锁：comprehensive_report 注入 B1746 禄格', () => {
    const src = readFileSync(
      new URL('../../src/engine/bazi/bazi_comprehensive_report.ts', import.meta.url),
      'utf-8',
    );
    expect(src).toContain("from './bazi_lu_ge.ts'");
    expect(src).toContain('assessLuGe(');
    expect(src).toContain('B1746');
  });
});
