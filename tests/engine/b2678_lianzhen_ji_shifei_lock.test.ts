import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianLianzhenJiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2678 — 流年廉贞化忌是非多端锁（台账 543）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L6485 廉贞篇）：
 *   「廉贞忌要明显凶于贪狼忌……所以在大小限流年要特别注意，是非多端」。
 * 双锚（B2678 探针实测）：①1990-06-14 巳时庚午盘 流年亥+丙干（流年命宫坐廉贞）；
 *   ②同盘 廉贞@身宫（宫11）→流年任意支+丙干「本命命身」句。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2678 流年廉贞忌是非多端', () => {
  it('锁1：流年命宫坐廉贞+丙干（庚午盘 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    expect(c.palaces[11].mainStars).toContain('廉贞'); // 亥宫（身宫）坐廉贞
    const tags = detectLiunianLianzhenJiTrigger('亥', '丙', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('流年廉贞化忌');
    expect(tags[0]).toContain('是非多端');
    expect(tags[0]).toContain('廉贞忌大小限流年特别注意是非多端'); // 语证原文
  });

  it('锁2：廉贞临身宫→本命命身句（同盘 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    const tags = detectLiunianLianzhenJiTrigger('子', '丙', c);
    expect(tags[0]).toContain('守本命命身');
  });

  it('锁3：门控——非丙干（忌≠廉贞）→0；非廉贞宫且不临命身→0', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    expect(detectLiunianLianzhenJiTrigger('亥', '戊', c)).toHaveLength(0);
    // 找一张廉贞不临命/身的盘：1984-11-10 亥时 甲子 廉贞@迁移(命=2,身=8) → 流年支非廉贞宫
    const c2 = buildChart(1984, 11, 10, '甲', '子', 9);
    const lianzhenIdx = c2.palaces.findIndex((p) => p.mainStars.includes('廉贞'));
    if (lianzhenIdx !== c2.mingGong && lianzhenIdx !== c2.shenGong) {
      const zhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(lianzhenIdx + 1) % 12];
      expect(detectLiunianLianzhenJiTrigger(zhi, '丙', c2)).toHaveLength(0);
    }
  });

  it('锁4：源码锚+接线', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2678：流年廉贞化忌是非多端注记');
    expect(src).toContain('detectLiunianLianzhenJiTrigger(zhi, gan, chart)'); // 接线
  });
});
