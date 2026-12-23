/**
 * B2876 — 卷三禄存格篇流年注记锁（台账七百三十五）
 * 语证锚（《紫微斗数全书》卷三 L594-601 禄存格篇）：
 *   ①「禄存守于财宅积玉堆金」（流年财帛=命+4/田宅=命+9 坐禄存）；
 *   ②「禄存子午位迁移身命逢之利禄宜」（流年命宫子/午+迁移宫禄存；丁/己干禄存@午）；
 *   ③「明禄暗禄位至公卿」（流年命宫禄存+本命化禄同临）；
 *   ④「双禄重返终身富贵」（禄存宫与化禄宫同宫）；
 *   ⑤「禄逢冲破吉也成凶」（化忌对照禄存宫）；
 *   ⑥「双禄守命吕后专权」⑦「禄存厚重多衣禄」——与③④语义重叠并入，诚实登记。
 * 与 B2843（禄存篇答曰歌曰又曰 7 支，L316-321）、B2668（禄马交驰）、B2698（入限诀）
 * 互补不重复：本族为卷三格篇（L594-601）。
 * 真锚（探测实证）：①1981 h=0 流甲戌（禄存寅@财帛/甲巳田宅）；②同盘流丁子/己子
 *   （禄存午照子迁移）；③④1981 h=1 流戊巳（贪狼化禄+禄存@巳）；⑤同盘 h=7 流辛子
 *   （禄存酉逢巨门化忌对照）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianLucunGeyueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2876 卷三禄存格篇', () => {
  it('锁1：源码锚——触发器+五句语证+挂载链+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianLucunGeyueTrigger');
    expect(src).toContain('禄存守于财宅积玉堆金');
    expect(src).toContain('禄存子午位迁移身命逢之利禄宜');
    expect(src).toContain('明禄暗禄位至公卿');
    expect(src).toContain('双禄重返终身富贵');
    expect(src).toContain('禄逢冲破吉也成凶');
    expect(src).toContain('keyYearTags.push(...detectLiunianLucunGeyueTrigger(zhi, gan, chart)); // B2876');
    expect(src).toContain('⑥「双禄守命吕后专权」与⑦「禄存厚重多衣禄」——语义与③④重叠/泛总断，流年层');
  });

  it('锁2：财宅堆金——1981 h=0 流甲戌（禄存寅@流年财帛）真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianLucunGeyueTrigger('甲戌', '甲', chart);
    expect(tags.some((t) => t.includes('积玉堆金'))).toBe(true);
  });

  it('锁3：子午迁移——1981 h=0 流丁子（禄存午照迁移）真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    for (const g of ['丁', '己']) {
      const tags = detectLiunianLucunGeyueTrigger(g + '子', g, chart);
      expect(tags.some((t) => t.includes('利禄宜'))).toBe(true);
    }
  });

  it('锁4：明暗禄+双禄+冲破——1981 h=1 流戊巳 / h=7 流辛子 真锚', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const tags1 = detectLiunianLucunGeyueTrigger('戊巳', '戊', chart);
    expect(tags1.some((t) => t.includes('明禄暗禄'))).toBe(true);
    expect(tags1.some((t) => t.includes('双禄重返'))).toBe(true);
    const chart2 = buildChart(1981, 2, 8, 7);
    const tags2 = detectLiunianLucunGeyueTrigger('辛子', '辛', chart2);
    expect(tags2.some((t) => t.includes('禄逢冲破吉也成凶') && t.includes('化忌'))).toBe(true);
  });
});
