/**
 * B3863 — 阴宅点穴「坐向五行/三元龙」：兜底值不许让对比变成通过
 *
 * 同 B3861 的形态，但落在**阴宅点穴的朝向优选因子**（P0 域）：
 * ```ts
 * const sw = MOUNTAIN_WUXING[s] || '土';  const fw = MOUNTAIN_WUXING[f] || '土';
 * if (sw === fw) relation = '比和';        // 两侧都缺失 ⇒ 恒等 ⇒ 「比和」
 * const sy = SANYUAN_LONG[s] || '人元龙'; const fy = SANYUAN_LONG[f] || '人元龙';
 * if (sy === fy) scoreAdjustment += 5;     // 两侧都缺失 ⇒ +5（缺数据被算成加分项）
 * ```
 * 现在：任一侧解析失败 ⇒ `relation='未知'`、`yuanResolved=false`，评分**不加不减**且写明"无法判定"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateFacingWuxing } from '../../src/engine/fengshui/yin/point_selection';
import { degreeToMountain } from '../../src/engine/fengshui/yin/terrain';
import { FALLBACK_CMP_BASELINE_EXPECTED, FALLBACK_CMP_BASELINE_SOURCE } from '../fixtures/fallback_cmp_baseline';

const SRC = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');

/** 造一个"永远解析不出山名"的映射（模拟上游传错/空值） */
const badMountain = () => '不存在山';

describe('B3863 坐向五行/三元龙 未知态', () => {
  it('锁1：合法坐向 → 有明确 relation，且 resolved 全为 true', () => {
    const v = validateFacingWuxing(180, degreeToMountain); // 向午、坐子
    expect(v.wuxingResolved).toBe(true);
    expect(v.yuanResolved).toBe(true);
    expect(['相生', '相克', '比和']).toContain(v.relation);
  });

  it('锁2（事故回归）：山名解析失败 ⇒ relation=未知、不作"同属元龙 +5"', () => {
    const v = validateFacingWuxing(180, badMountain);
    expect(v.wuxingResolved).toBe(false);
    expect(v.yuanResolved).toBe(false);
    expect(v.relation).toBe('未知');       // 不是「比和」
    expect(v.isSameYuan).toBe(false);      // 不是「同属」
    expect(v.isChuGua).toBe(false);        // 也不判「出卦」
    expect(v.scoreAdjustment).toBe(0);     // 不加不减（旧实现会 +5）
    expect(v.notes).toContain('无法判定');
    expect(v.notes).not.toContain('三元龙同属');
  });

  it('锁3：主流程（点穴评分里那一份）同样有 resolved 标记，且未解析分支先于出卦分支', () => {
    expect(SRC).toContain('const wuxingResolved = !!sittingWuxingRaw && !!facingWuxingRaw;');
    expect(SRC).toContain('const yuanResolved = !!sittingYuanRaw && !!facingYuanRaw;');
    const i = SRC.indexOf('if (!yuanResolved) {');
    const j = SRC.indexOf('} else if (isChuGua) {', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i); // 顺序：无法判定 → 出卦 → 同属
  });

  it('锁4：棘轮已清零（B3868 起基线 0），不许回升', () => {
    const gate = fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8');
    expect(gate).toContain(FALLBACK_CMP_BASELINE_SOURCE);
  });
});
