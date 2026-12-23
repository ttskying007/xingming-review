/**
 * B5672（复审 §03）—— 两处"注释与实现相反 / 语义未写清"：
 *  · 紫微闰月：实际优先级 = 显式字段 > 模式配置 > split（旧注释写反了）；
 *  · 皇极月卦：是「目标年 × 出生月日时」的投影，不是任意流月卦（targetYear 不参与序号）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ZW = readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');
const HJ = readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');

describe('B5672 · 紫微闰月优先级', () => {
  it('注释与实际优先级一致（显式 > 模式 > split）', () => {
    const idx = ZW.indexOf('闰月处理：根据策略调整月数');
    const seg = ZW.slice(idx, idx + 400);
    expect(seg).toContain('显式 `leapMonthStrategy`');
    expect(seg).toContain('`ziweiMode` 的模式配置');
    expect(seg).toContain("缺省 'split'");
    // 反证：旧注释"若指定了 ziweiMode 则优先"必须消失
    expect(ZW).not.toContain('若指定了 ziweiMode，则优先使用模式配置的闰月策略');
    // 实现侧仍是字段优先
    expect(ZW).toContain('data.leapMonthStrategy ?? modeConfig.leapMonthStrategy ?? "split"');
  });
});

describe('B5672 · 皇极月卦语义', () => {
  it('明确写"目标年出生月日投影"与"不是任意流月"', () => {
    const idx = HJ.indexOf('function deriveMonthlyHexagram');
    const seg = HJ.slice(Math.max(0, idx - 600), idx + 100);
    expect(seg).toContain('目标年 × 出生月日时');
    expect(seg).toContain('不是**任意流月卦');
    expect(seg).toContain('targetYear 不参与');
  });

  it('参数名 `_targetYear` 表明它不参与序号（防止误用）', () => {
    expect(HJ).toContain('function deriveMonthlyHexagram(birth: BirthData, _targetYear: number, targetMonth: number)');
  });
});
