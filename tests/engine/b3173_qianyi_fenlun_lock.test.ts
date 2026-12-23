import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessQianyiFenlun,
  QIANYI_TABLE,
  QIANYI_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3173 迁移宫分论锁', () => {
  it('锁1 表结构 68 行+源码锚+runner 接线+斗君登记+太阴自同照录+会照面标注', () => {
    expect(QIANYI_TABLE_SIZE).toBe(68);
    expect(QIANYI_TABLE.length).toBe(68);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3173 迁移宫分论表（@61189-62080 24 句忠实拆行）');
    expect(src).toContain('句 24 斗君流年域登记不装=B3156 口径');
    expect(src).toContain('句 8「太阴同欠宁静」companion 自同宫安星律不可达→照录登记不装');
    expect(src).toContain('句 7「持同紫微发福」=「同紫微发福」排印照录');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiQianyiFenlunNotes = assessQianyiFenlun(ziweiChart); // 3.2n B3173');
  });

  it('锁2 基行触达+破军入庙+太阴庙陷', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessQianyiFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('迁移');
      expect(n.note).toContain('迁移宫');
      expect(n.note).toContain('《全书》卷二');
    }
    expect(QIANYI_TABLE.some((r) => r.star === '破军' && r.needMiao)).toBe(true);
    expect(QIANYI_TABLE.filter((r) => r.star === '太阴').length).toBe(4);
  });

  it('锁3 拆行对：左右拆行/天府廉武同 quote/七杀破军同 quote', () => {
    expect(QIANYI_TABLE.filter((r) => r.star === '紫微' && (r.companion === '左辅' || r.companion === '右弼')).length).toBe(2);
    expect(QIANYI_TABLE.filter((r) => r.star === '天府' && r.quote === '廉贞武曲闹中取财作巨商').length).toBe(2);
    expect(QIANYI_TABLE.filter((r) => r.star === '武曲' && r.quote === '七杀破军同身心不得静守').length).toBe(2);
  });

  it('锁4 会照面照录负断言+shaVerdict 双面', () => {
    expect(QIANYI_TABLE.find((r) => r.star === '廉贞' && r.quote.includes('三方有凶杀'))?.verdict).toContain('不硬判照录');
    expect(QIANYI_TABLE.find((r) => r.star === '禄存')?.shaVerdict).toContain('会照面不硬判照录');
    expect(QIANYI_TABLE.find((r) => r.star === '巨门')?.shaVerdict).toContain('愈甚');
  });
});
