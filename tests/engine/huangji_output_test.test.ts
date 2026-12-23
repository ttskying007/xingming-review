/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极条文输出验证测试
 *
 * 验证链路：条文Map构建 → ID生成 → 条文匹配 → calculateHuangji输出
 */

import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

describe('皇极条文输出验证', () => {
  // ── 1. 条文Map覆盖验证 ──

  it('条文Map应包含皇极天书条文(14001-20143)', async () => {
    const { getTiebanClauseMap } = await import('../../src/engine/tieban/tieban_clause_index');
    const map = getTiebanClauseMap();

    // 检查14001号条文是否存在且内容完整
    const clause14001 = map.get(14001);
    expect(clause14001).toBeDefined();
    expect(clause14001!.id).toBe(14001);
    expect(typeof clause14001!.clause).toBe('string');
    expect(clause14001!.clause.length).toBeGreaterThan(0);
    console.log(`[test] clause14001.clause = "${clause14001!.clause.substring(0, 40)}..."`);

    // 统计14001-20143范围的条文数量
    let count = 0;
    for (let id = 14001; id <= 20143; id++) {
      if (map.has(id)) count++;
    }
    console.log(`[test] 皇极天书条文数量: ${count} / 6143`);
    expect(count).toBe(6143); // 全部6143条应存在
  });

  it('条文Map中14001-20143范围条文的domain应为special且clause文本非空', async () => {
    const { getTiebanClauseMap } = await import('../../src/engine/tieban/tieban_clause_index');
    const map = getTiebanClauseMap();

    // 抽样检查5个条文
    const sampleIds = [14001, 15000, 17000, 19000, 20143];
    for (const id of sampleIds) {
      const c = map.get(id);
      expect(c, `条文${id}应存在`).toBeDefined();
      expect(c!.domain, `条文${id}的domain`).toBe('special');
      expect(c!.clause.length, `条文${id}的clause长度`).toBeGreaterThan(0);
    }
    console.log(`[test] 抽样检查 ${sampleIds.length} 条条文全部通过`);
  });

  // ── 2. getClauseById验证 ──

  it('getClauseById能正确获取皇极天书条文', async () => {
    const { getClauseById } = await import('../../src/engine/tieban/tieban_clause_index');

    const clause = getClauseById(14001);
    expect(clause).toBeDefined();
    expect(clause!.id).toBe(14001);
    expect(clause!.clause).toBeTruthy();
    expect(typeof clause!.clause).toBe('string');
    expect(clause!.domain).toBe('special');
    console.log(`[test] getClauseById(14001).clause = "${clause!.clause.substring(0, 40)}..."`);

    // 验证不存在的ID返回undefined
    expect(getClauseById(99999)).toBeUndefined();
    expect(getClauseById(0)).toBeUndefined();
  });

  // ── 3. generateHuangjiClauseId验证 ──

  it('generateHuangjiClauseId生成的ID均在14001-20143范围内', async () => {
    const { generateHuangjiClauseId } = await import('../../src/engine/huangji/huangji_clause_matcher');
    const { HEXAGRAM_MAP } = await import('../../src/engine/huangji/huangji_hexagrams');

    const hexNames = Object.keys(HEXAGRAM_MAP);
    expect(hexNames.length).toBeGreaterThan(0);

    const natalGua = HEXAGRAM_MAP[hexNames[0]];
    const annualGua = HEXAGRAM_MAP[hexNames[5]];
    const birth = { year: 2000, month: 3, day: 10, hour: 14 };

    const ids = generateHuangjiClauseId(natalGua, annualGua, birth);
    console.log(`[test] generateHuangjiClauseId → IDs: [${ids.join(', ')}]`);

    expect(ids.length).toBeGreaterThanOrEqual(3);
    expect(ids.length).toBeLessThanOrEqual(5);

    for (const id of ids) {
      expect(id).toBeGreaterThanOrEqual(14001);
      expect(id).toBeLessThanOrEqual(20143);
    }
  });

  // ── 4. matchHuangjiClauses直接调用验证 ──

  it('matchHuangjiClauses直接调用应返回非空匹配结果', async () => {
    const { matchHuangjiClauses } = await import('../../src/engine/huangji/huangji_clause_matcher');
    const { HEXAGRAM_MAP } = await import('../../src/engine/huangji/huangji_hexagrams');

    const hexNames = Object.keys(HEXAGRAM_MAP);
    const natalGua = HEXAGRAM_MAP[hexNames[0]];
    const annualGua = HEXAGRAM_MAP[hexNames[1]];
    const birth = { year: 1990, month: 6, day: 15, hour: 8 };

    const matches = matchHuangjiClauses(natalGua, annualGua, birth);
    console.log(`[test] matchHuangjiClauses → ${matches.length} matches`);

    expect(Array.isArray(matches)).toBe(true);
    expect(matches.length).toBeGreaterThan(0);

    for (const m of matches) {
      expect(m.clauseId).toBeGreaterThanOrEqual(14001);
      expect(m.clauseId).toBeLessThanOrEqual(20143);
      expect(m.clauseText).toBeTruthy();
      expect(m.confidence).toBeGreaterThan(0);
      expect(m.confidence).toBeLessThanOrEqual(1);
      expect(m.guaSource).toBeTruthy();
      expect(m.contextReading).toBeTruthy();
      expect(m.clause).toBeDefined();
      expect(m.clause.id).toBe(m.clauseId);
    }

    console.log(`[test] First match: id=${matches[0].clauseId}, text="${matches[0].clauseText.substring(0, 30)}..."`);
  });

  // ── 5. calculateHuangji输出验证 ──

  it('calculateHuangji应返回matchedClauses字段且非空', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');
    const result = calculateHuangji(
      { year: 1990, month: 6, day: 15, hour: 8 },
      2025,
    );

    // 验证matchedClauses存在于返回对象中
    expect('matchedClauses' in result).toBe(true);
    expect(result.matchedClauses).toBeDefined();
    expect(Array.isArray(result.matchedClauses)).toBe(true);
    expect(result.matchedClauses!.length).toBeGreaterThan(0);

    console.log(`[test] calculateHuangji matchedClauses.length = ${result.matchedClauses!.length}`);
    console.log(`[test] IDs: [${result.matchedClauses!.map(m => m.clauseId).join(', ')}]`);
  });

  it('calculateHuangji的matchedClauses应包含结构完整的有效条文', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');
    const result = calculateHuangji(
      { year: 1990, month: 6, day: 15, hour: 8 },
      2025,
    );

    expect(result.matchedClauses!.length).toBeGreaterThan(0);
    const first = result.matchedClauses![0];

    // 验证clauseId在皇极天书范围内
    expect(first.clauseId).toBeGreaterThanOrEqual(14001);
    expect(first.clauseId).toBeLessThanOrEqual(20143);

    // 验证条文文本非空
    expect(first.clauseText).toBeTruthy();
    expect(typeof first.clauseText).toBe('string');

    // 验证置信度在合理范围
    expect(first.confidence).toBeGreaterThan(0);
    expect(first.confidence).toBeLessThanOrEqual(1);

    // 验证guaSource非空
    expect(first.guaSource).toBeTruthy();

    // 验证contextReading非空
    expect(first.contextReading).toBeTruthy();

    // 验证clause对象完整
    expect(first.clause).toBeDefined();
    expect(first.clause.id).toBe(first.clauseId);
    expect(first.clause.clause).toBe(first.clauseText);

    console.log(`[test] First clause: id=${first.clauseId}, confidence=${first.confidence}, text="${first.clauseText.substring(0, 30)}..."`);
  });

  it('多个不同BirthData均能返回非空matchedClauses', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');

    const testCases = [
      { year: 1984, month: 2, day: 15, hour: 12 },
      { year: 1990, month: 6, day: 15, hour: 8 },
      { year: 2000, month: 1, day: 1, hour: 12 },
      { year: 1975, month: 11, day: 20, hour: 4 },
    ];

    let matchCount = 0;
    for (const birth of testCases) {
      const result = calculateHuangji(birth, 2025);
      expect(result.matchedClauses, `${birth.year}年 matchedClauses应存在`).toBeDefined();
      expect(result.matchedClauses!.length, `${birth.year}年 matchedClauses应非空`).toBeGreaterThan(0);
      matchCount++;

      // 验证所有clauseId都在范围内
      for (const m of result.matchedClauses!) {
        expect(m.clauseId).toBeGreaterThanOrEqual(14001);
        expect(m.clauseId).toBeLessThanOrEqual(20143);
        expect(m.clauseText.length).toBeGreaterThan(0);
      }
    }

    console.log(`[test] ${matchCount}/${testCases.length} 个算例全部成功匹配到皇极条文`);
    expect(matchCount).toBe(testCases.length);
  });
});
