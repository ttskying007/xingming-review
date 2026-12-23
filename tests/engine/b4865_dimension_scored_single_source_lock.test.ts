import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { isDimensionScored, CONSUMED_YIN_DIMENSIONS, CONSUMED_YANG_DIMENSIONS, applyPassageEvidenceToScores, calculateYangAdjustment } from '../../src/engine/fengshui/passage_rule_engine';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

/**
 * B4865 —— 维度消费矩阵的**镜像缺陷**：阴宅侧把不参与计分的 `overall` 也显示成 +N
 *
 * 完整矩阵（两侧互补，**每条 dimension 只在一半场景生效**）：
 * | dimension | 阴宅 | 阳宅 |
 * |---|---|---|
 * | dragon / sand / water / xue / facing | ✅ | ❌ |
 * | overall | ❌ | ✅ |
 *
 * B4864 只修了阳宅侧（`overall` 以外的 2925 条标「引据」）；
 * 本批修镜像：阴宅侧 `applicableTo` 含 yin 的 `overall` 条文 **662 条**，
 * `applyPassageEvidenceToScores` 用 `if (dim in adjustedScores)` ⇒ 跳过 `overall`
 * ⇒ 这些条文对阴宅总分**零影响**，而面板同样显示红/绿 `+N`。
 *
 * 并把"某维度在某场景是否计分"收敛成 `isDimensionScored()` 单一真源
 * （B4864 曾在阳宅面板里硬编码 `ev.dimension === 'overall'`）。
 */

const YIN_PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
const YANG_PANEL = fs.readFileSync('src/components/panels/yang/YangResultsPanel.tsx', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/passage_rule_engine.ts', 'utf8');

describe('B4865 维度消费矩阵单一真源', () => {
  it('① 矩阵：阴宅五维 / 阳宅 overall，且**互不重叠**', () => {
    expect([...CONSUMED_YIN_DIMENSIONS].sort()).toEqual(['dragon', 'facing', 'sand', 'water', 'xue']);
    expect([...CONSUMED_YANG_DIMENSIONS]).toEqual(['overall']);
    for (const d of CONSUMED_YIN_DIMENSIONS) expect(isDimensionScored(d, 'yang'), `${d} 不该在阳宅计分`).toBe(false);
    expect(isDimensionScored('overall', 'yin'), 'overall 不该在阴宅计分').toBe(false);
    expect(isDimensionScored('overall', 'yang')).toBe(true);
  });

  it('② **行为**：引擎与矩阵一致（阴宅跳过 overall / 阳宅只累 overall）', () => {
    const scores = { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 };
    const ev = (dimension: string, scoreDelta: number) => ({ dimension, scoreDelta } as never);
    const r = applyPassageEvidenceToScores(scores, [ev('water', 5), ev('overall', 99)]);
    expect(r.adjustedScores.water).toBe(65);
    expect(r.netAdjustment).toBe(5);                       // overall 不计
    expect(calculateYangAdjustment([ev('water', 5), ev('overall', 5)])).toBe(5); // 镜像
  });

  it('③ 两个面板都走真源（不许再各自硬编码维度判断）', () => {
    for (const [name, src] of [['yin', YIN_PANEL], ['yang', YANG_PANEL]] as const) {
      expect(src, `${name} 未 import 真源`).toContain('isDimensionScored');
      expect(src, `${name} 仍在硬编码 overall 判断`).not.toContain("ev.dimension === 'overall' ? (");
    }
    expect(YIN_PANEL).toContain('data-testid="yin_passage_evidence_ref"');
    expect(YANG_PANEL).toContain('data-testid="yang_passage_evidence_ref"');
  });

  it('④ **反证**：两种面板都必须保留"计分维度仍显示分数"的分支', () => {
    expect(YIN_PANEL).toContain("{isDimensionScored(ev.dimension, 'yin') ? (");
    expect(YANG_PANEL).toContain("{isDimensionScored(ev.dimension, 'yang') ? (");
    for (const src of [YIN_PANEL, YANG_PANEL]) {
      expect(src).toContain("{ev.scoreDelta > 0 ? '+' : ''}{ev.scoreDelta}");
    }
  });

  it('⑤ 实数核对：阴宅侧 overall 条文 662 条（不是边缘情况）', () => {
    const all = getAllPassages();
    const yinOverall = all.filter((p) => p.rule?.applicableTo?.includes('yin') && p.rule?.dimension === 'overall');
    expect(yinOverall.length).toBeGreaterThan(500);
    // 反证：这些条文同时都有 yang（所以"完全不生效"的条文是 0，只是阴宅侧不生效）
    const bothSides = yinOverall.filter((p) => p.rule?.applicableTo?.includes('yang'));
    expect(bothSides.length).toBe(yinOverall.length);
  });

  it('⑥ 源码：`applyPassageEvidenceToScores` 仍是 `dim in scores`（矩阵的事实来源）', () => {
    const idx = ENGINE.indexOf('export function applyPassageEvidenceToScores');
    const body = ENGINE.slice(idx, idx + 500);
    expect(body).toContain('if (dim in adjustedScores)');
  });
});
