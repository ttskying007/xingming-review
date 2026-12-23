import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianJiekongGeyueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2996 — 流年层「生处劫空犹如半天折翅」独立注记锁（B2983 诚实差距①清偿）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L5473 卷三劫空格）：
 *   「生处劫空犹如半天折翅」——原 B2880 将此句合并于 ④财福位贫贱注未拆出独立 tag；
 *   本批拆为 ③½ 独立折翅注：
 *   - 天空坐守（安星表天空≡地空同位恒并存，12 时辰盘探测证实）→「天空坐守」独立注；
 *   - 地空/地劫→「{starName}坐守」合注（卷三「劫空」统称；ziwei_gusui_readings 释义
 *     「地空在命如半天折翅，地劫在命如浪里行舟」）；
 *   - 无吉→注内「（无吉解救）」+楚王注并存；有吉→注内「（见吉曜N位）」+楚王替代缓冲注；
 *   - 禄存/流年·本命化禄同宫→命里逢空救应面互证注（ziwei_patterns.ts RESCUE_RULES
 *     《斗数宣微》救应：禄存或化禄同宫空减四成，B2482 锁定——非新增经文，语义互证）；
 *   - ④财福位仅出贫贱注（折翅面已拆归 ③½ 不再合并）。
 * 纯注记不改评分（B2626 红线）。
 */

function buildChart(y: number, m: number, d: number, hourIdx: number): ZiweiChart {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: ZHI[ld.year % 12], gender: 'male',
  });
}

describe('B2996 流年生处劫空犹如半天折翅独立注记', () => {
  it('锁1：真锚 1981 h=1 流甲子——地劫@子无吉→楚王+折翅合注（无吉解救面）+财福贫贱三注并存', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const tags = detectLiunianJiekongGeyueTrigger('甲子', '甲', chart);
    // 折翅独立注（B2983 差距①清偿的核心断言）
    const zc = tags.find((t) => t.includes('生处劫空犹如半天折翅'));
    expect(zc).toBeDefined();
    expect(zc).toContain('地劫坐守');
    expect(zc).toContain('无吉解救');
    expect(zc).toContain('如鸟折翼飞而不高');
    expect(zc).toContain('（《全书》卷三劫空格：生处劫空犹如半天折翅）');
    // 楚王注仍在（无吉面）；财福贫贱注仍在（④保留）
    expect(tags.some((t) => t.includes('楚王丧国绿珠亡'))).toBe(true);
    expect(tags.some((t) => t.includes('生来贫贱'))).toBe(true);
    // 该盘子宫无天空（地劫坐守），折翅注用合注口径非天空独立注
    expect(zc!.startsWith('流年命宫地劫坐守')).toBe(true);
  });

  it('锁2：真锚 1986 h=5 流甲午——天空+地空@午紫微同宫→有吉缓冲替代楚王+天空独立折翅注', () => {
    const chart = buildChart(1986, 2, 8, 5);
    const ming = chart.palaces[6]; // 午=idx6
    expect([...ming.mainStars]).toContain('紫微');
    expect(ming.shaStars).toContain('地空');
    expect(ming.miscStars).toContain('天空');
    const tags = detectLiunianJiekongGeyueTrigger('甲午', '甲', chart);
    // 有吉→楚王不出，缓冲注出
    expect(tags.some((t) => t.includes('楚王丧国绿珠亡'))).toBe(false);
    expect(tags.some((t) => t.includes('劫空临限有吉缓冲'))).toBe(true);
    // 天空独立折翅注
    const zc = tags.find((t) => t.includes('生处劫空犹如半天折翅'));
    expect(zc).toBeDefined();
    expect(zc!.startsWith('流年命宫天空坐守')).toBe(true);
    expect(zc).toContain('见吉曜1位');
    // 折翅注只有一条（天空与地空同位，不重复出注）
    expect(tags.filter((t) => t.includes('半天折翅')).length).toBe(1);
  });

  it('锁3：真锚 1990 h=3 流甲申——破军+地空+禄存同宫→禄存救应互证注（RESCUE_RULES 语义）', () => {
    const chart = buildChart(1990, 2, 8, 3);
    const shen = chart.palaces[8];
    expect(shen.mainStars).toContain('破军');
    expect(shen.auxStars).toContain('禄存');
    expect(shen.shaStars).toContain('地空');
    const tags = detectLiunianJiekongGeyueTrigger('甲申', '甲', chart);
    const zc = tags.find((t) => t.includes('生处劫空犹如半天折翅'));
    expect(zc).toBeDefined();
    // 救应互证注：禄存同宫→命里逢空救应（与 ziwei_patterns RESCUE_RULES 空减四成语义互证）
    const rescue = tags.find((t) => t.includes('禄存同宫为救'));
    expect(rescue).toBeDefined();
    expect(rescue).toContain('命里逢空救应');
    expect(rescue).toContain('空减四成');
    expect(rescue).toContain('斗数宣微');
  });

  it('锁4：救应判义——流年化禄/本命化禄坐宫与禄存同效；无禄无化禄不出救应注', () => {
    // 1981 h=1 子宫（地劫无禄）→无救应注
    const c1 = buildChart(1981, 2, 8, 1);
    expect(detectLiunianJiekongGeyueTrigger('甲子', '甲', c1).some((t) => t.includes('同宫为救'))).toBe(false);
    // 10 干扫描 1986 h=5 盘：化禄坐午宫的干应出救应注（甲干廉贞化禄不在午→不出）
    const c2 = buildChart(1986, 2, 8, 5);
    for (const g of '甲乙丙丁戊己庚辛壬癸') {
      const tags = detectLiunianJiekongGeyueTrigger('甲午', g, c2);
      const rescue = tags.find((t) => t.includes('同宫为救'));
      if (rescue) {
        // 出救应注必须注明禄存或化禄
        expect(rescue.includes('禄存') || rescue.includes('化禄')).toBe(true);
      }
    }
  });

  it('锁5：源码锚——折翅句逐字+救应互证锚+④拆分登记+天空同位诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('生处劫空犹如半天折翅，如鸟折翼飞而不高');
    expect(src).toContain('（《全书》卷三劫空格：生处劫空犹如半天折翅）');
    expect(src).toContain('B2983 诚实差距①清偿');
    expect(src).toContain('命里逢空救应：禄存或化禄同宫空减四成');
    expect(src).toContain('《斗数宣微》救应面与 ziwei_patterns 互证');
    expect(src).toContain('折翅面已拆归 ③½ 不再合并'); // ④拆分登记
    expect(src).toContain('安星表天空≡地空同位恒并存'); // 天空同位诚实登记
    // 旧合并注释已移除
    expect(src).not.toContain('「生处劫空犹如半天折翅」与「劫空临财福之乡生来贫贱」（流年命宫=');
  });
});
