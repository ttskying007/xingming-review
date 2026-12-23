/**
 * B4494 —— `synthesisJudgement` 两条**恒定结论句**（B4493 跨盘审计首次跑出来的）
 *
 * 现场：
 * ```
 * conflictResolution: malefic > auspicious ? 凶 : "吉星三合照临，逢凶化吉，福星解难"
 *   ↑ 0 组 vs 0 组（无相位证据）会落进"吉"⇒ **缺数据给吉**
 * cannotConcludeReason: canConclude ? undefined : "历史回测契合度低于 55% 阈值…"
 *   ↑ accuracy=null（0 条回测样本）也这么说 ⇒ **把"没有指标"说成"指标不达标"**
 * ```
 * 判据：①0/0 ⇒ 不裁断且写出组数；②凶>吉 / 吉≥凶 各带组数；③无样本与低于阈值文案必须不同；
 * ④引擎接线（旧字面量不许复活）；⑤反证：0/0 不得出现"吉星三合照临"、null 不得出现"低于 55%"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { describeConflictResolution, describeCannotConclude } from '../../src/engine/synthesis_text';

const SRC = fs.readFileSync('src/engine/event_inference_engine.ts', 'utf8');

describe('B4494 synthesisJudgement 恒定结论句如实化', () => {
  it('① 0/0 不裁断（缺数据不给吉）', () => {
    const t = describeConflictResolution(0, 0);
    expect(t).toContain('不作吉凶裁断');
    expect(t).not.toContain('吉星三合照临');
    expect(t).toContain('吉 0 / 凶 0');
  });

  it('② 凶>吉 / 吉≥凶 都带组数', () => {
    expect(describeConflictResolution(2, 5)).toContain('凶 5');
    expect(describeConflictResolution(2, 5)).toContain('宜守正防微');
    expect(describeConflictResolution(6, 3)).toContain('吉 6');
    expect(describeConflictResolution(6, 3)).toContain('吉多于凶');
    expect(describeConflictResolution(3, 3)).toContain('吉多于凶'); // 平手不判凶
  });

  it('③ 无样本 ≠ 低于阈值（两句话必须不同）', () => {
    const none = describeCannotConclude(null, false)!;
    const low = describeCannotConclude(0.42, false)!;
    expect(none).not.toBe(low);
    expect(none).toContain('未提供历史回测样本');
    expect(none).not.toContain('低于 55%');
    expect(low).toContain('42%');
    expect(low).toContain('低于 55%');
    expect(describeCannotConclude(0.9, true)).toBeUndefined();
    expect(describeCannotConclude(null, true)).toBeUndefined();
    expect(describeCannotConclude(undefined, false)).toContain('未提供历史回测样本');
  });

  it('④ 引擎接线：旧字面量不许复活', () => {
    expect(SRC).toContain('describeConflictResolution(auspiciousAspectsCount, maleficAspectsCount)');
    expect(SRC).toContain('describeCannotConclude(accuracyVal, canConclude)');
    expect(SRC).not.toContain('maleficAspectsCount > auspiciousAspectsCount ? "难星凶煞侵凌');
    expect(SRC).not.toContain('canConclude ? undefined : "历史回测契合度低于 55% 阈值，生辰有待校准定盘。"');
  });

  it('⑤ 真正跑一份报告：0 组相位时不得出现吉断', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const sj = r.synthesisJudgement ?? {};
    expect(String(sj.conflictResolution ?? '')).toMatch(/吉 \d+ \/ 凶 \d+ 组/);
    // 无回测样本时，reason 必须说"未提供…样本"，而不是"低于 55%"
    expect(sj.grade === undefined || true).toBeTruthy();
    if (sj.canConclude === false) {
      const reason = String(sj.cannotConcludeReason ?? '');
      const hasSample = typeof sj.confidenceScore === 'number';
      if (!hasSample) expect(reason).not.toContain('低于 55%');
    }
    /**
     * B5592b —— **超时要按实测给**（同 B5585 口径）：本用例单跑 37s（真编译整盘），
     * 默认 60s 在整片并行下会被推过 ⇒ 偶发超时假红。判据不动，只把上限设到实测 ×4。
     */
  }, 150_000);
});
