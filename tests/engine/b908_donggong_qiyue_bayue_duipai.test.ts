/**
 * B908 永久测试：董公法逐月推进——七月（建申）/八月（建酉）实装 + 正月成/收/开补全
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904/B908 取证落盘）：
 * ①howzhan 野山老人·董公择日秘决（七月 6 格：建申戊申天赦/除酉往亡乙酉次吉/满戌天富
 *   天贼丙壬戌白虎入中宫/平亥螣蛇/定子丙子黄罗紫檀大吉/执丑白虎入中宫）
 * ②8s8s/howzhan·董公择日法（八月 6 格：建酉小红沙天地转煞/除戌庚戌天月二德丙壬戌
 *   煞入中宫/满亥乙亥文昌辛亥癸亥不可用/平子往亡丙庚戊子却吉/定丑辛丑癸丑次吉己丑凶）
 * ③天玉宫·董公择日法（正月成戌/收亥/开子 B908 补全：开子戊丙庚子水土生人大吉例外）
 *
 * B606 月建约定：公历 8→申（七月）、9→酉（八月）。
 */
import { describe, it, expect } from 'vitest';
import { donggongMethod, DONGGONG_TABLE } from '../../src/engine/date_selection/donggong';
import { getDayPillar } from '../../src/engine/date_selection/utils';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';

function ctxOf(event: DateSelectionContext["eventType"]): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "子" as any, facing: "午" as any, eventType: event,
    yearRange: [2024, 2024], monthRange: [1, 12],
  };
}

function findDayByBranch(y: number, m: number, branch: string): number | null {
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() + 1 !== m || dt.getDate() !== d) continue;
    if (getDayPillar(y, m, d).branch === branch) return d;
  }
  return null;
}

function findDayByGanzhi(y: number, m: number, gz: string): number | null {
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() + 1 !== m || dt.getDate() !== d) continue;
    const p = getDayPillar(y, m, d);
    if (`${p.stem}${p.branch}` === gz) return d;
  }
  return null;
}

describe('B908: 董公法七月（建申，公历 8 月）逐日判定+干支例外', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建申日 → 凶（月建大凶不可用；戊申天赦例外注记）', () => {
    const d = findDayByBranch(y, 8, '申');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 8, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    const dWs = findDayByGanzhi(y, 8, '戊申');
    if (dWs) {
      const rWs = donggongMethod.score(ctx, y, 8, dWs);
      expect(rWs.inauspiciousFactors.join('')).toContain('天赦');
    }
  });

  it('除酉日（乙酉）→ 次吉 +8（往亡，开山斩草安葬次吉）', () => {
    const d = findDayByGanzhi(y, 8, '乙酉');
    if (d) {
      const r = donggongMethod.score(ctx, y, 8, d);
      expect(r.auspiciousFactors.join('')).toContain('董公除日（次吉）');
      expect(r.score).toBe(50 + 8);
    }
  });

  it('除酉日干支例外：辛酉日 → 天地转煞正四废注记', () => {
    const d = findDayByGanzhi(y, 8, '辛酉');
    if (d) {
      const r = donggongMethod.score(ctx, y, 8, d);
      expect(r.inauspiciousFactors.join('')).toContain('正四废');
    }
  });

  it('平亥日 → 凶（螣蛇缠绕）', () => {
    const d = findDayByBranch(y, 8, '亥');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 8, d!);
    expect(r.inauspiciousFactors.join('')).toContain('螣蛇');
  });

  it('定子日（丙子）→ 大吉 +15（黄罗紫檀）', () => {
    const d = findDayByGanzhi(y, 8, '丙子');
    if (d) {
      const r = donggongMethod.score(ctx, y, 8, d);
      expect(r.auspiciousFactors.join('')).toContain('董公定日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('定子日干支例外：甲子日 → 秋金杀气方盛不宜用注记', () => {
    const d = findDayByGanzhi(y, 8, '甲子');
    if (d) {
      const r = donggongMethod.score(ctx, y, 8, d);
      expect(r.inauspiciousFactors.join('')).toContain('杀气方盛');
    }
  });
});

