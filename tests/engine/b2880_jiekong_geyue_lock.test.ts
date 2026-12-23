/**
 * B2880 — 卷三劫空格篇流年注记锁（台账七百三十九）
 * 语证锚（《紫微斗数全书》卷三 L620 劫空格篇）：
 *   ①「劫空夹命为败局 假如命安在亥宫 劫在子宫 空在亥宫是也 岁限行到亦凶」——夹局支
 *     **诚实登记不可达**（B2880 探测 4800 盘 0 命中：现行安星表劫顺空逆等速（B225 三源
 *     校正），劫空相对位置差=2h mod 12 恒偶数，「一坐命一邻宫」差 1 结构不存在——
 *     卷三注文例「命亥劫子空亥」在亥上起子顺安劫/逆安空的口径下不可构造）；
 *   ②「夹忌亦凶孤贫刑伤」——依赖①夹局结构，随①登记不出注；
 *   ③「劫空临限楚王丧国绿珠亡」——流年命宫坐劫空+无吉曜（紫府日月辅弼魁钺昌曲禄存=0）
 *     →重凶注（B2858 卷一答曰已覆盖「定主破财二限逢之必凶」总注面，本族补典故凶象+无吉
 *     加重面，互补不重复）；
 *   ④「劫空临财福之乡生来贫贱」——流年命宫=本命财帛（ming+4）/福德（ming+11）宫且坐劫空。
 * 真锚（探测实证）：③1981 h=1 流甲子（劫@子+无吉）；④同盘流甲子（子=ming丑+11 福德位
 *   双注）；③1984 h=0 流甲亥（劫空同宫@亥——h=0 劫空俱在亥，注文原义）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianJiekongGeyueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2880 卷三劫空格篇', () => {
  it('锁1：源码锚——触发器+语证+挂载链+夹局诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianJiekongGeyueTrigger');
    expect(src).toContain('劫空夹命为败局');
    expect(src).toContain('夹忌亦凶孤贫刑伤');
    expect(src).toContain('劫空临限楚王丧国绿珠亡');
    expect(src).toContain('劫空临财福之乡生来贫贱');
    expect(src).toContain('keyYearTags.push(...detectLiunianJiekongGeyueTrigger(zhi, gan, chart)); // B2880');
    // 夹局诚实登记锚（不可达结构不臆造可达性）
    expect(src).toContain('B2880 探测 4800 盘夹局 0 命中');
  });

  it('锁2：楚王丧国+财福双注——1981 h=1 流甲子 真锚（ming丑 劫@子=福德位）', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const tags = detectLiunianJiekongGeyueTrigger('甲子', '甲', chart);
    expect(tags.some((t) => t.includes('楚王丧国绿珠亡'))).toBe(true);
    expect(tags.some((t) => t.includes('生来贫贱'))).toBe(true);
  });

  it('锁3：劫空同宫——1984 h=0 流甲亥 真锚（h=0 劫空俱在亥，注文原义）', () => {
    const chart = buildChart(1984, 2, 8, 0);
    const tags = detectLiunianJiekongGeyueTrigger('甲亥', '甲', chart);
    expect(tags.some((t) => t.includes('劫空二星坐守无吉解救'))).toBe(true);
  });

  it('锁4：夹局/夹忌不出注（结构不可达诚实锁）', () => {
    for (const [y, m, d, h] of [[1981, 2, 8, 1], [1984, 2, 8, 0], [1986, 2, 8, 5], [1990, 2, 8, 3]] as const) {
      const chart = buildChart(y, m, d, h);
      for (const g of '甲乙丙丁戊己庚辛壬癸') {
        for (const z of '子丑寅卯辰巳午未申酉戌亥') {
          const tags = detectLiunianJiekongGeyueTrigger(g + z, g, chart);
          expect(tags.some((t) => t.includes('夹命为败局'))).toBe(false);
          expect(tags.some((t) => t.includes('孤贫刑伤'))).toBe(false);
        }
      }
    }
  });
});
