/**
 * B441 五虎遁/五鼠遁基础锚守门
 *
 * 五虎遁诀（通行）：甲己之年丙作首、乙庚之岁戊为头、丙辛必定寻庚起、
 * 丁壬壬位顺行流、戊癸甲寅正月求——年干→寅月天干。
 * 引擎：WUHU_DUN_START（ziwei_palace_config.ts，紫微命宫干用）。
 * 五鼠遁：甲己还加甲、乙庚丙作初、丙辛从戊起、丁壬庚子居、戊癸何方发壬子是真途
 * ——日干→子时干。引擎：bazi_engine.ts startHourStemIdx=(2*dayGanIdx)%10。
 */
import { describe, it, expect } from 'vitest';
import { WUHU_DUN_START } from '../../src/engine/ziwei/ziwei_palace_config';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const TIANGAN = GANS.split('');

describe('B441 遁干双锚守门', () => {
  it('五虎遁表 10 干：甲己→丙寅、乙庚→戊寅、丙辛→庚寅、丁壬→壬寅、戊癸→甲寅', () => {
    const expectYinStem: Record<string, string> = {
      甲: '丙', 己: '丙', 乙: '戊', 庚: '戊', 丙: '庚',
      辛: '庚', 丁: '壬', 壬: '壬', 戊: '甲', 癸: '甲',
    };
    for (const g of TIANGAN) {
      // WUHU_DUN_START 值为寅宫宫索引（寅=2），正月干 = TIANGAN[值 - 2]? 值即该干索引
      expect(TIANGAN[WUHU_DUN_START[g]], `五虎遁 ${g}年正月`).toBe(expectYinStem[g]);
      // 值本身应等于该干的 TIANGAN 索引（甲=0 戊=4 丙=2…）
    }
    expect(WUHU_DUN_START['甲']).toBe(2);   // 丙
    expect(WUHU_DUN_START['戊']).toBe(0);   // 甲
    expect(WUHU_DUN_START['壬']).toBe(8);   // 壬
  });

  it('端到端五虎遁：1990 庚午年正月（寅月）月柱应为 戊寅', () => {
    // 1990-02-05 立春后（1990-02-06 农历正月十一）庚午年
    const chart = calculateBazi('1990-03-01 12:00:00', 114.3, 30.6, 'Asia/Shanghai', '男');
    expect(chart.year.ganZhi ?? chart.year.gan + chart.year.zhi).toBe('庚午');
    expect(chart.month.gan + chart.month.zhi).toBe('戊寅');
  });

  it('端到端五鼠遁：甲日/己日子时=甲子、庚日子时=丙子（锚盘抽查）', () => {
    // 扫描几个日期找日干为甲/己/庚的盘，断时柱公式
    let foundJia = 0, foundJi = 0, foundGeng = 0;
    for (let d = 1; d <= 28 && (foundJia < 1 || foundJi < 1 || foundGeng < 1); d++) {
      for (const hm of ['06:30:00']) { // 卯时（真太阳时≈06:03，远离时辰边界；引擎用真太阳时）
        const iso = `1991-01-${String(d).padStart(2, '0')} ${hm}`;
        const chart = calculateBazi(iso, 114.3, 30.6, 'Asia/Shanghai', '男');
        const dg = chart.day.gan;
        if (dg === '甲' && foundJia < 1) {
          foundJia++;
          expect(chart.hour.zhi).toBe('卯');
          expect(chart.hour.gan).toBe('丁'); // 甲己日：子甲丑乙寅丙卯丁
        }
        if (dg === '己' && foundJi < 1) {
          foundJi++;
          expect(chart.hour.gan).toBe('丁'); // 甲己同
        }
        if (dg === '庚' && foundGeng < 1) {
          foundGeng++;
          // 乙庚日：子丙丑丁寅戊卯己
          expect(chart.hour.gan).toBe('己');
        }
      }
    }
    expect(foundJia + foundJi + foundGeng).toBeGreaterThanOrEqual(2);
  });
});
