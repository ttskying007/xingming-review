/**
 * B1302 永久测试：子平七煞关（命海卷六语证实装·排布层标注）
 *
 * 语源：《新刻星平總會命海全編》卷六「論小兒旺弱」：「偏官爲關，偏才爲殺，
 * 取生時數斷。如關殺屬木，忌三𡻕關，屬金，四九𡻕水，一六火、二七土，
 * 五十𡻕關也。」
 * 锁：①关岁表照录 ②判定矩阵（时干七杀/偏财命中、他十神不中）
 * ③河洛数数组 ④calculateBazi 接线一致性。
 */
import { describe, it, expect } from 'vitest';
import {
  SHA_GUAN_AGE_TABLE,
  SHA_GUAN_CLAUSE,
  resolveShaGuanSui,
} from '../../src/engine/bazi/bazi_sha_guan';
import { calculateBazi, getTenGod } from '../../src/engine/bazi/bazi_engine';

describe('B1302 子平七煞关', () => {
  it('关岁表照录（木三/金四九/水一六/火二七/土五十）', () => {
    expect(SHA_GUAN_AGE_TABLE).toEqual({ 木: [3], 金: [4, 9], 水: [1, 6], 火: [2, 7], 土: [5, 10] });
    expect(SHA_GUAN_CLAUSE).toContain('偏官为关');
    expect(SHA_GUAN_CLAUSE).toContain('五十岁');
  });

  it('时干七杀/偏财命中（甲日庚/戊时）', () => {
    // 甲日庚时=七杀，庚=金 → 四九岁
    const sha = resolveShaGuanSui(getTenGod('甲', '庚'), '庚');
    expect(sha.hit).toBe(true);
    expect(sha.shishen).toBe('七杀');
    expect(sha.element).toBe('金');
    expect(sha.guanSui).toEqual([4, 9]);
    // 甲日戊时=偏财，戊=土 → 五十
    const cai = resolveShaGuanSui(getTenGod('甲', '戊'), '戊');
    expect(cai.hit).toBe(true);
    expect(cai.shishen).toBe('偏财');
    expect(cai.element).toBe('土');
    expect(cai.guanSui).toEqual([5, 10]);
  });

  it('他十神不中（正官/正财/比肩等）', () => {
    expect(resolveShaGuanSui('正官', '辛').hit).toBe(false);
    expect(resolveShaGuanSui('正财', '己').hit).toBe(false);
    expect(resolveShaGuanSui('比肩', '甲').hit).toBe(false);
    expect(resolveShaGuanSui('食神', '丙').hit).toBe(false);
  });

  it('五行全表对拍（乙日辛时七杀=金四九；丙日壬时七杀=水一六；丁日癸时七杀=火？癸水不克丁之丙——用壬=七杀）', () => {
    // 木句照录仅三岁：乙日辛时=七杀（金）不对——木句需时干属木被日干克：甲乙日戊己时=财(土)非木。
    // 木关=关杀属木，即七杀/偏财之五行属木：庚辛日见甲乙时=偏财(庚见甲=偏财)
    const mu = resolveShaGuanSui(getTenGod('庚', '甲'), '甲');
    expect(mu.hit).toBe(true);
    expect(mu.element).toBe('木');
    expect(mu.guanSui).toEqual([3]); // 照录不补八
    // 水关：丙日壬时=七杀（水）
    const shui = resolveShaGuanSui(getTenGod('丙', '壬'), '壬');
    expect(shui.guanSui).toEqual([1, 6]);
    // 火关：壬日丙时=偏财（火）
    const huo = resolveShaGuanSui(getTenGod('壬', '丙'), '丙');
    expect(huo.guanSui).toEqual([2, 7]);
  });

  it('注记含诚实边界（归纳/不补八/不触发事件）', () => {
    const r = resolveShaGuanSui('七杀', '庚');
    expect(r.note).toContain('归纳');
    expect(r.note).toContain('不补八');
    expect(r.note).toContain('不触发事件判级');
  });

  it('calculateBazi 接线：案例 A（1984-12-10 10:00 甲子丙子戊寅丁巳）', () => {
    const bazi = calculateBazi('1984-12-10T10:00:00', 114.3, 30.6, 'Asia/Shanghai', '男', true);
    expect(bazi.shaGuanSui).toBeDefined();
    // 戊日：丁=正印不中
    expect(bazi.shaGuanSui!.hit).toBe(false);
    expect(bazi.shaGuanSui!.shishen).toBe(getTenGod('戊', '丁'));
  });

  it('calculateBazi 接线：时干七杀例（1984-06-15 12:00 庚午月壬子时外推盘自洽）', () => {
    const bazi = calculateBazi('1984-06-15T12:00:00', 114.3, 30.6, 'Asia/Shanghai', '男', true);
    const expectShi = getTenGod(bazi.day.gan, bazi.hour.gan);
    expect(bazi.shaGuanSui!.shishen).toBe(expectShi);
    expect(bazi.shaGuanSui!.hit).toBe(expectShi === '七杀' || expectShi === '偏财');
    if (bazi.shaGuanSui!.hit) {
      expect(bazi.shaGuanSui!.guanSui).toEqual(SHA_GUAN_AGE_TABLE[bazi.shaGuanSui!.element]);
    }
  });
});
