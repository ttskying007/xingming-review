/**
 * B1745 十干禄逐干变体锁测试（《三命通会》卷三 论十干禄 L492-501）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  LU_BRANCH,
  LU_VARIANTS,
  assessLuVariants,
  REGISTERED_EXCLUSIONS,
} from '../../src/engine/bazi/bazi_lu_variants.ts';

describe('B1745 十干禄变体', () => {
  it('禄支表十干完备且与传统禄位一致（甲禄寅/庚禄申/癸禄子）', () => {
    expect(LU_BRANCH['甲']).toBe('寅');
    expect(LU_BRANCH['庚']).toBe('申');
    expect(LU_BRANCH['癸']).toBe('子');
    expect(Object.keys(LU_BRANCH).length).toBe(10);
  });

  it('变体表十干各 5 条共 50 条', () => {
    for (const gan of Object.keys(LU_VARIANTS)) {
      expect(Object.keys(LU_VARIANTS[gan]).length, `${gan} 应 5 条`).toBe(5);
    }
    expect(Object.keys(LU_VARIANTS).length).toBe(10);
  });

  it('原例锚：甲见庚寅破禄/壬寅截路空亡僧道', () => {
    const hits = assessLuVariants('甲', [
      { gan: '庚', zhi: '寅' }, { gan: '壬', zhi: '寅' },
      { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '子' },
    ]);
    expect(hits.map(h => h.pillar)).toEqual(['庚寅', '壬寅']);
    expect(hits[0].reading).toContain('破禄');
    expect(hits[1].reading).toContain('僧道');
  });

  it('非禄支不命中：甲日无寅支 → 空', () => {
    expect(assessLuVariants('甲', [
      { gan: '庚', zhi: '申' }, { gan: '壬', zhi: '子' },
      { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '辰' },
    ])).toEqual([]);
  });

  it('禄支上干不在变体表 → 不命中（表只收原文明列五干）', () => {
    const hits = assessLuVariants('甲', [{ gan: '乙', zhi: '寅' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }]);
    expect(hits).toEqual([]);
  });

  it('癸禄子原例锚：甲子进神禄主登科', () => {
    const hits = assessLuVariants('癸', [{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }]);
    expect(hits[0].reading).toContain('登科');
  });

  it('敏感句登记锁：丁酉条不含奸淫字样且登记在册', () => {
    expect(LU_VARIANTS['辛']['丁']).toBe('丁酉空亡贵神禄');
    expect(LU_VARIANTS['辛']['丁']).not.toContain('奸淫');
    expect(REGISTERED_EXCLUSIONS.some(e => e.includes('奸淫'))).toBe(true);
  });

  it('接线锁：comprehensive_report 注入 B1745 禄变体', () => {
    const src = readFileSync(
      new URL('../../src/engine/bazi/bazi_comprehensive_report.ts', import.meta.url),
      'utf-8',
    );
    expect(src).toContain("from './bazi_lu_variants.ts'");
    expect(src).toContain('assessLuVariants(');
    expect(src).toContain('B1745');
  });

  it('诚实登记锁：禄格系列/建向近合/破禄冲 未实装', () => {
    const mod = readFileSync(
      new URL('../../src/engine/bazi/bazi_lu_variants.ts', import.meta.url),
      'utf-8',
    );
    for (const kw of ['生成禄', '真禄', '禄头财', '食神合禄', '建向近合', '破禄（禄支犯冲']) {
      expect(mod).toContain(kw);
    }
    // OCR 校正登记在注释
    expect(mod).toContain('OCR 校正');
  });
});
