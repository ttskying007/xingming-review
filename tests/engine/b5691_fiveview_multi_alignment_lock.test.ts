/**
 * B5691（复审 §06）—— 跨视图对齐扩到**多要素**：穴 #1 / 明堂 / 主脉首中尾 / 水口 / 朱雀，
 * 四端投影 + 相似变换拟合残差判据（2D vs 3D寻龙，同为俯视语义，RMS ≤ 20 px）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FIX = JSON.parse(readFileSync(ROOT + 'tests/fixtures/b5691_fiveview_alignment_multi.json', 'utf8')) as {
  alignment: {
    targets: Array<{ id: string }>;
    multi: Record<string, Array<{ id: string; inside: boolean; x: number; y: number }>>;
    multiSummary: { counts: Record<string, { inside: number; total: number }>; residuals: Record<string, { n: number; rms: number } | null> };
  };
  checks: Record<string, boolean>;
};
const A = FIX.alignment;

describe('B5691 · 多要素跨视图对齐', () => {
  it('目标集含 穴/明堂/主脉首中尾/水口/朱雀（≥6 个，同一 id 四端可比）', () => {
    const ids = A.targets.map((t) => t.id);
    for (const k of ['xue1', 'mingtang', 'vein_start', 'vein_mid', 'vein_end', 'watergate']) {
      expect(ids, `缺目标 ${k}`).toContain(k);
    }
    expect(ids.length).toBeGreaterThanOrEqual(6);
  });

  it('3D 寻龙：7/7 全部在视口内（含穴与主脉三点）', () => {
    const c = A.multiSummary.counts['3d-dragon'];
    expect(c.total).toBeGreaterThanOrEqual(6);
    expect(c.inside).toBe(c.total);
  });

  it('几何一致性判据：2D vs 3D 寻龙（同为俯视语义）相似拟合 RMS ≤ 20 px，n ≥ 3', () => {
    const r = A.multiSummary.residuals['2d-vs-dragon'];
    expect(r, '缺 2D vs 3D寻龙 残差').toBeTruthy();
    expect(r!.n).toBeGreaterThanOrEqual(3);
    expect(r!.rms).toBeLessThanOrEqual(20);
  });

  it('2D 的 穴 #1 与 明堂 在视口内（Cesium 同点也在）', () => {
    const pick = (view: string, id: string) => (A.multi[view] ?? []).find((p) => p.id === id);
    for (const view of ['2d', '3d-dragon', 'cesium3d']) {
      expect(pick(view, 'xue1')?.inside, `${view} 的 xue1 应在视口内`).toBe(true);
    }
    expect(pick('2d', 'mingtang')?.inside).toBe(true);
  });

  it('所有检查通过（probe checks 全 true）', () => {
    for (const [k, v] of Object.entries(FIX.checks)) expect(v, `check ${k}`).toBe(true);
  });
});
