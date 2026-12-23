/**
 * B4268 —— 提示词的**邵子流年条文 ID 映射**（4000+N×10）在引擎里不存在
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   「邵子流年数 = N → 对应流年条文 ID 区间 = 4000+N×10 至 4009+N×10，
 *     优先匹配该区间内与流年干支对应的条文」
 *
 * 引擎（`shaozi_engine.ts` 的 `getShaoziYearly`）：
 *   `targetId = 3159 + ((shaoziBase + liunianTaixuan) % 512)`，在 **3159–3670** 区间取最近一条；
 *   流年太玄 = 流年天干太玄 + 地支太玄（子午9/丑未8/寅申7/卯酉6/辰戌5/巳亥4）。
 *
 * ⇒ 提示词的区间（4000 起）完全落在邵子流年条文范围（3159–3670）之外，
 * AI 会"取到一条 4000 区间的条文"并当成流年证据（实际是别域文本或根本没有），且不报错。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { getShaoziYearly, calculateShaoziBase } from '../../src/engine/shaozi/shaozi_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const BIRTH = {
  yearGan: '庚', yearZhi: '午', monthGan: '壬', monthZhi: '午',
  dayGan: '甲', dayZhi: '子', hourGan: '庚', hourZhi: '午',
  birthHour: 12, birthMinute: 0, gender: 'male', birthYear: 1990,
} as never;

describe('B4268 批命提示词邵子流年 ID ↔ 邵子引擎对拍', () => {
  it('① 行为侧：流年条文 ID 必须落在 3159–3670 区间', () => {
    const base = calculateShaoziBase(1990);
    const rows = [2024, 2025, 2026].map((y) => getShaoziYearly(base, 1990, y)) as Array<{ clauseId: number }>;
    expect(rows.length).toBe(3);
    for (const r of rows) {
      expect(r.clauseId).toBeGreaterThanOrEqual(3159);
      expect(r.clauseId).toBeLessThanOrEqual(3670);
    }
  });

  it('② 行为侧：不同流年会取到不同条文（不是固定一条）', () => {
    const base = calculateShaoziBase(1990);
    const rows = [2020, 2021, 2022, 2023, 2024].map((y) => getShaoziYearly(base, 1990, y)) as Array<{ clauseId: number }>;
    const ids = new Set(rows.map((r) => r.clauseId));
    expect(ids.size).toBeGreaterThan(1);
  });

  it('③ 文本侧：旧的「4000+N×10」映射不许复活', () => {
    expect(SRC).not.toContain('Z = 4000+N×10');
    expect(SRC).not.toContain('= 4000+N×10 至 4009+N×10');
  });

  it('④ 文本侧：正确区间与公式必须在场', () => {
    expect(SRC).toContain('3159–3670');
    expect(SRC).toContain('3159 + ((shaoziBase + 流年太玄数) mod 512)');
    expect(SRC).toContain('不存在**「4000+N×10」');
  });

  it('⑤ 反证：4000 起点的区间与引擎区间（3159–3670）完全不相交', () => {
    const [lo, hi] = [3159, 3670];
    const fakeLo = 4000;
    expect(fakeLo).toBeGreaterThan(hi);
    expect(fakeLo > hi || fakeLo + 9 < lo).toBe(true);
  });
});
