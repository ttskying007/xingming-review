import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangLukeTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2676 — 流年贪狼化禄化科齐聚锁（台账 541）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L6175 贪狼篇）：
 *   「流年命坐某宫化禄化科齐聚，定然会闻名遐迩，官运亨通」。
 * 双锚（B2676 探针实测）：①1990-06-14 亥时庚午盘 流年午+戊干（贪狼化禄+右弼化科齐聚）；
 *   ②1983-02-04 午时癸亥盘 流年亥+戊干。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2676 流年贪狼禄科齐聚', () => {
  it('锁1：流年午贪狼+戊干禄科齐聚（庚午盘 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 9);
    expect(c.palaces[6].mainStars).toContain('贪狼'); // 流年午宫
    const tags = detectLiunianTanlangLukeTrigger('午', '戊', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('贪狼化禄');
    expect(tags[0]).toContain('右弼化科');
    expect(tags[0]).toContain('闻名遐迩，官运亨通');
    expect(tags[0]).toContain('化禄化科齐聚闻名遐迩官运亨通'); // 语证原文
  });

  it('锁2：流年亥贪狼+戊干（癸亥盘 探针实测）', () => {
    const c = buildChart(1983, 2, 4, '癸', '亥', 6);
    const tags = detectLiunianTanlangLukeTrigger('亥', '戊', c);
    expect(tags[0]).toContain('闻名遐迩');
  });

  it('锁3：门控——贪狼坐流年命但禄/科不齐→不命中', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 9);
    // 同盘贪狼@午，甲干禄=廉贞 科=破军：不齐
    expect(detectLiunianTanlangLukeTrigger('午', '甲', c)).toHaveLength(0);
    // 非贪狼宫（流年子）不命中
    expect(detectLiunianTanlangLukeTrigger('子', '戊', c)).toHaveLength(0);
  });

  it('锁4：源码锚+接线', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2676：流年命坐贪狼化禄化科齐聚注记');
    expect(src).toContain('流年命坐某宫化禄化科齐聚，定然会闻名遐迩，官运亨通');
    expect(src).toContain('detectLiunianTanlangLukeTrigger(zhi, gan, chart)'); // 接线
  });
});
