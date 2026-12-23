/**
 * B1321 永久测试：陈都宪十二宫安命论登记
 * 语源：docs/gj/txt/xingxue_dacheng.txt @45566（【理精】）。
 */
import { describe, it, expect } from 'vitest';
import { CHENDUXIAN_SHIERGONG_ANMING, getChenLunByPalace } from '../../src/engine/qizheng/qizheng_chenduxian_anming_xingxue';

const PALACES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B1321 陈都宪十二宫安命论登记', () => {
  it('十二宫全收，锚句照录', () => {
    expect(CHENDUXIAN_SHIERGONG_ANMING).toHaveLength(12);
    expect(CHENDUXIAN_SHIERGONG_ANMING.map((e) => e.palace)).toEqual(PALACES);
    expect(getChenLunByPalace('子')?.quote).toContain('帝旺之贵土');
    expect(getChenLunByPalace('卯')?.quote).toContain('入垣入庙');
    expect(getChenLunByPalace('午')?.quote).toContain('端门之贵土');
    expect(getChenLunByPalace('亥')?.quote).toContain('江湖之水不怕土计');
  });

  it('判语体系词贯穿：安身傍母/傍鬼/鬼生煞/煞生印/奴星犯主', () => {
    const all = CHENDUXIAN_SHIERGONG_ANMING.map((e) => e.quote).join('|');
    expect(all).toContain('安身傍母');
    expect(all).toContain('安身傍鬼');
    expect(all).toContain('鬼生煞');
    expect(all).toContain('煞生印');
    expect(all).toContain('奴星犯主');
  });

  it('纯标注（红线 3/4）：无 check/hit 字段，OCR 讹字照录不改', () => {
    for (const e of CHENDUXIAN_SHIERGONG_ANMING) {
      expect('check' in e).toBe(false);
      expect('hit' in e).toBe(false);
      expect(e.quote.length).toBeGreaterThan(80);
    }
    expect(getChenLunByPalace('戌')?.quote).toContain('必死无疑'); // 凶断照录
  });
});
