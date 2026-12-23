/**
 * B1318 永久测试：星学大成十二宫主用变吟歌登记 + B1317 取用歌双源校勘
 * 语源：docs/gj/txt/xingxue_dacheng.txt @44524 / @43678。
 */
import { describe, it, expect } from 'vitest';
import { XINGXUE_SHIERGONG_BIANYIN, getBianyinByPalace } from '../../src/engine/qizheng/qizheng_shiergong_bianyin_xingxue';
import { MINGHAI_SHIERGONG_QUYONG } from '../../src/engine/qizheng/qizheng_shiergong_quyong_minghai';

const PALACES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

describe('B1318 变吟歌登记与取用歌校勘', () => {
  it('变吟歌十二宫全收：子水土并旺/卯火之垣/申水真金临/亥真木垣', () => {
    expect(XINGXUE_SHIERGONG_BIANYIN).toHaveLength(12);
    expect(XINGXUE_SHIERGONG_BIANYIN.map((e) => e.palace)).toEqual(PALACES);
    expect(getBianyinByPalace('子')?.verse).toContain('水土元来旺到子');
    expect(getBianyinByPalace('卯')?.verse).toContain('卯宫端的火之垣');
    expect(getBianyinByPalace('申')?.verse).toContain('若论临官又是金');
    expect(getBianyinByPalace('亥')?.verse).toContain('亥乃木垣真属木');
  });

  it('变吟歌纯标注：无 check/hit 字段，存疑段注记照录', () => {
    for (const e of XINGXUE_SHIERGONG_BIANYIN) {
      expect('check' in e).toBe(false);
      expect('hit' in e).toBe(false);
    }
    expect(getBianyinByPalace('亥')?.note).toContain('存疑');
  });

  it('B1317 校勘：子丑卯午四宫 corroboration 填写（𤍻=嫌/𦣪=临/卯宫火根源/午混排解开）', () => {
    const cor = new Map(MINGHAI_SHIERGONG_QUYONG.map((e) => [e.palace, e.corroboration]));
    expect(cor.get('子')).toContain('嫌');
    expect(cor.get('丑')).toContain('临');
    expect(cor.get('卯')).toContain('火根源');
    expect(cor.get('午')).toContain('多富足');
    // 其余宫无异文不填
    expect(cor.get('寅')).toBeUndefined();
    expect(cor.get('未')).toBeUndefined();
  });
});
