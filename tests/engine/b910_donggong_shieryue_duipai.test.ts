/**
 * B910 永久测试：董公法逐月推进——十二月（建丑）实装 + 二月开丑/闭寅补全
 * （DONGGONG_TABLE 全 12 个月覆盖收口）
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904/B910 取证落盘）：
 * ①8s8s/howzhan 野山老人·董公择日秘决（十二月 4 格：建丑小红沙往亡乙丑己丑次吉/
 *   除寅庚寅天月二德甲寅丙寅壬寅大吉戊寅次吉/满卯天富土瘟辛卯次吉/平辰到州星
 *   壬辰庚辰次吉戊辰煞入中宫/定巳天成官符残段）
 * ②天玉宫·董公择日法（二月开丑/闭寅 B910 补全：开丑丁丑癸丑煞入中宫更凶/
 *   闭寅黄沙活曜星五行无气）
 * ※版本歧义：ichingtrilogy 引协纪「十二月寅为天贼」vs 董公「是月寅日火星不忌」
 * 二说存参（B65 先例，注记登记）
 *
 * B606 月建约定：公历 1→丑（十二月）。
 */
import { describe, it, expect } from 'vitest';
import { donggongMethod, DONGGONG_TABLE } from '../../src/engine/date_selection/donggong';
import { getDayPillar } from '../../src/engine/date_selection/utils';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';

function ctxOf(event: DateSelectionContext["eventType"]): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "子" as any, facing: "午" as any, eventType: event,
    yearRange: [2025, 2025], monthRange: [1, 12],
  };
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

describe('B910: 董公法十二月（建丑，公历 1 月）逐日判定+干支例外', () => {
  const ctx = ctxOf('修造');
  const y = 2025;

  it('建丑日（乙丑/己丑）→ 次吉 +8（小红沙往亡，宜开山嫁娶）', () => {
    for (const gz of ['乙丑', '己丑']) {
      const d = findDayByGanzhi(y, 1, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 1, d);
        expect(r.auspiciousFactors.join(''), `${gz} 应次吉`).toContain('董公建日（次吉）');
        expect(r.score).toBe(50 + 8);
        break;
      }
    }
  });

  it('建丑日干支例外：丁丑/癸丑日 → 煞入中宫注记', () => {
    for (const gz of ['丁丑', '癸丑']) {
      const d = findDayByGanzhi(y, 1, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 1, d);
        expect(r.inauspiciousFactors.join(''), `${gz} 应含煞入中宫`).toContain('入中宫');
        break;
      }
    }
  });

  it('除寅日（丙寅/壬寅）→ 大吉 +15（天月二德黄罗紫檀名登虎榜）', () => {
    for (const gz of ['丙寅', '壬寅', '甲寅']) {
      const d = findDayByGanzhi(y, 1, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 1, d);
        expect(r.auspiciousFactors.join(''), `${gz} 应大吉`).toContain('董公除日（大吉）');
        expect(r.score).toBe(50 + 15);
        break;
      }
    }
  });

  it('满卯日（辛卯）→ 次吉注记', () => {
    const d = findDayByGanzhi(y, 1, '辛卯');
    if (d) {
      const r = donggongMethod.score(ctx, y, 1, d);
      expect(r.auspiciousFactors.join('')).toContain('董公满日（次吉）');
    }
  });

  it('平辰日干支例外：戊辰日 → 五行无气退星煞入中宫注记', () => {
    const d = findDayByGanzhi(y, 1, '戊辰');
    if (d) {
      const r = donggongMethod.score(ctx, y, 1, d);
      expect(r.inauspiciousFactors.join('')).toContain('煞入中宫');
    }
  });

  it('平辰日干支例外：壬辰日 → 宜埋葬娶亲次吉注记', () => {
    const d = findDayByGanzhi(y, 1, '壬辰');
    if (d) {
      const r = donggongMethod.score(ctx, y, 1, d);
      expect(r.inauspiciousFactors.join('')).toContain('次吉');
    }
  });
});

describe('B910: 二月开丑/闭寅补全（天玉宫）', () => {
  it('二月开丑格：凶（丁丑癸丑煞入中宫更凶例外）', () => {
    const cell = DONGGONG_TABLE['卯']['开'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.notes).toContain('田蚕不收');
    expect(cell!.ganzhiExceptions?.['丁丑']).toContain('煞入中宫');
  });

  it('二月闭寅格：凶（黄沙活曜星，宜合板作生基不利修造）', () => {
    const cell = DONGGONG_TABLE['卯']['闭'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.stars).toContain('活曜星');
  });
});

describe('B910: DONGGONG_TABLE 全 12 个月覆盖收口', () => {
  it('全 12 个月在案（寅卯辰巳午未申酉戌亥子丑），仅个别格待取证', () => {
    expect(Object.keys(DONGGONG_TABLE).sort()).toEqual(
      ['卯', '辰', '巳', '寅', '未', '午', '亥', '申', '酉', '戌', '子', '丑'].sort(),
    );
    expect(Object.keys(DONGGONG_TABLE)).toHaveLength(12);
    // 十二月 5 星（建丑/除寅/满卯/平辰/定巳）；缺格不臆造
    expect(Object.keys(DONGGONG_TABLE['丑'])).toHaveLength(8); // B911 补全执午/破未/危申
    expect(DONGGONG_TABLE['丑']['执']).toBeDefined(); // B911 补全执午
    expect(DONGGONG_TABLE['丑']['破']).toBeDefined(); // B911 补全破未
    // 二月现 9 星（7+开丑/闭寅补全）；仅危/成/收缺格
    expect(Object.keys(DONGGONG_TABLE['卯'])).toHaveLength(9);
    expect(DONGGONG_TABLE['卯']['危']).toBeUndefined();
  });
});