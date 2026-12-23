/**
 * B2885 — 卷三纳音篇流年注记锁（台账七百四十四）
 * 语证锚（《紫微斗数全书》卷三 L645 纳音篇 3 句）：
 *   ①「纳音墓库看何宫 如水生人墓辰遇财官或禄存尤妙 遇迁移耗杀同为不美」（年纳音五行
 *     墓库宫（水墓辰/金墓丑/木墓未/火土墓戌）：遇财官禄存→尤妙；遇耗杀忌/恰为迁移位→
 *     不美）；
 *   ②「生逢败地发也虚花 又逢羊陀忌耗七杀同不美 得禄存吉」（败地=沐浴位；本命命宫坐
 *     年纳音败地+煞聚→虚花；得禄存→吉）；
 *   ③「绝处逢生花而不败 如水土绝在巳安命在巳为绝地却得金星在巳生水不绝方为得禄」
 *     （绝位宫有生我五行主星→得禄）。
 * 基础设施：getNayin/getNayinElement/getChangshengState（bazi_nayin.ts L295/L300/L448，
 *   B2885 导出复用）+MAIN_STARS 五行（ziwei_stars.ts L116）。
 * 真锚（10368 组合扫描，年纳音取 chart.yearGanzhi——ziwei_engine L701 yearGan+yearZhi）：
 *   ①妙 1981 h=3 流甲未（石榴木墓未+财官）；①不美 1981 h=1 流甲未（墓+迁移位+耗杀）；
 *   ②虚花 1981 h=0 流乙子（石榴木败子）；②得禄 1995 h=0 流乙卯（山头火败卯+禄存）；
 *   ③1981 h=1 流甲申（石榴木绝申+水生）。
 * **探针配方修正**：buildChart 必须传 yearZhi（此前 b2881 族探针未传——纳音族首次依赖
 *   yearGanzhi 字段，缺 yearZhi 时 yearGanzhi='甲undefined' 纳音 未知全 0 命中）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianNayinPianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const ZHIS = '子丑寅卯辰巳午未申酉戌亥';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: ZHIS[(y - 4) % 12], gender,
  });
}

describe('B2885 卷三纳音篇', () => {
  it('锁1：源码锚——触发器+三句语证+挂载链+基础设施导出', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianNayinPianTrigger');
    expect(src).toContain('纳音墓库看何宫');
    expect(src).toContain('生逢败地发也虚花');
    expect(src).toContain('绝处逢生花而不败');
    expect(src).toContain('keyYearTags.push(...detectLiunianNayinPianTrigger(zhi, gan, chart)); // B2885');
    const nayinSrc = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_nayin.ts'), 'utf-8');
    expect(nayinSrc).toContain('export function getChangshengState');
  });

  it('锁2：墓库尤妙+迁移耗杀不美——1981 h=3 / h=1 流甲未 真锚', () => {
    const chart1 = buildChart(1981, 2, 8, 3);
    const t1 = detectLiunianNayinPianTrigger('甲未', '甲', chart1);
    expect(t1.some((t) => t.includes('尤妙'))).toBe(true);
    const chart2 = buildChart(1981, 2, 8, 1);
    const t2 = detectLiunianNayinPianTrigger('甲未', '甲', chart2);
    expect(t2.some((t) => t.includes('同为不美'))).toBe(true);
  });

  it('锁3：败地虚花+得禄存吉——1981 h=0 流乙子 / 1995 h=0 流乙卯 真锚', () => {
    const chart1 = buildChart(1981, 2, 8, 0);
    const t1 = detectLiunianNayinPianTrigger('乙子', '乙', chart1);
    expect(t1.some((t) => t.includes('发也虚花'))).toBe(true);
    const chart2 = buildChart(1995, 2, 8, 0);
    const t2 = detectLiunianNayinPianTrigger('乙卯', '乙', chart2);
    expect(t2.some((t) => t.includes('得禄存吉'))).toBe(true);
  });

  it('锁4：绝处逢生——1981 h=1 流甲申（石榴木绝申+水生）真锚', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const tags = detectLiunianNayinPianTrigger('甲申', '甲', chart);
    expect(tags.some((t) => t.includes('绝处逢生'))).toBe(true);
  });
});
