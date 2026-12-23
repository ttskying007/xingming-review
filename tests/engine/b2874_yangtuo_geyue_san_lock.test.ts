/**
 * B2874 — 卷三擎羊陀罗格篇四支流年注记锁（台账七百三十三）
 * 语证锚（《紫微斗数全书》卷三 L538-552 擎羊格篇/陀罗格篇）：
 *   ①「羊火同宫威权压众 辰戍人佳，丑未次之」；
 *   ②「擎羊子午卯酉非夭折而刑伤 午凶卯次之。子酉又次之，马头带剑，吉多勿论」；
 *   ③「擎羊逢力士李广难封 甲生人命卯，丙生人命午，庚生人命酉，壬生人命子。吉多平常，加杀则凶」
 *     （力士=B2866 calcLiuNianBoshi 流年博士安位）；
 *   ④「陀罗巳亥寅申非夭折而刑伤 余试得多离祖出外成家者亦吉，主生人有破相」。
 * 与 B2856（卷一答曰 8 支）、B2670（羊陀迭并）、B2655（白虎刑灾）、B290 马头带剑（本命层）
 * 互补不重复——本族为流年命宫层。
 * 真锚（探测实证）：①1981 2-8 h=8 流甲戌（羊火@戌「辰戌人佳」）；②1984 2-8 h=0 流甲卯
 *   （羊@卯「卯次之」）；③同锚（力士+羊@卯「李广难封」）；④1981 2-8 h=0 流甲申（陀@申）。
 */
import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianYangtuoGeyueSanTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2874 卷三擎羊陀罗格四支', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianYangtuoGeyueSanTrigger');
    expect(src).toContain('羊火同宫威权压众');
    expect(src).toContain('擎羊子午卯酉非夭折而刑伤');
    expect(src).toContain('李广难封');
    expect(src).toContain('陀罗巳亥寅申非夭折而刑伤');
    expect(src).toContain('keyYearTags.push(...detectLiunianYangtuoGeyueSanTrigger(zhi, gan, chart)); // B2874');
  });

  it('锁2：羊火威权 —— 擎羊+火星同宫 ⇒ 威权压众（扫盘重锚 B3996）', () => {
    // B3996：先前判“不可达”是**扫盘时辰粒度不足**（只扫 0/3/6/10）；全 12 时辰实测 720 盘 60 次命中
    // （例：甲子年 h1 擎羊与火星同落卯宫）。这里恢复为正向能力断言。
    const a = findAnchorCase(detectLiunianYangtuoGeyueSanTrigger as never, (t) => t.some((x) => x.includes('威权压众')));
    expect(a, '扫盘未找到「羊火同宫威权压众」句').not.toBeNull();
    expect(a!.tags.join(' ')).toContain('威权压众');
  });

  it('锁3：四正刑伤+李广难封——1984 h=0 流甲卯 双注真锚', () => {
    const chart = buildChart(1984, 2, 8, 0);
    const tags = detectLiunianYangtuoGeyueSanTrigger('甲卯', '甲', chart);
    expect(tags.some((t) => t.includes('马头带剑') && t.includes('卯次之'))).toBe(true);
    expect(tags.some((t) => t.includes('李广难封') && t.includes('力士'))).toBe(true);
  });

  it('锁4：陀罗四马——1981 h=0 流甲申 双面注真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianYangtuoGeyueSanTrigger('甲申', '甲', chart);
    expect(tags.some((t) => t.includes('陀罗') && t.includes('四马') && t.includes('离祖出外成家'))).toBe(true);
  });
});
