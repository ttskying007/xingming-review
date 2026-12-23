import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianmaLumaTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2668 — 流年天马禄马交驰引动锁（台账 533）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L30-31 天马篇）：
 *   「如大小二限临之，更遇禄存紫府，流昌必利」「如与禄存同宫，谓之禄马交驰」
 * 口径：流年天马按流年支三合局重排（独立不写盘）；与本命禄存/紫微/天府同宫或入本命命宫触发；
 *   流昌宫（流年干起，calcLiuChangQu）叠天马宫→「流昌必利」加强句。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx = 6): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2668 流年天马禄马交驰', () => {
  it('锁1：天马+本命禄存同宫+流昌叠→全条件句（1990-07-14 庚午盘 流年丙寅 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午');
    const tags = detectLiunianTianmaLumaTrigger('寅', '丙', c);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags[0]).toContain('禄存');
    expect(tags[0]).toContain('流昌叠马');
    expect(tags[0]).toContain('更遇禄存紫府，流昌必利');
  });

  it('锁2：天马入本命命宫+流昌→入命+流昌句（1984-11-10 甲子盘 流年甲卯 探针实测）', () => {
    const c = buildChart(1984, 11, 10, '甲', '子');
    const tags = detectLiunianTianmaLumaTrigger('卯', '甲', c);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags[0]).toContain('入本命命宫更遇流昌');
    expect(tags[0]).toContain('文书见喜');
  });

  it('锁3：天马宫无禄存紫府且不入命→零命中（诚实不触发）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午');
    // 扫一非触发流年支/干组合（丑年天马@亥：亥无禄存紫微天府且非命宫@子）
    const tags = detectLiunianTianmaLumaTrigger('亥', '癸', c);
    expect(tags).toHaveLength(0);
  });

  it('锁4：源码锚——双句逐字+流年支重排口径+接线', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2668：流年天马禄马交驰引动注记');
    expect(src).toContain('更遇禄存紫府，流昌必利）');
    expect(src).toContain('禄马交驰动中得利');
    expect(src).toContain('主远行得利文书见喜');
    expect(src).toContain('detectLiunianTianmaLumaTrigger(zhi, gan, chart)'); // analyzeLiunianDetails 接线
    expect(src).toContain('calcLiuChangQu } from "./ziwei_liuchangqu.ts"');
  });
});
