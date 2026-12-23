/**
 * B909 永久测试：董公法逐月推进——九月（建戌）/十一月（建子）实装
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904/B909 取证落盘）：
 * ①8s8s·董公择日法（九月 4 格：建戌丙戌天月二德却吉余凶/除亥天成乙亥丁亥大吉/
 *   满子丙子天月二德黄罗紫檀层霄连珠壬子木打宝瓶/平丑小红沙月建冲破）
 * ②8s8s·董公择日法（十一月 5 格：建子火星甲子天赦被月建冲破/除丑天瘟乙丑金墓/
 *   满寅黄沙天富黄罗紫檀/平卯天贼乙卯次吉/定辰天罗地网壬辰天德例外）
 *
 * B606 月建约定：公历 10→戌（九月）、12→子（十一月）。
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

describe('B909: 董公法九月（建戌，公历 10 月）逐日判定+干支例外', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建戌日 → 凶（余戌损财贫穷大凶；丙戌天月二德例外注记）', () => {
    const d = findDayByBranch(y, 10, '戌');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 10, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    const dBing = findDayByGanzhi(y, 10, '丙戌');
    if (dBing) {
      const rBing = donggongMethod.score(ctx, y, 10, dBing);
      expect(rBing.inauspiciousFactors.join('')).toContain('天月二德');
    }
  });

  it('除亥日（乙亥/丁亥）→ 大吉 +15（天成，诸事大吉）', () => {
    for (const gz of ['乙亥', '丁亥']) {
      const d = findDayByGanzhi(y, 10, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 10, d);
        expect(r.auspiciousFactors.join(''), `${gz} 应大吉`).toContain('董公除日（大吉）');
        expect(r.score).toBe(50 + 15);
        break;
      }
    }
  });

  it('除亥日干支例外：癸亥日 → 六甲穷日注记', () => {
    const d = findDayByGanzhi(y, 10, '癸亥');
    if (d) {
      const r = donggongMethod.score(ctx, y, 10, d);
      expect(r.inauspiciousFactors.join('')).toContain('六甲穷日');
    }
  });

  it('满子日（丙子）→ 大吉 +15（天月二德黄罗紫檀层霄连珠）', () => {
    const d = findDayByGanzhi(y, 10, '丙子');
    if (d) {
      const r = donggongMethod.score(ctx, y, 10, d);
      expect(r.auspiciousFactors.join('')).toContain('董公满日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('满子日干支例外：壬子日 → 木打宝瓶草木凋零大凶注记', () => {
    const d = findDayByGanzhi(y, 10, '壬子');
    if (d) {
      const r = donggongMethod.score(ctx, y, 10, d);
      expect(r.inauspiciousFactors.join('')).toContain('草木凋零');
    }
  });
});

describe('B909: 董公法十一月（建子，公历 12 月）逐日判定+干支例外', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建子日 → 凶（甲子天赦被月建冲破例外注记）', () => {
    const d = findDayByBranch(y, 12, '子');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 12, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    const dJia = findDayByGanzhi(y, 12, '甲子');
    if (dJia) {
      const rJia = donggongMethod.score(ctx, y, 12, dJia);
      expect(rJia.inauspiciousFactors.join('')).toContain('天赦');
    }
  });

  it('除丑日 → 大吉 +15（天瘟，乙丑金墓宜娶亲起造）', () => {
    const d = findDayByGanzhi(y, 12, '乙丑');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.auspiciousFactors.join('')).toContain('董公除日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('满寅日（黄寅）→ 大吉 +15（黄罗紫檀百事顺遂）', () => {
    const d = findDayByGanzhi(y, 12, '丙寅');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.auspiciousFactors.join('')).toContain('董公满日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('满寅日干支例外：壬寅/庚寅日 → 次吉注记', () => {
    for (const gz of ['壬寅', '庚寅']) {
      const d = findDayByGanzhi(y, 12, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 12, d);
        expect(r.inauspiciousFactors.join(''), `${gz} 应含次吉例外`).toContain('次吉');
        break;
      }
    }
  });

  it('平卯日干支例外：乙卯日 → 一日次吉注记', () => {
    const d = findDayByGanzhi(y, 12, '乙卯');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.inauspiciousFactors.join('')).toContain('次吉');
    }
  });

  it('定辰日干支例外：壬辰日 → 天德黄罗紫檀只宜安葬安门注记', () => {
    const d = findDayByGanzhi(y, 12, '壬辰');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.inauspiciousFactors.join('')).toContain('天德');
    }
  });
});

describe('B909: DONGGONG_TABLE 结构扩展（11 个月在案）', () => {
  it('九月（戌月）4 星/十一月（子月）5 星；缺格仍不臆造', () => {
    expect(Object.keys(DONGGONG_TABLE['戌'])).toHaveLength(4);
    expect(DONGGONG_TABLE['戌']['定']).toBeUndefined();
    expect(Object.keys(DONGGONG_TABLE['子'])).toHaveLength(10); // B911 补全危未/成申/收酉/开戌/闭亥
    expect(DONGGONG_TABLE['子']['执']).toBeUndefined();
    // 全表月份：寅/卯/辰/巳/午/未/申/酉/戌/亥/子 11 个月（仅缺丑=十二月）
    expect(Object.keys(DONGGONG_TABLE).sort()).toEqual(
      ['卯', '辰', '巳', '寅', '未', '午', '亥', '申', '酉', '戌', '子', '丑'].sort(),
    );
    expect(DONGGONG_TABLE['丑']).toBeDefined(); // B910 补十二月（全 12 个月覆盖）
  });
});