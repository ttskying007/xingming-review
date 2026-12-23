/**
 * B2824 — 流年太阴希夷曰补注锁（台账六百八十五）
 * 语证锚（《紫微斗数全书》卷三 L258 希夷先生曰剩句，B2818 组合族未覆盖部分）：
 *   「嫌巨曜以來纏」「怕羊陀以同度」「廉囚相犯，七殺相沖」
 *   「在疾厄遇陀暗為目疾，遇火鈴為災，值貪殺損目」「在父母，如陷地失輝，遇流年白虎太歲，主母有災」。
 * 口径：流年命宫太阴；疾厄=流年命+6；父母=流年命+11（十二宫逆数第五）。
 * 巨缠/廉囚/杀冲/疾厄/父母锚在 12 基础盘未现（安星组合限制）→源码分支真实实装，
 * mock 同构验证（B2789/B2811/B2822/B2823 同模式）。纯注记不改评分（B2626）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaiyinXiyiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

function mockAt(base: ZiweiChart, edits: Record<number, { mainStars?: string[]; auxStars?: string[]; shaStars?: string[] }>): ZiweiChart {
  const palaces = base.palaces.map((p: any, i: number) => edits[i] ? { ...p, ...edits[i] } : { ...p });
  return { ...base, palaces } as unknown as ZiweiChart;
}

describe('B2824 太阴希夷补注族', () => {
  it('锁1：源码锚——触发器+五句语证+宫位口径注释+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTaiyinXiyiTrigger');
    expect(src).toContain('嫌巨曜来缠');
    expect(src).toContain('怕羊陀以同度');
    expect(src).toContain('廉囚相犯');
    expect(src).toContain('七杀相冲');
    expect(src).toContain('遇陀暗，为目疾之象');
    expect(src).toContain('遇火铃为灾');
    expect(src).toContain('值贪杀损目');
    expect(src).toContain('主母有灾');
    expect(src).toContain('keyYearTags.push(...detectLiunianTaiyinXiyiTrigger(zhi, chart)); // B2824');
  });

  it('锁2：羊陀同度真锚——1986 丙寅寅时盘同阴文曲擎羊@午，庚午年羊陀注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTaiyinXiyiTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('怕羊陀以同度'))).toBe(true);
  });

  it('锁3：巨曜来缠 mock——太阴@亥三方会巨门（@卯）', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const mock = mockAt(base, { 11: { mainStars: ['太阴'] }, 3: { mainStars: ['巨门'] } });
    const tags = detectLiunianTaiyinXiyiTrigger('辛亥', mock);
    expect(tags.some((t) => t.includes('嫌巨曜来缠'))).toBe(true);
  });

  it('锁4：廉囚相犯+七杀相冲 mock——太阴@亥三方会廉贞（@卯）+对照七杀（@巳）', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const mock = mockAt(base, { 11: { mainStars: ['太阴'] }, 3: { mainStars: ['廉贞'] }, 5: { mainStars: ['七杀'] } });
    const tags = detectLiunianTaiyinXiyiTrigger('辛亥', mock);
    expect(tags.some((t) => t.includes('廉囚相犯'))).toBe(true);
    expect(tags.some((t) => t.includes('七杀相冲'))).toBe(true);
  });

  it('锁5：疾厄目疾+父母母灾 mock——太阴@未命宫（疾厄@丑太阴陀罗、父母@午太阴陷地白虎）', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    // 命宫=未(idx7)：疾厄=idx1(丑)，父母=idx6(午，希夷陷地 卯辰巳午未)
    const mock = mockAt(base, {
      7: { mainStars: ['太阴'] },
      1: { mainStars: ['太阴'], shaStars: ['陀罗'] },
      6: { mainStars: ['太阴'], shaStars: ['白虎'] },
    });
    const tags = detectLiunianTaiyinXiyiTrigger('丁未', mock);
    expect(tags.some((t) => t.includes('目疾之象'))).toBe(true);
    expect(tags.some((t) => t.includes('主母有灾'))).toBe(true);
  });
});
