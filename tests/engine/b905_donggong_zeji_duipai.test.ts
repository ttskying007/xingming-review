/**
 * B905 永久测试：董公法（十二月建除法）逐月逐日实装——正月/五月先行
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904 取证落盘，五源）：
 * ①天玉宫·董公择日法（正月逐日 8 格）；②zgjm.wiki·董公選擇日要覽（五月 7 格）；
 * ③中华典藏·董公择日要览_董德彰（十二建星起例：建星子月起子，丑为除，寅为满……）。
 *
 * 背景：B658 移除 congchen「每月初七、廿一为吉」臆造简化；B905 按 B904 语料重建
 * （正月 8 格+五月 7 格逐字实装，缺格中性注记不臆造——红线 4）。
 */
import { describe, it, expect } from 'vitest';
import { donggongMethod, getJianxing, JIANXING_STAR, DONGGONG_TABLE } from '../../src/engine/date_selection/donggong';
import { ALL_METHODS } from '../../src/engine/date_selection';
import { getDayPillar } from '../../src/engine/date_selection/utils';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';

function ctxOf(event: DateSelectionContext["eventType"]): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "子" as any, facing: "午" as any, eventType: event,
    yearRange: [2024, 2024], monthRange: [1, 12],
  };
}

/** 扫描某公历月找日支匹配的日子（B606 月建约定：公历 2 月=寅月、6 月=午月） */
function findDayByBranch(y: number, m: number, branch: string): number | null {
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() + 1 !== m || dt.getDate() !== d) continue;
    if (getDayPillar(y, m, d).branch === branch) return d;
  }
  return null;
}

describe('B905: 董公法建星流转（十二建星起例）', () => {
  it('正月建寅：12 日支全扫——寅建/卯除/辰满/巳平/午定/未执/申破/酉危/戌成/亥收/子开/丑闭', () => {
    const want = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'];
    const ZHI = '寅卯辰巳午未申酉戌亥子丑';
    ZHI.split('').forEach((b, i) => {
      expect(getJianxing('寅', b), `寅月${b}日应为${want[i]}`).toBe(want[i]);
    });
    expect(JIANXING_STAR).toHaveLength(12);
  });

  it('五月建午：午月日支全扫（午=建、未=除、申=满……）', () => {
    expect(getJianxing('午', '午')).toBe('建');
    expect(getJianxing('午', '未')).toBe('除');
    expect(getJianxing('午', '申')).toBe('满');
    expect(getJianxing('午', '酉')).toBe('平');
    expect(getJianxing('午', '戌')).toBe('定');
    expect(getJianxing('午', '子')).toBe('破');
  });
});

describe('B905: 董公法正月逐日判定（天玉宫版 8 格）', () => {
  const ctx = ctxOf('修造');
  const y = 2024; // 公历 2 月=寅月（B606 月建约定）

  it('定午日 → 大吉 +15（黄罗紫檀天皇地皇金银库楼）', () => {
    const d = findDayByBranch(y, 2, '午');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 2, d!);
    expect(r.auspiciousFactors.join('')).toContain('董公定日（大吉）');
    expect(r.score).toBe(50 + 15);
  });

  it('建寅日 → 凶 -15（往亡，不利起造婚姻）', () => {
    const d = findDayByBranch(y, 2, '寅');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 2, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    expect(r.inauspiciousFactors.join('')).toContain('往亡');
    expect(r.score).toBe(50 - 15);
  });

  it('满辰日 → 凶（天富天贼天罗，百事皆忌）', () => {
    const d = findDayByBranch(y, 2, '辰');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 2, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公满日（凶）');
    expect(r.inauspiciousFactors.join('')).toContain('天贼');
  });

  it('平巳日 → 凶（小红沙朱雀勾绞）', () => {
    const d = findDayByBranch(y, 2, '巳');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 2, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公平日（凶）');
    expect(r.inauspiciousFactors.join('')).toContain('小红沙');
  });

  it('正月成/收/开/闭已全部实装（B908/B911 补全），不含待取证注记', () => {
    for (const b of ['戌', '亥', '子', '丑']) {
      const d = findDayByBranch(y, 2, b);
      expect(d).not.toBeNull();
      const r = donggongMethod.score(ctx, y, 2, d!);
      expect(r.auspiciousFactors.join(''), `${b}日已实装，不含待取证注记`).not.toContain('待取证');
    }
  });
});

