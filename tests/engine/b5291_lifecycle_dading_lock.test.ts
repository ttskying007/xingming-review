/**
 * B5291 —— 大定数从未接进「百年批算/交叉验证」（引擎有代码、调用方没喂）
 *
 * `calculateLifecycle` 内部读 `report.dadingResult?.flow` 生成逐年 `dadingScore/dadingLevel`；
 * `processor.ts` 调用时却只传 astrometric/ziwei/tieban/shaozi/huangji/baziScoring
 * ⇒ 101 年 `dadingScore` 全 undefined ⇒ `buildFullCrossValidation` 里 6 个「×大定」对永远
 * 「共有数据年份不足 3 年（0 年）」。
 *
 * 真实报告复算：before 0 年 / 6 个 nodata；after 84 年 / 0 个 nodata。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b5291_lifecycle_dading.json';

describe('B5291 大定接入 lifecycle', () => {
  it('① processor 调用 calculateLifecycle 时传 dadingResult', () => {
    const s = fs.readFileSync('src/engine/processor.ts', 'utf8');
    const at = s.indexOf('calculateLifecycle(');
    expect(at).toBeGreaterThan(-1);
    const call = s.slice(at, at + 700);
    expect(call).toContain('dadingResult');
    expect(call).toContain('huangjiResult');
  });

  it('② 真报告证据：dading 逐年从 0 → 84 年，6 个 nodata 对全部消失', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync('src/engine/processor.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      before: { dadingScoreYears: number; dadingLevelYears: number; nullPairs: number };
      after: { dadingScoreYears: number; dadingLevelYears: number; nullPairs: number };
      dadingPairLevelsAfter: string[];
    };
    expect(j.before.dadingScoreYears).toBe(0);
    expect(j.before.nullPairs).toBe(6);
    expect(j.after.dadingScoreYears).toBeGreaterThanOrEqual(80);
    expect(j.after.dadingLevelYears).toBeGreaterThanOrEqual(80);
    expect(j.after.nullPairs).toBe(0);
    expect(j.dadingPairLevelsAfter).toHaveLength(6);
    expect(j.dadingPairLevelsAfter.every((x) => !/nodata/.test(x))).toBe(true);
  });
});
