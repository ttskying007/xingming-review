/**
 * B5662（复审 CAL-01 / 口径统一）—— 两套"回测"必须同语义、同命名：
 *  · `event_backtest_engine`：explanationScore(0..100) + scoreMeaning='rule-explanation'
 *  · `event_inference_engine`：overallExplanationAccuracy(0..1) + explanationScore(0..100) + 同标注
 * 另外：未做独立留验 ⇒ 不得声称"高置信预测"；UI 不得把解释度写成"吻合率/准确率"。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const INFER = read('src/engine/event_inference_engine.ts');
const BACKTEST = read('src/engine/event_backtest_engine.ts');
const VP = read('src/components/panels/VerificationPanel.tsx');
const BAR = read('src/components/report/shared/VerificationBar.tsx');

describe('B5662 · 事件回测语义统一', () => {
  it('两套引擎都输出 explanationScore 0..100 + scoreMeaning', () => {
    for (const src of [INFER, BACKTEST]) {
      expect(src).toContain('explanationScore');
      expect(src).toContain("'rule-explanation'");
    }
    // inference 侧由 0..1 换算 0..100
    expect(INFER).toContain('explanationScore: Math.round(explanationScore01 * 100)');
  });

  it('推理侧明确"未独立留验"，并禁止据此宣称高置信预测', () => {
    expect(INFER).toContain('independentValidation: false');
    expect(INFER).toContain('calibrationFactorMeaning');
    expect(INFER).toContain('const canUseForHighConfidencePrediction = false;');
    // 反证：不得再按解释分>=阈值放开
    expect(INFER).not.toMatch(/canUseForHighConfidencePrediction = explanationScore01 >=/);
  });

  it('文案不再写"回测精准度/准确率"作为结论', () => {
    expect(INFER).not.toContain('回测精准度');
    expect(INFER).toContain('不是准确率');
  });

  it('UI 标签改为「规则解释度（非准确率）」「校准系数（启发式）」', () => {
    expect(VP).toContain('规则解释度（非准确率）');
    expect(VP).toContain('校准系数（启发式）');
    expect(VP).not.toContain('>回测吻合率<');
    expect(BAR).toContain('不是准确率');
  });
});
