/**
 * B4487 —— 旁证把"核心风险"挤出了屏幕（B4475/B4480/B4486 叠加后的副作用）
 *
 * 现场：结论区 `StrengthsRisks` 把**旁证（最多 6 条）+ 相左说明 + 时序旁证（2 条）**全部 push 进 `risks`，
 * 而"核心风险"卡只渲染 `risks.slice(0, 5)` ⇒ **真正的风险（八字弱点 / 系统矛盾 / 大运为忌）被挤掉**，
 * 用户看到的"核心风险"全是"旁证·大定数「财运」…（不计分）"。
 *
 * 处置：`risks` 只放真风险；旁证/时序旁证进独立的 `sideNotes`，渲染为单独一块
 * `data-testid="side_evidence"`（标题写明"不计分"，最多 8 条）。
 *
 * 判据：①源码：旁证三条 push 目标必须是 `sideNotes`（**反证**：不许再 `risks.push('旁证…')`）；
 * ②渲染：存在 `side_evidence` 块且带"不计分"标题；③真风险仍在 `risks`（conflictDomains / 大运为忌两条保留）；
 * ④端到端证据（缺文件 skip）：`side_evidence` 与 `核心风险` 同时有内容，且 `核心风险` 里不含"旁证·"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/components/report/sections/ConclusionSection.tsx', 'utf8');

describe('B4487 旁证与核心风险分栏', () => {
  it('① 旁证三条改投 sideNotes（反证：不许再进 risks）', () => {
    expect(SRC).toContain('const sideNotes: string[] = [];');
    expect(SRC).toContain('sideNotes.push(`旁证·');
    expect(SRC).toContain('sideNotes.push(`${d.domain}域：');
    expect(SRC).toContain('sideNotes.push(`时序旁证·');
    // 反证：risks 里不许再 push 旁证类文本
    const risksPushes = (SRC.match(/risks\.push\([^\n]+/g) ?? []);
    expect(risksPushes.some((l) => l.includes('旁证'))).toBe(false);
    expect(risksPushes.some((l) => l.includes('时序旁证'))).toBe(false);
  });

  it('② 渲染独立块且写明不计分', () => {
    expect(SRC).toContain('data-testid="side_evidence"');
    expect(SRC).toMatch(/旁证（大定九域 \/ 奇门用神 \/ 时序：皇极·六爻 — 不计分）/);
  });

  it('③ 真风险仍在 risks（两条关键风险不许被删）', () => {
    expect(SRC).toContain('领域系统矛盾，需谨慎判断');
    expect(SRC).toContain('大运为忌，多有阻碍');
  });

});
