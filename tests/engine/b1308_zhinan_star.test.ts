/**
 * B1308 永久测试：直难星登记（七政域，纯标注不评分）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan1_xiaoer_guansha_yuanwen.txt
 * 「直難星：正二太陽，三四陰。五六火羅君休説，七八水孛更爲殃，九十木无爲難絶。」
 * 锁：①月序→忌星曜表照录 ②十一/十二月缺载不补 ③无命中率判定（红线 3/4 诚实登记）。
 */
import { describe, it, expect } from 'vitest';
import {
  ZHINAN_STAR_TABLE,
  ZHINAN_STAR_CLAUSE,
  getZhinanStar,
} from '../../src/engine/qizheng/qizheng_children_guan';

describe('B1308 直难星登记', () => {
  it('月序→忌星曜表照录锁（正二日/三四月/五六火罗/七八水孛/九十木炁）', () => {
    expect(ZHINAN_STAR_TABLE[1]).toEqual(['日']);
    expect(ZHINAN_STAR_TABLE[2]).toEqual(['日']);
    expect(ZHINAN_STAR_TABLE[3]).toEqual(['月']);
    expect(ZHINAN_STAR_TABLE[4]).toEqual(['月']);
    expect(ZHINAN_STAR_TABLE[5]).toEqual(['火', '罗']);
    expect(ZHINAN_STAR_TABLE[6]).toEqual(['火', '罗']);
    expect(ZHINAN_STAR_TABLE[7]).toEqual(['水', '孛']);
    expect(ZHINAN_STAR_TABLE[8]).toEqual(['水', '孛']);
    expect(ZHINAN_STAR_TABLE[9]).toEqual(['木', '炁']);
    expect(ZHINAN_STAR_TABLE[10]).toEqual(['木', '炁']);
    // 十一、十二月缺载不补
    expect(ZHINAN_STAR_TABLE[11]).toBeUndefined();
    expect(ZHINAN_STAR_TABLE[12]).toBeUndefined();
    expect(Object.keys(ZHINAN_STAR_TABLE)).toHaveLength(10);
  });

  it('月支序映射（寅=1..丑=12，节气月）', () => {
    expect(getZhinanStar('寅').monthIndex).toBe(1);
    expect(getZhinanStar('卯').monthIndex).toBe(2);
    expect(getZhinanStar('午').monthIndex).toBe(5);
    expect(getZhinanStar('亥').monthIndex).toBe(10);
    expect(getZhinanStar('丑').monthIndex).toBe(12);
  });

  it('诚实登记：缺载月标记 missing + 无命中率判定注记（红线 3/4）', () => {
    const r = getZhinanStar('子'); // 十一月
    expect(r.stars).toEqual([]);
    expect(r.missing).toBe(true);
    const hit = getZhinanStar('寅');
    expect(hit.missing).toBe(false);
    expect(hit.stars).toEqual(['日']);
    expect(hit.note).toContain('判定面');
    expect(hit.note).toContain('红线 3/4');
    expect(ZHINAN_STAR_CLAUSE).toContain('正二太阳');
    // 纯标注：结果不含 hit/命中字段（结构性锁）
    expect('hit' in hit).toBe(false);
  });
});
