/**
 * B4052b — 「路反弓」硬否决要加**贴穴**门槛（与 B4041 修水反弓同一精神）
 *
 * 实测（2026-11-08，杭州西湖 1km）：5/5 候选全被「路反弓」硬否决（raw 66–87 全压到 40），
 * 而逐条看距离：#1 的三条在 **217/217/236m**、#3 在 **154/220/250/285m** —— 全在 150m 外。
 * 形法「反弓水」讲的是**贴穴**之煞；300m 外一条弧就当"不宜立穴"，路网密集区必然 100% 触发。
 *
 * 现判据：最近反弓路 **≤100m** 才硬否决；100–300m 仍按 −30×等级 扣分，但不整盘否掉。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');

describe('B4052 路反弓硬否决门槛', () => {
  it('锁1：用结构化 shaDetected（type=fanbo）判距离，不用 pitfalls 文本正则', () => {
    expect(SRC).toContain("const fanboDists = (p.shaDetected ?? [])");
    expect(SRC).toContain(".filter((s) => s?.type === 'fanbo')");
    // 反证：不许回到"看文本里有没有『道路反弓』"
    expect(SRC).not.toContain("p.pitfalls?.some(t => t.includes('道路反弓'))");
  });

  it('锁2：门槛是 100m（≤100 才硬否）', () => {
    expect(SRC).toContain('Math.min(...fanboDists) <= 100');
  });

  it('锁3：留痕（写明 217m/154m 这些实测距离）', () => {
    expect(SRC).toContain('B4052b');
    expect(SRC).toContain('217/217/236m');
    expect(SRC).toContain('154/220/250/285m');
  });
});

describe('B4058 details.bestPoints 投影清单（第 4 次投影坑）', () => {
  const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

  it('锁1：veto 判据读的字段都必须投影（veto / pitfalls / shaDetected / waterShapes / scoreExplanation / rawWeightedScore）', () => {
    for (const key of ['veto', 'pitfalls', 'shaDetected', 'waterShapes', 'scoreExplanation', 'rawWeightedScore']) {
      expect(IDX).toContain(`waterShapes: (p as { waterShapes: unknown[] }).waterShapes`);
    }
    expect(IDX).toContain('{ veto: (p as { veto?: unknown }).veto }');
    expect(IDX).toContain('{ pitfalls: (p as { pitfalls: string[] }).pitfalls }');
    expect(IDX).toContain('{ shaDetected: (p as { shaDetected: unknown[] }).shaDetected }');
    // B4518b：投影从"整体拷一份"改成"补齐 floor 后再投影"（能力不变：`scoreExplanation` 必须在投影里）
    expect(IDX).toMatch(/return \{ scoreExplanation: cloned \}/);
    expect(IDX).toContain('cloned.floor = { from: exp.final, to: scoreVal');
  });
});
