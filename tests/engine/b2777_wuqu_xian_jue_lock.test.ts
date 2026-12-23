import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWuquXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2777 — 流年武曲入限吉凶诀锁（台账 六百三十八）
 * 语证锚（docs/gj/txt/ziwei_quanshu_wikisource.txt L1171-1177 武曲入限吉凶诀）：
 *   ①「大小二限逢武曲，若还入庙主财兴，更加文昌临左右，福禄双全得称心」；
 *   ②「武曲临限化权星，最利求谋事有成，更遇吉星同会合，文人名显庶人兴」；
 *   ③「武曲之星主官非，公吏逢之刑杖来，常庶遇之还负债，官员值此有惊怀」。
 * 黄金锚（探针实测）：
 *   庙+文昌 = 2000-01-15 丑时己辰盘 武曲@丑(庙) 甲干；
 *   化禄会吉 = 1986-03-21 寅时丙寅盘 武曲@酉(利) 己干（己干武曲化禄）；
 *   会煞官非 = 1990-06-14 巳时庚午盘 武曲@卯(利) 甲干。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2777 流年武曲入限吉凶诀', () => {
  it('锁1：入庙+文昌加强句（己辰盘 武曲@丑）', () => {
    const c = buildChart(2000, 1, 15, '己', '辰', 1);
    expect(c.palaces[1].mainStars).toContain('武曲');
    const tags = detectLiunianWuquXianTrigger('丑', '甲', c);
    const boost = tags.find((t) => t.includes('福禄双全得称心'));
    expect(boost).toBeTruthy();
    expect(boost).toContain('更加文昌临左右');
    expect(boost).toContain('若还入庙主财兴');
  });

  it('锁2：入庙基吉句（甲子盘 武曲@子旺 无文昌加强）', () => {
    const c = buildChart(1984, 11, 10, '甲', '子', 9);
    const tags = detectLiunianWuquXianTrigger('子', '甲', c);
    const base = tags.find((t) => t.includes('入庙主财兴'));
    expect(base).toBeTruthy();
    expect(base).not.toContain('福禄双全');
  });

  it('锁3：己干化禄临限+吉星会合（丙寅盘 武曲@酉）', () => {
    const c = buildChart(1986, 3, 21, '丙', '寅', 3);
    const tags = detectLiunianWuquXianTrigger('酉', '己', c);
    const qm = tags.find((t) => t.includes('最利求谋事有成'));
    expect(qm).toBeTruthy();
    expect(qm).toContain('武曲化禄'); // 己干禄=武曲
    expect(qm).toContain('文人名显庶人兴');
  });

  it('锁4：非庙旺会煞官非句（庚午盘 武曲@卯利）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    const tags = detectLiunianWuquXianTrigger('卯', '甲', c);
    const guanfei = tags.find((t) => t.includes('武曲之星主官非'));
    expect(guanfei).toBeTruthy();
    expect(guanfei).toContain('常庶遇之还负债');
    expect(guanfei).toContain('须防因财涉讼');
  });

  it('锁5：门控——庚干化权也触发求谋句；源码锚+接线', () => {
    const c = buildChart(1984, 11, 10, '甲', '子', 9);
    const tags = detectLiunianWuquXianTrigger('子', '庚', c); // 庚干权=武曲
    expect(tags.some((t) => t.includes('最利求谋事有成'))).toBe(true);
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2777：流年武曲入限吉凶诀注记');
    expect(src).toContain('detectLiunianWuquXianTrigger(zhi, gan, chart)'); // 接线
  });
});
