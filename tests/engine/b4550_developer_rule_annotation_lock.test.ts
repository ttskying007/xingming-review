/**
 * B4550 —— 「与年支六冲 −10 / 六害 −8」是**无原文锚的经验规则**，就地标注（不改分）
 *
 * 依据：仓内岁神条目（`zr_xj_010` 岁破 / `zr_xj_011` 月破 / `zr_xj_014` 太岁）都只讲**方位**（坐向/修造之方），
 * 没有"日辰与年支六冲/六害即忌"这一层 ⇒ 这两条属实现者经验规则（红线 4：须标注，不得冒充古籍）。
 *
 * 判据：①源码带「经验规则」字样与注释块；②文案里出现「（经验规则）」让用户可见其性质；
 * ③**不改分**：仍为 −10 / −8（本批只标注）；④反证：不许出现"六冲（协纪）"这类伪引注。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/date_selection/congchen.ts', 'utf8');

describe('B4550 经验规则标注', () => {
  it('① 注释块说明"无原文锚/developer rule"', () => {
    expect(SRC).toContain('无原文锚');
    expect(SRC).toMatch(/developer rule/);
    expect(SRC).toContain('B4550');
  });

  it('② 用户可见文案标注（经验规则）', () => {
    expect(SRC).toContain("与年支六冲（经验规则）");
    expect(SRC).toContain("与年支六害（经验规则）");
  });

  it('③ 分数未变（本批只标注，不改判）', () => {
    expect(SRC).toContain('score -= 10');
    expect(SRC).toContain('score -= 8');
  });

  it('④ 反证：不许把这些写成古籍条文（无伪引注）', () => {
    // 只看**代码行**（注释里引用 zr_xj 说明"古籍只讲方位"是允许的）
    const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').split(String.fromCharCode(10))
      .filter((l) => !l.trim().startsWith('//')).join(String.fromCharCode(10));
    expect(code).not.toContain('zr_xj');
    // 且两条文案都必须带「经验规则」
    expect(code).toContain('与年支六冲（经验规则）');
    expect(code).toContain('与年支六害（经验规则）');
  });
});