describe('B905: 董公法五月逐日判定+干支例外（zgjm.wiki 版）', () => {
  const ctx = ctxOf('修造');
  const y = 2024; // 公历 6 月=午月

  it('满申日（甲申/丙申/戊申）→ 次吉 +8（天富天喜）', () => {
    const d = findDayByBranch(y, 6, '申');
    expect(d).not.toBeNull();
    const p = getDayPillar(y, 6, d!);
    if (['甲申', '丙申', '戊申'].includes(`${p.stem}${p.branch}`)) {
      const r = donggongMethod.score(ctx, y, 6, d!);
      expect(r.auspiciousFactors.join('')).toContain('董公满日（次吉）');
      expect(r.auspiciousFactors.join('')).toContain('天喜');
      expect(r.score).toBe(50 + 8);
    }
  });

  it('满申日干支例外：壬申日 → 例外注记（西沉之日五行无气不可用）', () => {
    for (let d = 1; d <= 31; d++) {
      const dt = new Date(y, 5, d);
      if (dt.getMonth() + 1 !== 6 || dt.getDate() !== d) continue;
      const p = getDayPillar(y, 6, d);
      if (`${p.stem}${p.branch}` === '壬申') {
        const r = donggongMethod.score(ctx, y, 6, d);
        expect(r.inauspiciousFactors.join('')).toContain('西沉之日');
        break;
      }
    }
  });

  it('定戌日干支例外：丙戌/壬戌日 → 煞入中宫注记', () => {
    for (let d = 1; d <= 31; d++) {
      const dt = new Date(y, 5, d);
      if (dt.getMonth() + 1 !== 6 || dt.getDate() !== d) continue;
      const p = getDayPillar(y, 6, d);
      if (['丙戌', '壬戌'].includes(`${p.stem}${p.branch}`)) {
        const r = donggongMethod.score(ctx, y, 6, d);
        expect(r.inauspiciousFactors.join('')).toContain('煞入中宫');
        break;
      }
    }
  });

  it('執亥日干支例外：癸亥日 → 六甲穷日正四废注记', () => {
    for (let d = 1; d <= 31; d++) {
      const dt = new Date(y, 5, d);
      if (dt.getMonth() + 1 !== 6 || dt.getDate() !== d) continue;
      const p = getDayPillar(y, 6, d);
      if (`${p.stem}${p.branch}` === '癸亥') {
        const r = donggongMethod.score(ctx, y, 6, d);
        expect(r.inauspiciousFactors.join('')).toContain('六甲穷日');
        break;
      }
    }
  });
});

describe('B905: 16 法注册+表结构完整性', () => {
  it('ALL_METHODS 16 法（B905 合法扩容：董公法第 16 法）', () => {
    expect(ALL_METHODS.length).toBe(16);
    expect(ALL_METHODS.map((m) => m.id)).toContain('donggong');
    expect(ALL_METHODS.map((m) => m.name)).toContain('董公法');
  });

  it('DONGGONG_TABLE 结构：正月 11 星（B908 补全成/收/开）/五月 7 星，缺格不臆造', () => {
    expect(Object.keys(DONGGONG_TABLE['寅']).sort()).toEqual(['平', '建', '执', '危', '定', '满', '破', '除', '成', '收', '开', '闭'].sort());
    expect(DONGGONG_TABLE['寅']['成']).toBeDefined(); // B908 补全
    expect(DONGGONG_TABLE['寅']['收']).toBeDefined(); // B908 补全
    expect(DONGGONG_TABLE['寅']['开']).toBeDefined(); // B908 补全
    expect(DONGGONG_TABLE['寅']['闭']).toBeDefined(); // B911 补全确认
    expect(Object.keys(DONGGONG_TABLE['午'])).toHaveLength(9); // B911 补全危丑/成寅
    expect(DONGGONG_TABLE['午']['成']).toBeDefined(); // B911 补全成寅
  });
});