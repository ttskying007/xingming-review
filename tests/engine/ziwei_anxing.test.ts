import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { ZIWEI_TABLE } from '../../src/engine/ziwei/ziwei_stars';
import { POSUI_TABLE, BOSHI_START } from '../../src/engine/ziwei/ziwei_misc_stars';

// ═══════════════════════════════════════════
// 三系审计批次2：紫微安星回归（P0 修复 2026-08-30）
// 修复内容：ZIWEI_TABLE 原为「从寅起均匀进宫」的错误简化表（150/150 项错位），
//          重写为《紫微斗数全书》借数法通行表（各局初一：水丑/木辰/金亥/土午/火酉）；
//          火星/铃星起始宫按通行诀修正（申子辰人寅戌扬、巳酉丑人卯戌位、亥卯未人酉戌房）。
// ═══════════════════════════════════════════

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: '庚', yearZhi: '午', gender: 'male' };

function starPalace(chart: ReturnType<typeof calculateZiweiChart>, star: string): number {
  for (const p of chart.palaces) {
    if (p.mainStars.includes(star) || p.auxStars.includes(star) || p.shaStars.includes(star)) return p.index;
  }
  return -1;
}

describe('起紫微表：《全书》借数法锚点', () => {
  it('各局初一：水丑/木辰/金亥/土午/火酉；各局局数日=寅', () => {
    const firstDay = [1, 4, 11, 6, 9]; // 丑,辰,亥,午,酉（子=0）
    [2, 3, 4, 5, 6].forEach((j, i) => {
      expect(ZIWEI_TABLE[j][0]).toBe(firstDay[i]);
      expect(ZIWEI_TABLE[j][j - 1]).toBe(2); // 局数日紫微在寅
    });
  });

  it('水二局逐日：丑寅寅卯卯…（每两日进一宫）', () => {
    expect(ZIWEI_TABLE[2].slice(0, 8)).toEqual([1, 2, 2, 3, 3, 4, 4, 5]);
    expect(ZIWEI_TABLE[2][29]).toBe(4); // 三十日辰
  });
});

describe('安星命例回归（1990-06-15 午时 庚午男，火六局）', () => {
  const chart = calculateZiweiChart(BJ as any);

  it('紫微在丑（火六局十五日）、天府寅申轴对称在卯', () => {
    expect(starPalace(chart, '紫微')).toBe(1); // 丑
    expect(starPalace(chart, '天府')).toBe((4 - 1 + 12) % 12); // 卯
  });

  it('紫微系逆行：天机子、太阳戌、武曲酉、天同申、廉贞巳', () => {
    expect(starPalace(chart, '天机')).toBe(0);  // 丑-1
    expect(starPalace(chart, '太阳')).toBe(10); // 丑-3（唯一，不得被岁前杂曜重复安放）
    expect(starPalace(chart, '武曲')).toBe(9);  // 丑-4
    expect(starPalace(chart, '天同')).toBe(8);  // 丑-5
    expect(starPalace(chart, '廉贞')).toBe(5);  // 丑-8
  });

  it('岁前十二神为流年杂曜（B232 通行口径）：晦气/贯索入 miscStars，旧混植太阳/太阴已废', () => {
    // 庚午年岁前（B232 通行《全书》序）：岁建@午(6)、晦气@未(7)、贯索@酉(9)，应在 miscStars
    expect(chart.palaces[6].miscStars).toContain('岁建');
    expect(chart.palaces[7].miscStars).toContain('晦气');
    expect(chart.palaces[9].miscStars).toContain('贯索');
    // 旧混植序列（八字神煞太阳/太阴入杂曜）已废：杂曜不得再有太阳/太阴
    for (const p of chart.palaces) {
      expect(p.miscStars).not.toContain('太阳');
      expect(p.miscStars).not.toContain('太阴');
    }
    // mainStars 全盘总计恰 14 颗（十四主星无重复污染）
    const all: string[] = [];
    for (const p of chart.palaces) all.push(...p.mainStars);
    expect(all.length).toBe(14);
    expect(new Set(all).size).toBe(14);
  });

  it('破碎星通行诀：子午卯酉→巳、辰戌丑未→丑、寅申巳亥→酉', () => {
    // 庚午年：四正组→巳(5)，应在 miscStars
    expect(chart.palaces[5].miscStars).toContain('破碎');
    // 三组起点全验（POSUI_TABLE 修复回归：四库/四生不得对调）
    const posui = (zhi: number) => POSUI_TABLE[zhi] ?? 5;
    expect(posui(0)).toBe(5);  // 子→巳
    expect(posui(1)).toBe(1);  // 丑→丑
    expect(posui(2)).toBe(9);  // 寅→酉
    expect(posui(10)).toBe(1); // 戌→丑
    expect(posui(11)).toBe(9); // 亥→酉
  });

  it('博士十二神通行禄存起：甲年博士在寅（紫微要素层批次18修复回归）', () => {
    // 《全书》博士从禄存宫起，阳男阴女顺行；禄存位：甲寅乙卯丙巳丁午戊巳己午庚申辛酉壬亥癸子
    const luCun: Record<string, number> = { 甲:2, 乙:3, 丙:5, 丁:6, 戊:5, 己:6, 庚:8, 辛:9, 壬:11, 癸:0 };
    for (const [g, v] of Object.entries(luCun)) expect(BOSHI_START[g]).toBe(v);
    // 庚午男（阳性）博士在禄存位申(8)，顺行力士在酉(9)
    // 博士十二神为杂曜，入 miscStars
    expect(chart.palaces[8].miscStars).toContain('博士');
    expect(chart.palaces[9].miscStars).toContain('力士');
  });

  it('天府系顺行：太阴辰、破军亥（天府+10「七杀空三是破军」）', () => {
    expect(starPalace(chart, '太阴')).toBe(4);  // 卯+1
    expect(starPalace(chart, '七杀')).toBe(9);  // 卯+6
    expect(starPalace(chart, '破军')).toBe(1);  // 卯+10=丑（紫微破军同宫丑）
  });

  it('十四主星齐、辅星落位（文昌戌起子时逆行/禄存庚申）', () => {
    const mains = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
    for (const m of mains) {
      expect(starPalace(chart, m)).toBeGreaterThanOrEqual(0);
    }
    expect(starPalace(chart, '禄存')).toBe(8); // 庚禄在申
    expect(starPalace(chart, '擎羊')).toBe(9);
    expect(starPalace(chart, '陀罗')).toBe(7);
  });
});

describe('火铃起始宫（通行诀修正回归）', () => {
  it('申子辰年+子时：火星寅、铃星戌；亥卯未年+子时：火星酉', () => {
    const c1 = calculateZiweiChart({ ...BJ, lunarYear: 1992, yearGan: '壬', yearZhi: '申', hour: 0 } as any);
    expect(starPalace(c1, '火星')).toBe(2); // 寅
    expect(starPalace(c1, '铃星')).toBe(10); // 戌
    const c2 = calculateZiweiChart({ ...BJ, lunarYear: 1991, yearGan: '辛', yearZhi: '未', hour: 0 } as any);
    expect(starPalace(c2, '火星')).toBe(9); // 酉
  });
});
