import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessMingFenlun,
  MING_TABLE,
  MING_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3176 命宫分论批一锁（紫微/天机/太阳）', () => {
  it('锁1 表结构 57 行+源码锚+runner 3.2q 接线+登记句+安星律勘误', () => {
    expect(MING_TABLE_SIZE).toBeGreaterThanOrEqual(57); // B3177 批二续装后 89（下限口径 B3097 先例）
    expect(MING_TABLE.length).toBeGreaterThanOrEqual(57);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3176 命宫分论表批一（@42180 起命宫超大段；紫微/天机/太阳三星）');
    expect(src).toContain('形貌句（面紫色腰背肥满）非宫位判言→登记不装');
    expect(src).toContain('男/女/入限诀诗格律判言→登记不装留后评');
    expect(src).toContain('②机梁仅辰戌→「坐于巳酉丑亥卯未」句矛盾删行');
    expect(src).toContain('④太阳巳/辰=旺（needMiaoWang）丑/戌=「不」（原文陷义照录）');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiMingFenlunNotes = assessMingFenlun(ziweiChart); // 3.2q B3176');
  });

  it('锁2 基行触达+命宫映射+needYearGan 判据生效（丁/壬子宫分叉）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: 25, hour: 2, yearGan: '丁', yearZhi: '子', gender: 'male' } as never);
    const notes = assessMingFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('命宫');
      expect(n.note).toContain('命宫');
    }
    // 紫微子宫丁己庚=贵格 vs 壬癸=不耐久 双面行都在表
    expect(MING_TABLE.some((r) => r.dizhi?.includes('子') && r.needYearGan?.includes('丁') && r.verdict.includes('贵格'))).toBe(true);
    expect(MING_TABLE.some((r) => r.dizhi?.includes('子') && r.needYearGan?.includes('壬') && r.verdict.includes('不耐久'))).toBe(true);
    // 实际盘（丁子年）触发贵格面
    expect(notes.some((n) => n.note.includes('贵格'))).toBe(true);
  });

  it('锁3 dizhi×needYearGan 矩阵行存在（卯酉贪狼/寅申天府/巳亥七杀/辰戌天相/丑未破军）', () => {
    expect(MING_TABLE.some((r) => r.star === '紫微' && r.companion === '贪狼' && r.dizhi?.includes('卯') && r.dizhi.includes('酉'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '紫微' && r.companion === '天府' && r.dizhi?.includes('寅'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '紫微' && r.companion === '七杀' && r.dizhi?.includes('巳'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '紫微' && r.companion === '天相' && r.dizhi?.includes('辰'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '紫微' && r.companion === '破军' && r.dizhi?.includes('丑'))).toBe(true);
  });

  it('锁4 负断言：安星律删行不装+紫微无煞行+女命面', () => {
    expect(MING_TABLE.some((r) => r.star === '紫微' && (r.companion === '太阳' || r.companion === '太阴'))).toBe(false);
    expect(MING_TABLE.some((r) => r.star === '天机' && r.companion === '天梁' && r.dizhi?.includes('巳'))).toBe(false);
    expect(MING_TABLE.some((r) => r.star === '太阳' && r.companion === '太阴' && r.dizhi?.includes('未'))).toBe(false);
    expect(MING_TABLE.some((r) => r.star === '紫微' && r.needNoMiao && r.needNoSha)).toBe(true);
    expect(MING_TABLE.filter((r) => r.needGender === 'female').length).toBeGreaterThanOrEqual(4); // B3177 后 8
  });
});