describe('B908: 董公法八月（建酉，公历 9 月）逐日判定+干支例外', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建酉日 → 凶 -15（小红沙天地转煞，五行自败）', () => {
    const d = findDayByBranch(y, 9, '酉');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 9, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    expect(r.inauspiciousFactors.join('')).toContain('天地转煞');
    expect(r.score).toBe(50 - 15);
  });

  it('除戌日（庚戌）→ 次吉 +8（天月二德）', () => {
    const d = findDayByGanzhi(y, 9, '庚戌');
    if (d) {
      const r = donggongMethod.score(ctx, y, 9, d);
      expect(r.auspiciousFactors.join('')).toContain('董公除日（次吉）');
      expect(r.auspiciousFactors.join('')).toContain('天月二德');
      expect(r.score).toBe(50 + 8);
    }
  });

  it('除戌日干支例外：丙戌/壬戌日 → 煞入中宫大凶注记', () => {
    for (const gz of ['丙戌', '壬戌']) {
      const d = findDayByGanzhi(y, 9, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 9, d);
        expect(r.inauspiciousFactors.join(''), `${gz} 应含煞入中宫`).toContain('煞入中宫');
        break;
      }
    }
  });

  it('满亥日（丁亥/乙亥）→ 大吉 +15（文昌贵显/黄罗紫檀）', () => {
    for (const gz of ['丁亥', '乙亥']) {
      const d = findDayByGanzhi(y, 9, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 9, d);
        expect(r.auspiciousFactors.join(''), `${gz} 应大吉`).toContain('董公满日（大吉）');
        expect(r.score).toBe(50 + 15);
        break;
      }
    }
  });

  it('满亥日干支例外：癸亥日 → 六甲穷日注记', () => {
    const d = findDayByGanzhi(y, 9, '癸亥');
    if (d) {
      const r = donggongMethod.score(ctx, y, 9, d);
      expect(r.inauspiciousFactors.join('')).toContain('六甲穷日');
    }
  });

  it('定丑日干支例外：己丑日 → 不利诸事不宜注记', () => {
    const d = findDayByGanzhi(y, 9, '己丑');
    if (d) {
      const r = donggongMethod.score(ctx, y, 9, d);
      expect(r.inauspiciousFactors.join('')).toContain('诸事不宜');
    }
  });
});

describe('B908: 正月成/收/开三格补全（天玉宫）', () => {
  it('正月成戌格：凶（天喜却是地网；丙戊庚壬戌煞集中宫例外）', () => {
    const cell = DONGGONG_TABLE['寅']['成'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.stars).toContain('地网');
    expect(cell!.ganzhiExceptions?.['丙戌']).toContain('煞集中宫');
  });

  it('正月收亥格：凶（勾绞，不宜用事）', () => {
    const cell = DONGGONG_TABLE['寅']['收'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.stars).toContain('勾绞');
  });

  it('正月开子格：凶+戊丙庚子水土生人大吉例外', () => {
    const cell = DONGGONG_TABLE['寅']['开'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.ganzhiExceptions?.['甲子']).toContain('自死之金');
  });

  it('正月闭丑日仍缺格（疑残段待确认，不臆造）', () => {
    expect(DONGGONG_TABLE['寅']['闭']).toBeDefined(); // B911 补全确认
  });
});

describe('B908: DONGGONG_TABLE 结构扩展（9 个月在案）', () => {
  it('七月（申月）6 星/八月（酉月）6 星；缺格仍不臆造', () => {
    expect(Object.keys(DONGGONG_TABLE['申'])).toHaveLength(6);
    expect(DONGGONG_TABLE['申']['破']).toBeUndefined();
    expect(Object.keys(DONGGONG_TABLE['酉'])).toHaveLength(6);
    expect(DONGGONG_TABLE['酉']['危']).toBeUndefined();
    // 全表月份：寅/卯/辰/巳/午/未/申/酉/亥 九月（缺戌/子/丑三月）
    expect(Object.keys(DONGGONG_TABLE).sort()).toEqual(
      ['卯', '辰', '巳', '寅', '未', '午', '亥', '申', '酉', '戌', '子', '丑'].sort(),
    );
  });
});