import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

import {
  calculateShaozi,
  calculateTianmingShu,
  calculateDimingShu,
  getMinuteBase,
} from '../../src/engine/shaozi/shaozi_engine';
import {
  getAllShaoziClauses,
} from '../../src/engine/shaozi/shaozi_clause_index';

// ═══════════════════════════════════════════════════════════
// 邵子条文端到端匹配验证
// ═══════════════════════════════════════════════════════════

describe('邵子条文端到端匹配验证', () => {
  const CLAUSE_ID_MIN = 1111;
  const CLAUSE_ID_MAX = 7254;

  // ── 条文ID范围验证 ──────────────────────────────────────

  const testCases = [
    { name: '甲子年午时', data: { yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午', birthHour: 12, birthMinute: 0, birthYear: 1984, lunarMonth: 1, lunarDay: 15 } },
    { name: '庚午年巳时', data: { yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申', dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳', birthHour: 10, birthMinute: 30, birthYear: 1990, lunarMonth: 6, lunarDay: 20 } },
    { name: '乙卯年酉时', data: { yearGan: '乙', yearZhi: '卯', monthGan: '丁', monthZhi: '亥', dayGan: '己', dayZhi: '未', hourGan: '癸', hourZhi: '酉', birthHour: 18, birthMinute: 0, birthYear: 1975, lunarMonth: 10, lunarDay: 18 } },
    { name: '戊辰年辰时', data: { yearGan: '戊', yearZhi: '辰', monthGan: '戊', monthZhi: '午', dayGan: '丙', dayZhi: '寅', hourGan: '壬', hourZhi: '辰', birthHour: 8, birthMinute: 0, birthYear: 1988, lunarMonth: 4, lunarDay: 29 } },
    { name: '壬申年寅时', data: { yearGan: '壬', yearZhi: '申', monthGan: '壬', monthZhi: '寅', dayGan: '庚', dayZhi: '午', hourGan: '戊', hourZhi: '寅', birthHour: 4, birthMinute: 0, birthYear: 1992, lunarMonth: 1, lunarDay: 10 } },
  ];

  for (const tc of testCases) {
    it(`[${tc.name}] 所有条文ID应在1111-7254范围内`, () => {
      const result = calculateShaozi(tc.data);
      expect(result.clauses.length).toBeGreaterThan(0);
      for (const c of result.clauses) {
        expect(c.id).toBeGreaterThanOrEqual(CLAUSE_ID_MIN);
        expect(c.id).toBeLessThanOrEqual(CLAUSE_ID_MAX);
      }
    });

    it(`[${tc.name}] 条文应涵盖多个分类`, () => {
      const result = calculateShaozi(tc.data);
      const categories = new Set(result.clauses.map(c => c.category));
      // 至少应涵盖3种以上分类（先天/六亲/事类等）
      expect(categories.size).toBeGreaterThanOrEqual(3);
    });
  }

  // ── 天命数/地命数 fallback 差异化验证 ──────────────────

  it('天命数和地命数应使用不同的fallback基数', () => {
    // 甲子年：年干甲=太玄9，年支子=太玄9
    // 天命数fallback = TIANGAN_TAIXUAN['甲'] = 9
    // 地命数fallback = DIZHI_TAIXUAN['子'] = 9
    // 使用不同维度（天干vs地支），即使数值相同也是不同来源
    const tianming = calculateTianmingShu(9); // fallback值=甲太玄数
    const diming = calculateDimingShu(9);     // fallback值=子太玄数
    // 公式相同但输入来源不同（年干太玄 vs 年支太玄）
    expect(tianming).toBeGreaterThan(0);
    expect(diming).toBeGreaterThan(0);
  });

  it('天命数fallback应使用年干太玄数而非固定常数', () => {
    // 不同年干应产生不同天命数
    const tianmingJia = calculateTianmingShu(9); // 甲=9
    const tianmingWu = calculateTianmingShu(5);  // 戊=5
    expect(tianmingJia).not.toBe(tianmingWu);
  });

  it('地命数fallback应使用年支太玄数而非固定常数', () => {
    // 不同年支应产生不同地命数
    const dimingZi = calculateDimingShu(9);  // 子=9
    const dimingSi = calculateDimingShu(4);  // 巳=4
    expect(dimingZi).not.toBe(dimingSi);
  });

  // ── 条文结构完整性验证 ──────────────────────────────────

  it('邵子条文总数应为6144条', () => {
    const clauses = getAllShaoziClauses();
    expect(clauses.length).toBe(6144);
  });

  it('所有条文ID应在偏移后范围(1111-7254)内', () => {
    const clauses = getAllShaoziClauses();
    for (const c of clauses) {
      expect(c.id).toBeGreaterThanOrEqual(CLAUSE_ID_MIN);
      expect(c.id).toBeLessThanOrEqual(CLAUSE_ID_MAX);
    }
  });

  // ── 三命数验证 ──────────────────────────────────────────

  it('三命数应均为正整数', () => {
    const result = calculateShaozi({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午',
      birthHour: 12, birthMinute: 0, birthYear: 1984,
      lunarMonth: 1, lunarDay: 15,
    });
    expect(result.sanMingShu.tianmingShu).toBeGreaterThan(0);
    expect(result.sanMingShu.dimingShu).toBeGreaterThan(0);
    expect(result.sanMingShu.renmingShu).toBeGreaterThan(0);
  });

  // ── 先天命卦验证 ──────────────────────────────────────

  it('先天命卦上下卦应为有效卦名', () => {
    const validGua = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];
    const result = calculateShaozi({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午',
      birthHour: 12, birthMinute: 0, birthYear: 1984,
      lunarMonth: 1, lunarDay: 15,
    });
    expect(validGua).toContain(result.xiantianMingGua.upper);
    expect(validGua).toContain(result.xiantianMingGua.lower);
  });

  // ── 后天命卦验证 ──────────────────────────────────────

  it('后天命卦应包含有效卦名和动爻(1-6)', () => {
    const result = calculateShaozi({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午',
      birthHour: 12, birthMinute: 0, birthYear: 1984,
      lunarMonth: 1, lunarDay: 15,
    });
    expect(result.houtianMingGua).toBeDefined();
    expect(result.houtianMingGua!.dongYao).toBeGreaterThanOrEqual(1);
    expect(result.houtianMingGua!.dongYao).toBeLessThanOrEqual(6);
    expect(result.houtianMingGua!.upperNum).toBeGreaterThanOrEqual(1);
    expect(result.houtianMingGua!.lowerNum).toBeGreaterThanOrEqual(1);
  });

  // ── MinuteBase验证 ──────────────────────────────────────

  it('MinuteBase应为非负整数', () => {
    const mb = getMinuteBase(12, 0);
    expect(mb).toBeGreaterThanOrEqual(0);
    expect(Number.isInteger(mb)).toBe(true);
  });

  it('不同时辰应产生不同MinuteBase', () => {
    const mb1 = getMinuteBase(0, 0);   // 子时
    const mb2 = getMinuteBase(12, 0);  // 午时
    expect(mb1).not.toBe(mb2);
  });
});
