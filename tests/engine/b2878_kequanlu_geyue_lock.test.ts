/**
 * B2878 — 卷三科权禄格篇流年注记锁（台账七百三十七）
 * 语证锚（《紫微斗数全书》卷三 L604-618 科权禄格篇）：
 *   ①「科权禄合富贵双全 三方吉多方吉，凶多则不美」（流年三方四正会齐禄权科=三奇嘉会流年层）；
 *   ②「禄权命逢合吉威权压众相王朝」③「权禄重逢财官双美」/「权禄重逢杀凑虚誉之隆」；
 *   ④「科命权朝登庸甲第 或权或禄全更佳」；
 *   ⑤「化禄子午位迁移夫子文章冠世」（流年命宫子/午+化禄@迁移）；
 *   ⑥「科名陷于凶神苗而不秀」⑦「禄主缠于弱地发不主财」（getStarBrightnessAt 陷地）；
 *   ⑧「权禄守财福之位处世荣华」⑨「权禄吉星奴仆位纵然官贵也奔波」（宫位线）。
 * 与 assessSanqiLuquanke（本命层）、B2541（流年化禄入财帛事项注）、B2876（禄存格）互补不重复。
 * 真锚（探测实证，7200 盘扫描）：①④1981 h=0 流甲丑（三奇+科命权朝+奴仆）；②甲酉（禄权
 *   重逢坐命）；⑤1981 h=0 流丙午（化禄照迁移@午）；⑥1981 h=1 流己子（天梁化科陷+凶神）；
 *   ⑦同盘 h=0 流癸子（破军化禄陷）；⑧甲巳（财帛）/甲戌（福德）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKequanluGeyueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2878 卷三科权禄格篇', () => {
  it('锁1：源码锚——触发器+九句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianKequanluGeyueTrigger');
    expect(src).toContain('科权禄合富贵双全');
    expect(src).toContain('权禄重逢财官双美');
    expect(src).toContain('科命权朝登庸甲第');
    expect(src).toContain('化禄子午位迁移夫子文章冠世');
    expect(src).toContain('科名陷于凶神苗而不秀');
    expect(src).toContain('禄主缠于弱地发不主财');
    expect(src).toContain('权禄守财福之位处世荣华');
    expect(src).toContain('权禄吉星奴仆位纵然官贵也奔波');
    expect(src).toContain('keyYearTags.push(...detectLiunianKequanluGeyueTrigger(zhi, gan, chart)); // B2878');
  });

  it('锁2：三奇嘉会+科命权朝——1981 h=0 流甲丑 真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianKequanluGeyueTrigger('甲丑', '甲', chart);
    expect(tags.some((t) => t.includes('三奇嘉会富贵双全'))).toBe(true);
    expect(tags.some((t) => t.includes('登庸甲第'))).toBe(true);
  });

  it('锁3：禄权重逢+子午迁移——1981 h=0 流甲酉/丙午 真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const t1 = detectLiunianKequanluGeyueTrigger('甲酉', '甲', chart);
    expect(t1.some((t) => t.includes('权禄重逢财官双美'))).toBe(true);
    const t2 = detectLiunianKequanluGeyueTrigger('丙午', '丙', chart);
    expect(t2.some((t) => t.includes('文章冠世'))).toBe(true);
  });

  it('锁4：陷地降级双线——1981 h=1 流己子（科陷）/ h=0 流癸子（禄陷）真锚', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const t1 = detectLiunianKequanluGeyueTrigger('己子', '己', chart);
    expect(t1.some((t) => t.includes('苗而不秀') && t.includes('落陷'))).toBe(true);
    const chart0 = buildChart(1981, 2, 8, 0);
    const t2 = detectLiunianKequanluGeyueTrigger('癸子', '癸', chart0);
    expect(t2.some((t) => t.includes('禄主缠于弱地') && t.includes('落陷'))).toBe(true);
  });
});
