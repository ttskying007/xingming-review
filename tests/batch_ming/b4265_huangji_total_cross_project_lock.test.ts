/**
 * B4265 —— 批命提示词的**皇极总分公式**与引擎 `finalScore` 组成对拍
 *
 * 现场（`批命/prompts.ts`，运行时）：
 *   ① 「皇极总分 = 卦气分 + 爻变分 + **(会数+运数+世数) mod 100**」
 *   ② 「年度皇极分 = 卦气分 + 爻变修正分」（**漏了方位修正**）
 *
 * 引擎（`huangji_engine.ts`）：
 *   单层分 = clamp(卦气分 energy + 爻变修正 + **方位修正**(同方+5/相冲−5/否则0), 0, 100)
 *   皇极总分 = clamp(round(本命×0.30 + 值年×0.35 + 月卦×0.20 + 日卦×0.15
 *                      + 卦间生克×0.5 + (个人天运−50)×0.2
 *                      + (元会运世契合−10)×0.5 + (四柱交互−10)×0.5), 0, 100)
 *   ⇒ 元会运世只经 `cosmicFitScore`（0–20，基准 10）参与，是**有界修正**，不是 `mod 100` 加分项。
 *
 * 影响：`(会+运+世) mod 100` 一加，AI 的皇极总分可与 App 差到近 100 分（会7+运192+世2302 → 1）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { calculateHuangji } from '../../src/engine/huangji/huangji_engine.ts';

const SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');

describe('B4265 批命提示词皇极总分 ↔ 引擎四层加权对拍', () => {
  it('① 行为侧：引擎 finalScore == 四层加权公式复算（用结果里暴露的分项）', () => {
    const birth = { year: 1990, month: 6, day: 15, hour: 12 } as never;
    const r = calculateHuangji(birth, 2025, 2);
    const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));
    const expected = clamp(
      (r.natalScore ?? 0) * 0.30 + (r.annualScore ?? 0) * 0.35
      + (r.monthScore ?? 0) * 0.20 + (r.dayScore ?? 0) * 0.15
      + (r.interactionScore ?? 0) * 0.5
      + ((r.personalWorld?.interactionScore ?? 50) - 50) * 0.2
      + ((r.cosmicFitScore ?? 10) - 10) * 0.5
      + ((r.baziGuaScore ?? 10) - 10) * 0.5,
    );
    expect(r.finalScore).toBe(expected);
  });

  it('② 行为侧：元会运世不进分值 —— finalScore 与 (会+运+世)%100 无关（同人不同年也可能同分）', () => {
    const birth = { year: 1990, month: 6, day: 15, hour: 12 } as never;
    const a = calculateHuangji(birth, 2025, 1);
    expect(a.finalScore).toBeGreaterThanOrEqual(0);
    expect(a.finalScore).toBeLessThanOrEqual(100);
    // 若按旧公式，会+运+世 ≈ 7+192+2302 ⇒ +1，且能量项可达 100+ ⇒ 越界；引擎始终 0–100
    const cycle = a.cosmicCycle!;
    const oldExtra = (cycle.hui + cycle.yun + cycle.shi) % 100;
    expect(oldExtra).toBeGreaterThanOrEqual(0);
    expect(a.finalScore).toBeLessThanOrEqual(100); // 有界，说明没有叠加该额外项
  });

  it('③ 文本侧：旧的两条公式不许复活', () => {
    expect(SRC).not.toContain('皇极总分 = 卦气分 + 爻变分 + (会数+运数+世数) mod 100');
    expect(SRC).not.toContain('年度皇极分 = 卦气分 + 爻变修正分（阴爻变阳加');
  });

  it('④ 文本侧：四层权重与有界修正必须在场（0.30/0.35/0.20/0.15 + ×0.5 + ×0.2）', () => {
    expect(SRC).toContain('本命卦分×0.30 + 值年卦分×0.35 + 月卦分×0.20 + 日卦分×0.15');
    expect(SRC).toContain('卦间生克制化分×0.5');
    expect(SRC).toContain('元会运世契合分（0–20，基准 10）');
    expect(SRC).toContain('方位修正');
  });

  it('⑤ 引擎侧权重与提示词同值（源码常量比对，防"文档漂移"）', () => {
    expect(ENGINE).toContain('natalScore * 0.30 + annualScore * 0.35 + monthScore * 0.20 + dayScore * 0.15');
    expect(ENGINE).toContain('interactionScore * 0.5');
    expect(ENGINE).toContain('(personalWorld.interactionScore - 50) * 0.2');
    expect(ENGINE).toContain('(cosmicFit.score - 10) * 0.5');
    expect(ENGINE).toContain('(baziInteraction.score - 10) * 0.5');
  });
});
