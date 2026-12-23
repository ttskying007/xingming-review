import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildExistingXueIssues } from '../../src/engine/fengshui/yin/xue_evaluation.ts';

/**
 * B3307 — 评估模式问题清单去重锁
 *
 * 实机复检（2026-10-20，Playwright 秦始皇陵 34.38170,109.27850 朝向 188°/187°）：
 * 评估卡「问题（2）」两行同文——`point_selection.evaluateXuePoint` 对「向不合龙」
 * 同时写入 `shaDetected`（结构化）与 `pitfalls`（文本「名：描述」），
 * `xue_evaluation` 旧实装两路全收 → 同一问题重复两行。
 *
 * 修复：`buildExistingXueIssues()` 以结构化描述为基准跳过同文 pitfall，并去重相同 pitfall 文本。
 * 修复后实机：问题（1），仅保留结构化条目（含 severity/direction）。
 */

const DESC =
  '朝向与来龙不合（偏差86°，理想朝向100°）：龙自280°方入首，穴向与之相背则气不接，据《青囊奥语》"认金龙"之旨';

const sha = [{
  type: 'xiangbuhe' as const,
  name: '向不合龙',
  severity: 'high' as const,
  direction: 100,
  description: DESC,
}];

describe('B3307 评估问题清单去重', () => {
  it('锁1：结构化 + 同文 pitfall（名：描述）→ 只保留结构化一条', () => {
    const issues = buildExistingXueIssues(sha as never, [`向不合龙：${DESC}`]);
    expect(issues).toHaveLength(1);
    expect(issues[0].kind).toBe('sha');
    expect(issues[0].name).toBe('向不合龙');
    expect(issues[0].severity).toBe('high');
    expect(issues[0].direction).toBe(100);
    expect(issues[0].description).toBe(DESC);
  });

  it('锁2：不同文 pitfall 保留（评审判据提示仍在，不误删）', () => {
    const issues = buildExistingXueIssues(sha as never, [
      `向不合龙：${DESC}`,
      '穴位贴合度偏低：贴脉阈值外 2.4km',
    ]);
    expect(issues).toHaveLength(2);
    expect(issues[1].kind).toBe('pitfall');
    expect(issues[1].name).toBe('评审判据提示');
    expect(issues[1].description).toContain('穴位贴合度偏低');
  });

  it('锁3：重复 pitfall 文本去重（引擎两段式重跑可能重复追加）', () => {
    const issues = buildExistingXueIssues([], ['同一条提示', '同一条提示']);
    expect(issues).toHaveLength(1);
  });

  it('锁4：无冲煞时 pitfall 原样输出（kind/name 契约不变）', () => {
    const issues = buildExistingXueIssues([], ['左砂低陷']);
    expect(issues).toEqual([{ kind: 'pitfall', name: '评审判据提示', description: '左砂低陷' }]);
  });

  it('锁5：接线锚——evaluateExistingXue 走统一构建器（无旧内联双路映射）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/xue_evaluation.ts'), 'utf-8');
    expect(src).toContain('buildExistingXueIssues(');
    // 旧实装的内联映射特征不再出现（防回退）
    expect(src).not.toContain("kind: 'pitfall' as const,\n      name: '评审判据提示',\n      description: t,");
    // 纯注记/展示层修复：不动评分
    expect(src).toContain('totalScore');
  });
});
