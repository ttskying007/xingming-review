/**
 * B3266 锁：《五行精纪·连珠粹美格》查表机判（广信集 42 组四元表+异文并列读法）。
 * 语证：wuxing_jingji.txt @13828【连珠粹美格】「以上年月日时，一句唤就者为贵，更有吉杀，定为卿相。（广信集）」
 */
import { describe, it, expect } from 'vitest';
import {
  LIANZHU_CUIMEI_TABLE,
  LIANZHU_CUIMEI_VARIANTS,
  assessLianzhuCuimei,
  type PillarLite,
} from '../../src/engine/bazi/bazi_lianzhu_cuimei.ts';

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi });

describe('B3266 连珠粹美格查表机判', () => {
  it('主表 42 组且无重复、逐组四干', () => {
    expect(LIANZHU_CUIMEI_TABLE.length).toBe(42);
    expect(new Set(LIANZHU_CUIMEI_TABLE).size).toBe(42);
    for (const seq of LIANZHU_CUIMEI_TABLE) {
      expect(seq.length).toBe(4);
      for (const g of seq) {
        expect('甲乙丙丁戊己庚辛壬癸').toContain(g);
      }
    }
  });

  it('语证 verbatim 锚（广信集判语+行界代表组）', () => {
    // 原文首行五组+尾行二组+判语全句（wuxing_jingji.txt @13828-13837）
    expect(LIANZHU_CUIMEI_TABLE[0]).toBe('甲丙辛己');
    expect(LIANZHU_CUIMEI_TABLE[4]).toBe('甲辛癸丙');
    expect(LIANZHU_CUIMEI_TABLE[40]).toBe('癸乙丁己');
    expect(LIANZHU_CUIMEI_TABLE[41]).toBe('癸戊己乙');
    expect(assessLianzhuCuimei([P('甲', '子'), P('丙', '寅'), P('辛', '卯'), P('己', '巳')])!.quote)
      .toBe('以上年月日时，一句唤就者为贵，更有吉杀，定为卿相。（广信集）');
  });

  it('正命中：甲行首组甲丙辛己（年月日时依序）', () => {
    const hit = assessLianzhuCuimei([P('甲', '子'), P('丙', '寅'), P('辛', '未'), P('己', '巳')]);
    expect(hit).not.toBeNull();
    expect(hit!.grid).toBe('连珠粹美格');
    expect(hit!.seq).toBe('甲丙辛己');
    expect(hit!.reading).toBe('主表');
  });

  it('序不依=不命中（同四干乱序）', () => {
    // 甲辛己丙 与主表 甲丙辛己 序不同
    expect(assessLianzhuCuimei([P('甲', '子'), P('辛', '丑'), P('丙', '寅'), P('己', '卯')])).toBeNull();
  });

  it('异文读法命中：<一癸作庚> 乙戊甲庚 / <己作丙> 癸戊丙乙', () => {
    const v1 = assessLianzhuCuimei([P('乙', '丑'), P('戊', '寅'), P('甲', '申'), P('庚', '午')]);
    expect(v1).not.toBeNull();
    expect(v1!.reading).toBe('异文');
    expect(v1!.seq).toBe('乙戊甲庚');
    const v2 = assessLianzhuCuimei([P('癸', '卯'), P('戊', '午'), P('丙', '戌'), P('乙', '亥')]);
    expect(v2).not.toBeNull();
    expect(v2!.reading).toBe('异文');
    expect(v2!.seq).toBe('癸戊丙乙');
    expect(LIANZHU_CUIMEI_VARIANTS.length).toBe(2);
  });

  it('柱数不足/负例不命中', () => {
    expect(assessLianzhuCuimei([P('甲', '子'), P('丙', '寅'), P('辛', '卯')])).toBeNull();
    expect(assessLianzhuCuimei([P('壬', '子'), P('癸', '丑'), P('甲', '寅'), P('乙', '卯')])).toBeNull();
  });

  it('综合报告接线：命中文本含格名+读法+判语锚', async () => {
    // 接线域 bazi_comprehensive_report.ts huaqiNotes（B3266 批内静态语证）
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessLianzhuCuimei(shidiPillars)");
    expect(src).toContain('【五行精纪·连珠粹美格】');
    expect(src).toContain('一句唤就');
  });
});
