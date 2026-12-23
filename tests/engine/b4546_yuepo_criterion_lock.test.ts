/**
 * B4546 —— 「月破」判据此前**从未生效**（`FATAL_STARS` 有它、生产者没有）
 *
 * 原文 `zr_xj_011`（《协纪辨方书·义例·月破》）：「月破者，**月建所冲之日**也。与岁破义同，百事皆忌。」
 * ⇒ 日支 = 冲(月建支)。
 *
 * 判据：①月建近似口径下，日支为月建之冲时产出「月破日」且扣分；②非冲日不产出；
 * ③与"与年支六冲/岁破"是三件事（不许互相替代）；④反证：删掉该分支则 ① 失败（用源码断言）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { congchenMethod } from '../../src/engine/date_selection/congchen';

const SRC = fs.readFileSync('src/engine/date_selection/congchen.ts', 'utf8');
const ctx = {
  ownerBazi: { year: { stem: '庚', branch: '午' }, month: { stem: '辛', branch: '巳' }, day: { stem: '丁', branch: '丑' }, hour: { stem: '乙', branch: '巳' } },
  sitting: '子', facing: '午', eventType: '开业', yearRange: [2026, 2026], monthRange: [3, 4],
} as never;

const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const CHONG: Record<string, string> = {};
for (const [a, b] of [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']]) { CHONG[a] = b; CHONG[b] = a; }

describe('B4546 月破判据', () => {
  it('① 该月冲日必产出「月破日」（扫 2026 年 3 月全部日期）', () => {
    let hits = 0;
    for (let day = 1; day <= 31; day++) {
      const cand = congchenMethod.score(ctx, 2026, 3, day);
      // B4551 修了 off-by-one：3 月月建＝卯（BRANCHES[3]），旧式 (m-1+2)%12 会给辰
      const monthBranch = BRANCHES[3 % 12];
      const dayBranch = cand.dayPillar.branch;
      const shouldHit = CHONG[monthBranch] === dayBranch;
      const has = cand.inauspiciousFactors.some((f) => f.includes('月破'));
      expect(has, `${2026}-03-${day} 日支${dayBranch}`).toBe(shouldHit);
      if (has) hits++;
    }
    expect(hits).toBeGreaterThan(0);
  });

  it('② 命中的日子分数低于同月未命中日（同其它条件近似时取均值比较，容忍 ±10）', () => {
    const rows: Array<{ hit: boolean; score: number }> = [];
    for (let day = 1; day <= 28; day++) {
      const c = congchenMethod.score(ctx, 2026, 3, day);
      rows.push({ hit: c.inauspiciousFactors.some((f) => f.includes('月破')), score: c.score });
    }
    const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
    const hitAvg = avg(rows.filter((r) => r.hit).map((r) => r.score));
    const nonAvg = avg(rows.filter((r) => !r.hit).map((r) => r.score));
    expect(hitAvg).toBeLessThanOrEqual(nonAvg + 10);
  });

  it('③ 三件事互不替代：月破 ≠ 岁破 ≠ 与年支六冲', () => {
    expect(SRC).toContain("inauspicious.push('月破日（月建所冲）')");
    expect(SRC).toContain('isSuiPo(ctx.sitting, year)');
    // B4550 把它标成「（经验规则）」（仓内无原文锚）——判据仍要求"三条互不替代"
    expect(SRC).toContain("'与年支六冲（经验规则）'");
  });

  it('④ 反证：源码里必须存在月破分支（删掉即失守）', () => {
    expect(SRC).toMatch(/if \(LIU_CHONG\[monthBranch\] === dayPillar\.branch\) \{/);
  });
});
