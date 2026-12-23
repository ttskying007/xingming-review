import { describe, it, expect } from 'vitest';
import { calculateTieban } from '../../src/engine/tieban/tieban_engine';
import { tiebanYearlyToEventWindows } from '../../src/engine/tieban/tieban_yearly_events';
import { tagClauseText } from '../../src/engine/common/event_keyword_rules';

const BIRTH = {
  yearGan: '辛', yearZhi: '未',
  monthGan: '甲', monthZhi: '午',
  dayGan: '甲', dayZhi: '申',
  hourGan: '壬', hourZhi: '申',
  gender: 'male' as const,
  birthYear: 1991,
};

describe('铁板逐年应期事件引擎', () => {
  const result = calculateTieban(BIRTH);
  const windows = tiebanYearlyToEventWindows(result);

  it('流年条文存在且事件窗结构合法', () => {
    expect(result.yearlyClauses).toBeDefined();
    expect(windows.length).toBeGreaterThan(0);
    for (const w of windows) {
      expect(w.year).toBeGreaterThanOrEqual(1991);
      expect(w.probability).toBeGreaterThan(0);
      expect(w.probability).toBeLessThanOrEqual(0.95);
      expect(w.sourceSystems).toContain('tieban');
      expect(w.evidence.length).toBeGreaterThanOrEqual(2);
      // 年级应期：无月份
      expect(w.month).toBeUndefined();
    }
  });

  it('确定性：同输入两次产出一致', () => {
    const again = tiebanYearlyToEventWindows(calculateTieban(BIRTH));
    // 全字段比对（含概率/条件/证据链），确保确定性不局限关键字段
    expect(windows).toEqual(again);
  });

  it('每条窗口的条件/证据均含条文出处（诚实化）', () => {
    for (const w of windows) {
      expect(w.condition).toContain('铁板流年条文');
      expect(w.systemDetails?.[0]?.system).toBe('tieban');
    }
  });

  it('关键词打标纯模块与脚本版行为一致', () => {
    expect(tagClauseText('娶妻纳采，添丁进口')).toContain('MARRIAGE_FORMATION');
    expect(tagClauseText('娶妻纳采')).toContain('MARRIAGE_FORMATION');
    expect(tagClauseText('')).toEqual([]);
  });

  it('门禁不变量：全 manifestation + conf≥0.5；出窗门槛 idDiff≤10（B 线数量收敛，2026-08-28）', () => {
    const wins2 = tiebanYearlyToEventWindows(result);
    const byYear = new Map(result.yearlyClauses?.map(yc => [`${yc.year}|${yc.clauseId}`, yc]) ?? []);
    for (const w of wins2) {
      expect(w.tier).toBe('manifestation');
      // sourceQuality 按命中性质分档：exact=authored，近邻推导=derived（不参与融合升档）
      expect(['authored', 'derived']).toContain(w.sourceQuality);
      expect(w.confidence).toBeGreaterThanOrEqual(0.5);
      // idDiff≤10 门禁：出窗的每年条文距离不得超过 10（11-28 仅随 yearlyClauses 展示原文）
      const yc = [...byYear.values()].find(c => c.year === w.year);
      if (yc?.idDiff != null) expect(yc.idDiff).toBeLessThanOrEqual(10);
    }
    // 全量门禁：任一流年条文的 idDiff>10 者不得产出事件窗
    for (const yc of result.yearlyClauses ?? []) {
      if ((yc.idDiff ?? 0) > 10) {
        const produced = wins2.some(w => w.year === yc.year && w.evidence[0]?.includes(`#${yc.clauseId}`));
        expect(produced).toBe(false);
      }
    }
    // 概率零锚斜坡下界：conf∈[0.5,0.88] → 因子 ≥0.75 → p ≥ base×0.75
    for (const w of wins2) {
      expect(w.probability).toBeGreaterThanOrEqual(0.15);
    }
  });

  it('出窗收敛：idDiff≤10 门槛产出量不多于全量 yearlyClauses 中 idDiff≤10 条文数（可核查映射一致）', () => {
    const eligibleYears = new Set(
      (result.yearlyClauses ?? []).filter(yc => (yc.idDiff ?? 99) <= 10).map(yc => yc.year),
    );
    const windowYears = new Set(windows.map(w => w.year));
    for (const y of windowYears) {
      expect(eligibleYears.has(y), `${y} 年出窗但无 idDiff≤10 条文`).toBe(true);
    }
  });

});