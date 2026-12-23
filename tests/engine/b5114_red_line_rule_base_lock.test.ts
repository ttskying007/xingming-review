/**
 * B5114 —— **红线 1/2/3 的「数据级」判据**（此前只有代码级/关键词级）
 *
 * AGENTS §十一：
 *  1. **禁止脚本生成 `verified_original` 规则** —— 所有 `verified_original && canScore` 必须经人工严谨校勘；
 *  2. 规则必须真实：含古籍原文、规范化文本、结构化触发条件，**不得用 `"conditionSchema": "true"` 混淆**；
 *  3. 伪规则归类：临时辅助规则统一 `sourceVerification: "developer_note"` + `canScore: false`。
 *
 * 现状（2026-11-26 实测 `RULE_BASE`）：618 条 ｜ `verified_original` **1** 条（有 `originalText`、canScore）｜
 * `conditionSchema === "true"` **0** ｜ `developer_note` 17 条、canScore 全 **false**。
 * ⇒ 三条红线**在数据上是成立的**，但**没有一条锁直接断言这三件事**（既有锁只散在各模块层面）。
 *
 * 本锁就是这三条，外加一条**棘轮**：`verified_original` 数量上限 5。
 * 红线 1 的字面意思是「**禁止脚本生成**」—— 一旦有人批量铸标签，数量会瞬间变化；
 * 上限 5 让“手工校勘 1 条”与“脚本生成 50 条”在闸门上可分。
 */
import { describe, it, expect } from 'vitest';
import { RULE_BASE } from '../../src/engine/rule_base.ts';

const ALL = RULE_BASE as unknown as {
  ruleId?: string;
  originalText?: string;
  conditionSchema?: unknown;
  sourceVerification?: string;
  canScore?: boolean;
}[];

/** 红线 1 的棘轮：`verified_original` 条数上限（抬高必须写清哪几条、谁校勘的） */
const VERIFIED_ORIGINAL_CEILING = 5;

describe('B5114 规则库三条红线（数据级）', () => {
  it('① 红线 1：`verified_original && canScore` 必须带非空 `originalText`', () => {
    const bad = ALL.filter(
      (r) => r.sourceVerification === 'verified_original' && r.canScore === true && !String(r.originalText ?? '').trim(),
    );
    expect(bad.map((r) => r.ruleId), `这些条声称“原文校勘”却没有原文`).toEqual([]);
  });

  it('①b 棘轮：`verified_original` 条数 ≤ 5（批量铸标签会立刻被看见）', () => {
    const cnt = ALL.filter((r) => r.sourceVerification === 'verified_original').length;
    expect(cnt, `verified_original ${cnt} 条 > 上限 ${VERIFIED_ORIGINAL_CEILING}：红线 1 禁止脚本批量生成，抬高上限要写明依据`)
      .toBeLessThanOrEqual(VERIFIED_ORIGINAL_CEILING);
  });

  it('② 红线 2：`conditionSchema` 不许是字符串 "true"（含带引号形态）', () => {
    const bad = ALL.filter((r) => {
      const v = r.conditionSchema;
      if (typeof v === 'string') {
        const t = v.trim();
        return t === 'true' || t === '"true"';
      }
      return false;
    });
    expect(bad.map((r) => r.ruleId), 'conditionSchema 用 "true" 混淆 = 等于没写触发条件').toEqual([]);
  });

  it('③ 红线 3：`developer_note` ⇒ `canScore === false`', () => {
    const bad = ALL.filter((r) => r.sourceVerification === 'developer_note' && r.canScore !== false);
    expect(bad.map((r) => r.ruleId), '临时辅助规则不许参与评分').toEqual([]);
  });

  it('④ 反证：不是靠“把所有规则降级”通过的 —— 库里仍有可评分规则，也仍有 verified_original', () => {
    expect(ALL.length).toBeGreaterThan(100);
    expect(ALL.filter((r) => r.canScore === true).length).toBeGreaterThan(100);
    expect(ALL.filter((r) => r.sourceVerification === 'verified_original').length).toBeGreaterThanOrEqual(1);
    // 且 developer_note 这一档确实存在（不是把所有 developer_note 删掉来“通过”红线 3）
    expect(ALL.filter((r) => r.sourceVerification === 'developer_note').length).toBeGreaterThanOrEqual(1);
  });
});
