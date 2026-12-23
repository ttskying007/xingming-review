/**
 * B1424：紫微静态年窗引动域收窄锁（B1422 遗留标定落地）
 *
 * 真值例标定：案例 A（1984-12-10 10:00）真值科甲年 2002（壬）引动星=紫微化权
 * 恰落命宫本宫，而 B1422 三方四正域口径下 9 干命中均在邻宫（11/3）→
 * isStaticYearActivated 收窄为「触发本宫 + 吉化（禄/权/科）」口径，忌不引动吉格应期。
 * 实测：案例 A 紫微 EXAM 引动年 53 → 31，2002 保留。
 * 锁1 收敛量化；锁2 口径源码断言（本宫+无忌）；锁3 独立复核逐干一致。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { isStaticYearActivated } from '../../src/engine/ziwei/ziwei_monthly_event';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { findStarPalaceInNatalChart } from '../../src/engine/ziwei/ziwei_event_rules';
import { getSihuaFromGan } from '../../src/engine/ziwei/ziwei_flying_star';

const SRC = readFileSync('src/engine/ziwei/ziwei_monthly_event.ts', 'utf-8');

describe('B1424 静态年窗引动域收窄（本宫+吉化）', () => {
  it('锁1：案例A 紫微 EXAM 引动年较 B1422（53）进一步收敛且真值年 2002 保留', () => {
    const rep = compileFullReport('1984-12-10 10:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const evs = collectReportEventWindows(rep, 60, { fromYear: 1984, toYear: 2044 })
      .flatMap(e => e.events as any[])
      .filter(e => e.eventType === 'EXAM_CERTIFICATION' && (e.sourceSystems || []).includes('ziwei'));
    const years = [...new Set(evs.map(e => e.year))];
    expect(years.length, '本宫+吉化口径应较三方域口径（53）收敛').toBeLessThanOrEqual(40);
    expect(years.length).toBeGreaterThanOrEqual(1);
    expect(years.includes(2002), '真值科甲年 2002 不得被收窄误杀').toBe(true);
  }, 120_000); // B1450：compileFullReport 重计算在 shard 并发下 48-51s，提阈防误报

  it('锁2：口径源码断言（本宫命中、引动星仅禄权科无忌、域无法定位诚实放行）', () => {
    // 引动星构造必须只取禄/权/科（忌星不引动吉格应期）
    expect(SRC).toContain('const stars = [sh.lu, sh.quan, sh.ke].filter(Boolean)');
    expect(SRC).not.toContain('const stars = [sh.lu, sh.quan, sh.ke, sh.ji].filter(Boolean)');
    // 本宫判定（baseIdx 直接收触发宫，不再扩三方四正）
    expect(SRC).toContain('if (baseIdx.length === 0) return true;');
    expect(SRC).toContain('base.has(findStarPalaceInNatalChart(chart, s))');
    expect(SRC).not.toContain('for (const i of getSanFangSiZheng(idx)) domain.add(i);');
    // B1424 标定注记在源
    expect(SRC).toContain('B1424 收窄');
  });

  it('锁3：独立复核逐干一致（手算盘）+ 壬干本宫正例（报告盘）/忌-only 负例', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 12, lunarDay: 19, hour: 9,
      yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe',
    } as never) as never as { palaces: { name: string; dizhi: string }[] };
    const mingIdx = chart.palaces.findIndex(p => p.name === '命宫');
    const base = new Set([mingIdx]);
    for (const gan of ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']) {
      const sh = getSihuaFromGan(gan);
      const stars = [sh.lu, sh.quan, sh.ke].filter(Boolean) as string[];
      const hit = stars.some(s => base.has(findStarPalaceInNatalChart(chart, s)));
      expect(isStaticYearActivated(chart, gan, ['zw-study-004']), `${gan}干一致`).toBe(hit);
    }
    // 壬干紫微化权落命宫本宫（2002 真值年引动源）——以报告盘为准（手算盘与报告盘排盘差异 B1422 已登记）
    const rep = compileFullReport('1984-12-10 10:00', 114.3, 30.6, { useTrueSolarTime: false }, 'Asia/Shanghai', '男');
    const rc: any = (rep as any).ziwei?.chart ?? (rep as any).ziweiChart;
    const rmIdx = rc.palaces.findIndex((p: any) => p.name === '命宫');
    const shRen = getSihuaFromGan('壬');
    expect(findStarPalaceInNatalChart(rc, shRen.quan)).toBe(rmIdx);
    expect(isStaticYearActivated(rc, '壬', ['zw-study-004'])).toBe(true);
    // 忌-only 干（庚：太阳禄武曲忌，落宫均非本宫）不引动
    expect(isStaticYearActivated(chart, '庚', ['zw-study-004'])).toBe(false);
  });
});
