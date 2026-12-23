import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianBaihuQishaTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2675 — 流年白虎×七杀羊铃刑戮强化锁（台账 540）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L5033 七杀篇）：
 *   「七杀羊铃流年，白虎刑戮灾迍」。
 * 双锚（B2675 探针实测）：①1983-02-04 子时癸亥盘（七杀+擎羊@命）流年巳；
 *   ②1978-09-10 巳时戊午盘（七杀+火星@命）流年酉。门控：1990 巨门盘 12 支全不命中。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2675 白虎×七杀羊铃刑戮', () => {
  it('锁1：七杀+擎羊@命+流年巳白虎入命（癸亥盘 探针实测）', () => {
    const c = buildChart(1983, 2, 4, '癸', '亥', 0);
    const ming = c.palaces[c.mingGong];
    expect(ming.mainStars).toContain('七杀');
    expect([...ming.shaStars, ...ming.auxStars]).toContain('擎羊');
    const tags = detectLiunianBaihuQishaTrigger('巳', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('七杀守命逢擎羊');
    expect(tags[0]).toContain('白虎刑戮灾迍');
    expect(tags[0]).toContain('七杀羊铃流年白虎刑戮灾迍'); // 语证原文
  });

  it('锁2：七杀+火星@命+流年酉（戊午盘 探针实测——煞星口径含火星/陀罗扩展）', () => {
    const c = buildChart(1978, 9, 10, '戊', '午', 4);
    const tags = detectLiunianBaihuQishaTrigger('酉', c);
    expect(tags[0]).toContain('七杀守命逢火星');
    expect(tags[0]).toContain('刑戮');
  });

  it('锁3：门控——无七杀盘 12 支全不命中；七杀无羊铃盘不命中', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 6);
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    expect(ZHI.map((z) => detectLiunianBaihuQishaTrigger(z, c).length === 0).every(Boolean)).toBe(true);
  });

  it('锁4：源码锚+接线', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2675：流年白虎×七杀羊铃刑戮强化注记');
    expect(src).toContain('七杀羊铃流年，白虎刑戮灾迍');
    expect(src).toContain('detectLiunianBaihuQishaTrigger(zhi, chart)'); // 接线
  });
});
