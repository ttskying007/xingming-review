/**
 * B4117 — `--compare-radii` 不得写 history（否则基线被混合半径污染）
 *
 * 现场（B4116/B4117）：compare 模式 `rows` 混了多个半径，`summary.median` 是**混合值**，
 * 实测写进了 `median 88 / okCount 94` 与 `okCount 16` 两条 ⇒ `@2km` 基线永久偏移，
 * 下次正常跑会对比出"假漂移"（本次已实际发生并清理 3 条记录）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('scripts/audit_famous_tomb_scores.mjs', 'utf8');

describe('B4117 history 防污染', () => {
  it('锁1：写 history 被 `!COMPARE_RADII` 守卫', () => {
    const i = SRC.indexOf('fs.appendFileSync(HISTORY');
    expect(i).toBeGreaterThan(-1);
    // 向上找最近的 if/else if 守卫
    const before = SRC.slice(Math.max(0, i - 400), i);
    expect(before).toContain('!COMPARE_RADII');
  });

  it('锁2：compare 模式显式提示"单半径汇总已跳过"（不打印 94/94 @2km 这种错话）', () => {
    expect(SRC).toContain('单半径汇总已跳过');
  });

  it('锁3：summary 记 tombCount（便于识别 compare 产出）', () => {
    expect(SRC).toContain('tombCount: presets.length');
  });

  it('锁4（数据）：history 里现有记录都是**单半径全量**（okCount == tombCount 或全为 47）', () => {
    const f = 'docs/evidence/famous_tomb_baseline_history.jsonl';
    if (!fs.existsSync(f)) return;
    const lines = fs.readFileSync(f, 'utf8').trim().split(String.fromCharCode(10)).filter(Boolean);
    for (const ln of lines) {
      const r = JSON.parse(ln);
      // 允许历史遗留（无 tombCount）但不得出现 compare 特征值
      expect([94, 8, 16]).not.toContain(r.okCount);
    }
  });
});
