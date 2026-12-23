import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianQishaXingjiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2671 — 流年刑忌×七杀临身命引动锁（台账 536）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L5034 七杀篇）：
 *   「七杀临身命，流年刑忌灾伤，逢紫微天相禄存可解」；L5040「七杀流年加刑忌则注意灾伤」。
 * 三锚：①1984-11-10 巳时甲子盘 流年壬（七杀@身+武曲忌入身+紫微天相可解）；
 *   ②1983-02-04 子时癸亥盘 流年丙（七杀@命+廉贞忌入命+紫微可解）；
 *   ③1983-02-04 卯时癸亥盘 流年丙（七杀@命+忌入身+无解凶句）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2671 七杀临身命×流年刑忌', () => {
  it('锁1：七杀@身+流年忌入身+可解句（1984-11-10 巳时盘 流年壬 探针实测）', () => {
    const c = buildChart(1984, 11, 10, '甲', '子', 4);
    expect(c.palaces[c.shenGong].mainStars).toContain('七杀');
    const tags = detectLiunianQishaXingjiTrigger('壬', c);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags[0]).toContain('七杀临身宫');
    expect(tags[0]).toContain('武曲化忌');
    expect(tags[0]).toContain('拱照可解');
  });

  it('锁2：七杀@命+流年忌入命+可解句（1983-02-04 子时癸亥盘 流年丙 探针实测）', () => {
    const c = buildChart(1983, 2, 4, '癸', '亥', 0);
    expect(c.palaces[c.mingGong].mainStars).toContain('七杀');
    const tags = detectLiunianQishaXingjiTrigger('丙', c);
    expect(tags[0]).toContain('七杀临命宫');
    expect(tags[0]).toContain('廉贞化忌');
    expect(tags[0]).toContain('拱照可解');
  });

  it('锁3：无解凶句（1983-02-04 卯时癸亥盘 流年丙 探针实测——忌入身无紫微天相禄存拱照）', () => {
    const c = buildChart(1983, 2, 4, '癸', '亥', 3);
    const tags = detectLiunianQishaXingjiTrigger('丙', c);
    expect(tags[0]).toContain('须防灾伤官非');
    expect(tags[0]).not.toContain('拱照可解');
  });

  it('锁4：反例门控+源码锚', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 6); // 命宫巨门无七杀
    expect(c.palaces[c.mingGong].mainStars).not.toContain('七杀');
    expect(detectLiunianQishaXingjiTrigger('庚', c)).toHaveLength(0);
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2671：流年刑忌×七杀临身命引动注记');
    expect(src).toContain('七杀临身命，流年刑忌灾伤，逢紫微天相禄存可解');
    expect(src).toContain('detectLiunianQishaXingjiTrigger(gan, chart)'); // 接线
  });
});
