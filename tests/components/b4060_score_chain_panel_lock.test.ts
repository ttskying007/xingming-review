/**
 * B4060 — 面板必须显示「加权 X → 硬否决压至 Y」
 *
 * 投影坑第 4 次（B4058）之后，`details.bestPoints` 已有 `rawWeightedScore` / `scoreExplanation`，
 * 但三面矩阵里 **panel 面没有读者**（只有导出 PDF 用了）——
 * 用户在界面看到 `score 40` 与五维分项（龙 99 / 砂 47 …）冲突时，仍然无从解释。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const UI = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4060 面板评分链路可见', () => {
  it('锁1：硬否决块里显示「加权 → 压至」（B4063 起改走纯函数 formatScoreChain）', () => {
    // 能力不变：面板仍显示链路；实现改为调用纯函数（文案逻辑可单测，见 b4063）
    expect(UI).toContain("import { formatScoreChain } from './score_chain_text';");
    expect(UI).toContain('formatScoreChain(bp?.rawWeightedScore, bp?.score)');
  });

  it('锁2（防"永远显示"）：条件收敛到纯函数内（相等即 null）', () => {
    const fn = fs.readFileSync('src/components/panels/yin/score_chain_text.ts', 'utf8');
    expect(fn).toContain('Math.round(rawWeightedScore) === Math.round(score)');
    expect(fn).toContain('return null');
  });

  it('锁3：留痕（写明这是投影坑第 4 次之后补的面板侧读者）', () => {
    expect(UI).toContain('B4060');
  });
});
