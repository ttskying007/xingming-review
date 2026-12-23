/**
 * B1582 点穴过滤统计透出（诚实展示）+ 不依赖 OSM 要素实机复访锚
 *
 * 背景（B1582 实机轮，playwright 明祖陵平原场景）：
 *  - 不依赖 OSM 的五要素 UI 锚全部在场：气场/龙气/水系/道路/风 title 按钮、
 *    DEM 水文兑底提示、风场流线图例（与 B1576 锁一致仍绿）。
 *  - 发现显示遗漏（要素⑥）：generateXueCandidates 的候选过滤统计
 *    （「剔除距龙脉 ≥2 格候选 N 个」「仅存在合成参考脉跳过硬剔除」）此前仅进
 *    logger，前端不可见——与源码注释「供报告展示排除原因」不符。
 *    且 candidateCount 在 YinResultsPanel 解构后从未渲染。
 *  - 本批修复：引擎导出 getLastXueFilterStats()（含 synthSkip 标志），
 *    details.xueFilterStats 透传，面板「穴位列表」卡顶部渲染 🔍 统计摘要行。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (p: string) => readFileSync(resolve(__dirname, '../..', p), 'utf-8');

describe('B1582 点穴过滤统计诚实展示链锚', () => {
  it('锁1 引擎：XueFilterStats 导出 + synthSkip 双路径写入（真实脉剔除/合成脉跳过）', () => {
    const src = read('src/engine/fengshui/yin/point_selection.ts');
    expect(src).toContain('export interface XueFilterStats');
    expect(src).toContain('export function getLastXueFilterStats');
    expect(src).toContain('export function resetLastXueFilterStats');
    // 合成脉跳过路径：synthSkip: true（B1579 分支）
    expect(src).toMatch(/synthSkip:\s*true/);
    // 真实脉剔除路径：synthSkip: false
    expect(src).toMatch(/synthSkip:\s*false/);
    expect(src).toContain('lastXueFilterStats = {');
  });

  it('锁2 透传：details.xueFilterStats 由 getLastXueFilterStats() 写入（index.ts）', () => {
    /**
     * B4470 迁移（**锁能力不锁字面量**）：B4459 给这个字段加了 `evaluated` / `cappedFrom`
     * （范围过大时候选被等间隔抽稀，必须让用户看见"600 个是从 3011 里抽的"），
     * 原字面量 `xueFilterStats: getLastXueFilterStats()` 不再存在。
     * 判据改为**结构提取**：取出 `xueFilterStats:` 那一段，断言它①仍读 `getLastXueFilterStats()`；
     * ②带着"抽稀前/后"两个自证字段；③`cappedFrom` 仅在真的抽稀时出现（条件展开）。
     */
    const src = read('src/engine/fengshui/yin/index.ts');
    const i = src.indexOf('xueFilterStats:');
    expect(i, 'index.ts 必须有 xueFilterStats 透传').toBeGreaterThanOrEqual(0);
    const block = src.slice(i, i + 700);
    expect(block).toContain('getLastXueFilterStats()');
    expect(block).toContain('evaluated: candidates.length');
    expect(block).toContain('cappedFrom: candidateCap.total');
    expect(block).toMatch(/candidateCap\.capped \?/);
    // 单一调用点：generateXueCandidates 调用后到 details 组装间无覆盖风险
    expect(src).toContain('const candidatesGenerated = generateXueCandidates(');
  });

  it('锁3 面板：候选过滤摘要行渲染（含合成脉跳过文案）+ candidateCount 链路接通', () => {
    const derived = read('src/components/panels/yin/useYinDerived.ts');
    expect(derived).toContain('xueFilterStats');
    const panel = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(panel).toContain('xue-filter-stats');
    expect(panel).toContain('合成脉兑底跳过邻近剔除');
    expect(panel).toContain('剔除远脉');
  });
});
