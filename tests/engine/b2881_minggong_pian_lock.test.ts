/**
 * B2881 — 卷三命宫篇流年注记锁（台账七百四十）
 * 语证锚（《紫微斗数全书》卷三 L631 命宫篇）：
 *   ①「三夹命凶 六夹吉 三夹是劫空火铃羊陀是也 六夹是紫府左右昌曲魁钺科权禄日月是也
 *     若在命则凶多吉少虽吉也凶」（流年命宫两侧邻宫同族对星夹命——流年支=本命命宫地支
 *     时触发，夹的是本命盘结构在流年岁限的应期）；
 *   ③「限逢凶曜柳绿桃红而易谢 命逢凶限庙旺犹发 达限凶星陷必凶」（凶曜坐守+主星亮度
 *     庙旺→犹发减凶/陷→必凶重凶，getStarBrightnessAt B1017 唯一实现）；
 *   ④「命实运生如旱苗而得雨」（命宫平常+三方吉曜≥2）；
 *   ⑤「命衰运弱如嫩草而遭霜」（主星陷+化忌同宫或煞≥2）。
 * ②「命逢吉曜松柏清秀以难凋 太岁大小二限不利末为凶」——**诚实登记未触发**（探测
 *   11914 组合 lnJi>=2 && sfSha>=3 组合 0 命中：吉曜汇聚的宫位三方难聚 3+ 凶曜，
 *   阈值或需放宽至 sfSha>=3 含三方化忌计 1——留待后续考证阈值语义再实装）。
 * 「命无正曜二姓延生」本命层语义（过房继承）流年不适用——登记不实装。
 * 真锚：①1981 h=0 流甲酉（羊陀夹——B2881 探测 ming=9 h=5 原锚变体：h=0 时夹局在酉）
 *   ①④1981 h=0 流甲丑（六夹+旱苗双注）；③庙旺 1981 h=0 流甲寅（太阳居旺犹发）；
 *   ③⑤1981 h=1 流乙辰（太阴陷+嫩草遭霜）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianMinggongPianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender,
  });
}

describe('B2881 卷三命宫篇', () => {
  it('锁1：源码锚——触发器+语证+挂载链+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianMinggongPianTrigger');
    expect(src).toContain('三夹命凶');
    expect(src).toContain('六夹吉');
    expect(src).toContain('命逢凶限庙旺犹发');
    expect(src).toContain('命实运生如旱苗而得雨');
    expect(src).toContain('命衰运弱如嫩草而遭霜');
    expect(src).toContain('keyYearTags.push(...detectLiunianMinggongPianTrigger(zhi, gan, chart)); // B2881');
    expect(src).toContain('松柏清秀以难凋太岁大小二限不利末为凶'); // ②登记注记锚
  });

  it('锁2：三夹命凶——1981 h=0 流甲酉（羊陀夹）真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianMinggongPianTrigger('甲酉', '甲', chart);
    expect(tags.some((t) => t.includes('三夹命凶'))).toBe(true);
  });

  it('锁3：六夹吉+旱苗得雨——1981 h=0 流甲丑 双注真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianMinggongPianTrigger('甲丑', '甲', chart);
    expect(tags.some((t) => t.includes('六夹吉'))).toBe(true);
    expect(tags.some((t) => t.includes('旱苗而得雨'))).toBe(true);
  });

  it('锁4：庙旺犹发+陷必凶/嫩草遭霜——1981 h=0 流甲寅 / h=1 流乙辰 真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const t1 = detectLiunianMinggongPianTrigger('甲寅', '甲', chart);
    expect(t1.some((t) => t.includes('庙旺犹发'))).toBe(true);
    const chart1 = buildChart(1981, 2, 8, 1);
    const t2 = detectLiunianMinggongPianTrigger('乙辰', '乙', chart1);
    expect(t2.some((t) => t.includes('嫩草而遭霜'))).toBe(true);
    expect(t2.some((t) => t.includes('凶星陷必凶'))).toBe(true);
  });
});
