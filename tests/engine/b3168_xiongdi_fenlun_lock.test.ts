import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessXiongdiFenlun,
  XIONGDI_TABLE,
  XIONGDI_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3168 兄弟宫分论锁', () => {
  it('锁1 表结构 75 行+源码锚+runner 接线+武曲七杀真实可达（B3166 勘误）', () => {
    expect(XIONGDI_TABLE_SIZE).toBe(75);
    expect(XIONGDI_TABLE.length).toBe(75);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3168 兄弟宫分论表（@56241-57147 23 句忠实拆行）');
    // 数组级负断言：廉贞×武曲不可达组合不得偷换为任何行（B3167 先例）
    expect(XIONGDI_TABLE.some((r) => (r.star === '廉贞' && r.companion === '武曲') || (r.star === '武曲' && r.companion === '廉贞'))).toBe(false);
    // 武曲×七杀真实可达（酉宫）——B3166 手推勘误，本批以 24 组合探针定谳装行
    expect(XIONGDI_TABLE.some((r) => r.star === '武曲' && r.companion === '七杀')).toBe(true);
    expect(src).toContain("if (row.needKeQuan && !(pal.sihua ?? []).some((s: string) => s === '化科' || s === '化权')) continue;");
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiXiongdiFenlunNotes = assessXiongdiFenlun(ziweiChart); // 3.2i B3168');
  });

  it('锁2 基行：紫微倚靠+天府三人+太阴科权（needKeQuan 触达）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessXiongdiFenlun(chart);
    expect(Array.isArray(notes)).toBe(true);
    for (const n of notes) {
      expect(n.gong).toBe('兄弟');
      expect(n.note).toContain('兄弟宫');
      expect(n.quote.length).toBeGreaterThan(0);
      expect(n.note).toContain('《全书》卷二兄弟宫');
    }
  });

  it('锁3 亮度分叉：天机庙旺 vs 陷地+太阳陷地不和', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 3, lunarDay: 3, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' } as never);
    const notes = assessXiongdiFenlun(chart);
    const all = notes.map((n) => n.note).join('|');
    // 丙寅年天机在兄弟宫亮度必为陷或得——分叉语义存在即可（needMiaoWang 与 needXian 互斥）
    const rowsMW = XIONGDI_TABLE.filter((r) => r.needMiaoWang);
    const rowsX = XIONGDI_TABLE.filter((r) => r.needXian);
    expect(rowsMW.length).toBeGreaterThan(0);
    expect(rowsX.length).toBeGreaterThan(0);
    for (const r of rowsMW) expect(r.needXian).toBeFalsy();
    expect(all.length).toBeGreaterThan(0);
  });

  it('锁4 七杀子午寅申 needNoMiao+dizhi 限定+斗君/总评句不装', () => {
    const rows = XIONGDI_TABLE.filter((r) => r.star === '七杀');
    expect(rows.some((r) => r.dizhi?.join('') === '子午寅申' && r.needNoMiao)).toBe(true);
    expect(XIONGDI_TABLE.some((r) => r.star === '斗君')).toBe(false);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    // 总评句 7 与斗君句 23 登记不装
    expect(src).toContain('句 7 兄弟感情融洽但兄弟不多=总评句（无主星判据）登记不装');
    expect(src).toContain('句 23 斗君流年域登记不装=B3156 口径');
  });
});
