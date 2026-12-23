/**
 * B2946 卷三财帛/财宅格篇锁测试
 * 语证：《紫微斗数全书》卷三财帛宫段（L2370-2376）+ 田宅段（L2372-2376）
 *   L2370 日月夹财加吉曜不贵则富（注文例：财帛@未天府守，日@午月@申）
 *   L2371 左右财官兼夹拱衣禄丰隆（注文：左右同财帛/财官在丑日在子月在寅）
 *   L2373 紫微辅弼多为财赋之官
 *   L2374 武曲太阴多居财赋之任（注文：取财帛宫遇武曲或太阴，非同度）
 *   L2375 紫府武曲居财帛更兼权禄富奢翁
 *   L2376 武曲贪狼财宅横发资财 忌空亡
 * 与既往批互补：L2377 禄存堆金（B2876）/ L2379 权禄守财福（B2878⑦）
 * 纯注记不改评分（B2626 政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianCaizhaiGeyueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: '子', gender: 'male',
  });
}

describe('B2946 卷三财帛/财宅格篇', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链+互补声明', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianCaizhaiGeyueTrigger');
    expect(src).toContain('日月夹财加吉曜不贵则富');
    expect(src).toContain('左右财官兼夹拱衣禄丰隆');
    expect(src).toContain('紫微辅弼多为财赋之官');
    expect(src).toContain('武曲太阴多居财赋之任');
    expect(src).toContain('紫府武曲居财帛更兼权禄富奢翁');
    expect(src).toContain('武曲贪狼财宅横发资财');
    expect(src).toContain('keyYearTags.push(...detectLiunianCaizhaiGeyueTrigger(zhi, gan, chart)); // B2946');
    // 与既往批互补声明（防止重复实装）
    expect(src).toContain('与 B2876（禄存守财宅积玉堆金）、B2878⑦（权禄守财福）');
  });

  it('锁2：①日月夹财——1986-6-3 h=2 流辛卯（原书注文例逐字复现：财未天府+日午月申+吉曜）', () => {
    const chart = buildChart(1986, 6, 3, 2);
    const tags = detectLiunianCaizhaiGeyueTrigger('辛卯', '辛', chart);
    expect(tags.some((t) => t.includes('日月夹财加吉曜不贵则富'))).toBe(true);
  });

  it('锁3：②左右同坐/夹拱——1986 h=2 左右同财 + 1981-6-6 h=3 两邻夹拱', () => {
    const c1 = buildChart(1986, 6, 3, 2);
    expect(detectLiunianCaizhaiGeyueTrigger('辛卯', '辛', c1).some((t) => t.includes('左辅右弼同坐'))).toBe(true);
    const c2 = buildChart(1981, 6, 6, 3);
    expect(detectLiunianCaizhaiGeyueTrigger('辛卯', '辛', c2).some((t) => t.includes('左辅右弼两邻夹拱'))).toBe(true);
  });

  it('锁4：③紫微辅弼财赋之官——1984-1-15 h=9 流壬辰（紫微@财帛）', () => {
    const chart = buildChart(1984, 1, 15, 9);
    const tags = detectLiunianCaizhaiGeyueTrigger('壬辰', '壬', chart);
    expect(tags.some((t) => t.includes('紫微辅弼多为财赋之官'))).toBe(true);
  });

  it('锁5：④武曲/太阴居财帛——1981-6-25 h=1 流乙巳（武曲@酉财）', () => {
    const chart = buildChart(1981, 6, 25, 1);
    expect(detectLiunianCaizhaiGeyueTrigger('乙巳', '乙', chart).some((t) => t.includes('武曲太阴多居财赋之任'))).toBe(true);
  });

  it('锁6：⑤紫府武曲居财帛更兼权禄——1984-1-15 h=9 流壬辰（化权）/流庚辰（禄存）双锚', () => {
    const chart = buildChart(1984, 1, 15, 9);
    expect(detectLiunianCaizhaiGeyueTrigger('壬辰', '壬', chart).some((t) => t.includes('更兼化权') && t.includes('富奢翁'))).toBe(true);
    expect(detectLiunianCaizhaiGeyueTrigger('庚辰', '庚', chart).some((t) => t.includes('化权禄存') && t.includes('富奢翁'))).toBe(true);
  });

  it('锁7：⑥武贪横发+双 caveat——1987-7-25 h=4 流辛卯（地空同宫+旬空含未）', () => {
    const chart = buildChart(1987, 7, 25, 4);
    const tags = detectLiunianCaizhaiGeyueTrigger('辛卯', '辛', chart);
    expect(tags.some((t) => t.includes('武曲贪狼财宅横发资财'))).toBe(true);
    expect(tags.find((t) => t.includes('武曲贪狼'))!.includes('忌空亡')).toBe(true);
  });

  it('锁8：⑥无空劫纯注锚——1981-6-25 h=5 流乙酉（武贪@财帛、无空劫无旬空）', () => {
    const chart = buildChart(1981, 6, 25, 5);
    const tags = detectLiunianCaizhaiGeyueTrigger('乙酉', '乙', chart);
    const wt = tags.find((t) => t.includes('武曲贪狼财宅横发资财'));
    expect(wt).toBeDefined();
    expect(wt!.includes('忌空亡')).toBe(false);
  });

  it('锁9：纯注记政策——标签不含评分/吉凶分数字段', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    const fnStart = src.indexOf('export function detectLiunianCaizhaiGeyueTrigger');
    const fnBody = src.slice(fnStart, src.indexOf('return tags;', fnStart));
    expect(fnBody).not.toMatch(/score|分数|加权|weight/i);
  });
});
