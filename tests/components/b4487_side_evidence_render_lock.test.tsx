// @vitest-environment jsdom
/**
 * B4487 —— 旁证把"核心风险"挤出了屏幕（B4475/B4480/B4486 叠加的副作用）
 *
 * 现场：`StrengthsRisks` 把旁证（≤6 条）+ 相左说明 + 时序旁证（2 条）全 push 进 `risks`，
 * 而"核心风险"卡只渲染 `risks.slice(0, 5)` ⇒ **真风险（八字弱点/系统矛盾/大运为忌）被挤掉**，
 * 用户看到的"核心风险"全是"旁证·大定数「财运」…（不计分）"。
 *
 * 处置：`risks` 只放真风险；旁证/时序旁证进 `sideNotes` → 独立块 `data-testid="side_evidence"`。
 *
 * 本锁用 **jsdom 渲染真实组件**（不是只扫源码）：构造一份含旁证/时序旁证的报告，
 * 断言①"核心风险"卡里没有"旁证·"；②存在 side_evidence 且含"不计分"与旁证文本；
 * ③真风险（系统矛盾）确实出现在"核心风险"里。④**反证**：源码里 `risks.push` 不许含"旁证"。
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import fs from 'node:fs';
import ConclusionSection from '../../src/components/report/sections/ConclusionSection';

const SRC = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');

const report = {
  meta: { securityDisclaimer: 'x' },
  comprehensiveBaziReport: {
    dayMaster: { strengths: ['身强可任财官'], weaknesses: ['印星偏弱，思虑多'] },
  },
  baziScoring: { dayunDetails: [{ dayunGanZhi: '甲子', yongshenMatch: '忌' }] },
  crossSystemReport: {
    overallAgreement: 0.7,
    strongestDomain: '事业',
    weakestDomain: '健康',
    summary: 's',
    domains: [
      {
        domain: '财运', agreement: 'conflict',
        secondaryEvidence: [{ system: '大定数', sourceDomain: '财运', level: 'mid', basis: ['财帛平稳'], scoring: 'not-scored' }],
        advisoryConsensus: { agreement: 'weak', fiveSystem: 'conflict', secondaryVote: { ji: 0, ping: 1, xiong: 0 }, relation: 'contradicted', note: '旁证与五系方向相左 ⇒ 标签由 conflict 降为 conflict（仅提示，不改分）', advisory: true },
      },
      { domain: '健康', agreement: 'conflict' },
    ],
    temporalEvidence: [{ system: '皇极', verdict: '值年卦「同人」——整体时序参考，不对应具体领域', basis: ['卦五行「金」'], scope: 'temporal-only', scoring: 'not-scored' }],
    tiebanBaziCrossRef: { summary: 'x' },
  },
} as never;

describe('B4487 旁证与核心风险分栏（渲染级）', () => {
  it('① 核心风险卡里不含"旁证·"；③ 真风险仍在', () => {
    render(<ConclusionSection report={report} crossValidation={(report as never as { crossSystemReport: never }).crossSystemReport} />);
    const riskCard = screen.getByText('核心风险').closest('div')!.parentElement!;
    const riskText = (riskCard.textContent || '').replace(/\s+/g, ' ');
    expect(riskText).not.toContain('旁证·');
    expect(riskText).toContain('领域系统矛盾');
    expect(riskText).toContain('大运为忌');
  });

  it('② 独立块存在且写明"不计分"，包含旁证与时序旁证', () => {
    render(<ConclusionSection report={report} crossValidation={(report as never as { crossSystemReport: never }).crossSystemReport} />);
    const side = screen.getByTestId('side_evidence');
    const t = (side.textContent || '').replace(/\s+/g, ' ');
    expect(t).toContain('不计分');
    expect(t).toContain('旁证·大定数「财运」');
    expect(t).toContain('时序旁证·皇极');
  });

  it('④ 反证：源码里 risks.push 不许含"旁证"', () => {
    const pushes = SRC.match(/risks\.push\([^\n]+/g) ?? [];
    expect(pushes.length).toBeGreaterThan(0);
    expect(pushes.some((l) => l.includes('旁证'))).toBe(false);
  });
});
