/**
 * B2563 锁：紫微格局救应/影响领域 UI 出口补齐（⑥缺口·第 7 轮差集扫描）
 *
 * ⑥数据完整性（差集扫描第 7 轮·紫微 patterns 族）：
 *   DetectedPattern.rescued/rescueInfo（《斗数宣微》破格救应：rescueName/
 *   rescuedStars/rescueEffect，ziwei_patterns.ts L2011 填充）与
 *   affectedDomains（格局影响领域）引擎产、UI 零消费：
 *   - B2464 紫微面板只映射 name/level/broken/breakReason/interpretation；
 *   - 导出报告 ZiweiQizhengSection 只显示 救/破 icon + breakReason 截断 20 字。
 *   修复：B2464 evidence 组装补救应详情（救应名+救应星曜+效果）与应事领域。
 *
 * 同轮定性（诚实登记）：ZiweiPattern/PatternCondition/PatternRescue 为静态规则
 * 定义类型非输出数据，不适用显示缺口。
 *
 * 锁：①引擎填充存续；②UI 消费+B2563 锚；③导出侧救应通道存续。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2563 格局救应 UI 出口锁', () => {
  it('引擎填充存续：rescueInfo 填充与 PatternRescueResult 结构不回退', () => {
    const eng = read('src/engine/ziwei/ziwei_patterns.ts');
    expect(eng).toContain('result.rescueInfo = rescueResult;');
    expect(eng).toContain('rescueName: string');
    expect(eng).toContain('rescueEffect: string');
  });

  it('UI 消费在位：救应详情+应事领域+B2563 锚', () => {
    const ui = read('src/components/panels/ZiweiPanel.tsx');
    expect(ui).toContain('d.rescued && d.rescueInfo');
    expect(ui).toContain('rescueInfo.rescueName');
    expect(ui).toContain('rescueInfo.rescuedStars');
    expect(ui).toContain('d.affectedDomains');
    expect(ui).toContain('应事：');
    expect((ui.match(/B2563/g) || []).length).toBeGreaterThanOrEqual(2);
  });

  it('导出侧救应通道存续：ZiweiQizhengSection 救/破 icon 不回退', () => {
    const exp = read('src/components/report/sections/ZiweiQizhengSection.tsx');
    expect(exp).toContain("p.broken ? (p.rescued ? '救' : '破') : '成'");
  });
});
