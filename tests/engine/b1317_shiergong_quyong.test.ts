/**
 * B1317 永久测试：命海卷二十二宫取用歌纯标注登记
 * 语源：docs/gj/txt/minghai_quanbian_juan2.txt @6630（B1297 落盘）。
 */
import { describe, it, expect } from 'vitest';
import {
  MINGHAI_SHIERGONG_QUYONG,
  getQuyongByPalace,
} from '../../src/engine/qizheng/qizheng_shiergong_quyong_minghai';

const PALACES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B1317 十二宫取用歌登记', () => {
  it('十二宫全收且无重复', () => {
    expect(MINGHAI_SHIERGONG_QUYONG).toHaveLength(12);
    expect(new Set(MINGHAI_SHIERGONG_QUYONG.map((e) => e.palace)).size).toBe(12);
    expect(MINGHAI_SHIERGONG_QUYONG.map((e) => e.palace)).toEqual(PALACES);
  });

  it('锚句照录：子宫火为命母/寅临官木水官/未属太阴/戌火之库/亥限促', () => {
    const all = MINGHAI_SHIERGONG_QUYONG.map((e) => e.quote).join('|');
    expect(all).toContain('火爲命母之爲官');
    expect(all).toContain('寅宫真是臨官木');
    expect(all).toContain('未宫端的屬太陰');
    expect(all).toContain('戍宫安命火之庫');
    expect(all).toContain('亥宫設有惡星臨');
  });

  it('明文母/官字段：子火母火官、丑金先定、申金母、酉土计母', () => {
    expect(getQuyongByPalace('子')?.mother).toBe('火');
    expect(getQuyongByPalace('子')?.official).toBe('火');
    expect(getQuyongByPalace('寅')?.official).toBe('水星');
    expect(getQuyongByPalace('申')?.mother).toBe('金');
    expect(getQuyongByPalace('酉')?.mother).toBe('土计');
    // 未宫歌诀未明文母/官 → 诚实留空
    expect(getQuyongByPalace('未')?.mother).toBeNull();
    expect(getQuyongByPalace('未')?.official).toBeNull();
  });

  it('纯标注（红线 3/4）：无 check/hit 字段，卯亥共段互文注记', () => {
    for (const e of MINGHAI_SHIERGONG_QUYONG) {
      expect('check' in e).toBe(false);
      expect('hit' in e).toBe(false);
      expect(e.note.length).toBeGreaterThan(4);
    }
    expect(getQuyongByPalace('卯')?.note).toContain('亥');
    expect(getQuyongByPalace('亥')?.note).toContain('卯');
  });
});
