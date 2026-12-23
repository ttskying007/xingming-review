/**
 * B4437 —— 交叉校验结论**上屏**（B4436 只挂了 `recommendations`，面板没有专属位）
 *
 * 用户重点：「数据不准时如何交叉校验」——结论必须能一眼看到，而不是埋在长建议里。
 * 面板有两个分支：
 *   · **精简卡**（`demInferred === 0` ⇒ `single-source`，**最常见**）；
 *   · 完整卡（有 DEM 推演 ⇒ `complementary/partial/divergent`）。
 * 两处都必须渲染同一个 `<WaterCrossBlock>`（抽组件复用，避免"只加一处"）。
 *
 * 判据：
 *  ① 组件存在且 `data-testid="yin_water_cross_validation"`；
 *  ② 六态标签与引擎状态一一对应（未知状态回退中性文案，不猜）；
 *  ③ 两处调用（精简 + 完整），且**精简分支在 `!note && demInferred === 0` 的 return 里**；
 *  ④ 显示中位数/一致率/补盲率三项实测数（不是只给一句结论）；
 *  ⑤ **反证**：把组件调用删到 1 处 ⇒ 立刻红（防止"只加完整卡"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4437 交叉校验上屏', () => {
  it('① 组件与 testid 在', () => {
    expect(PANEL).toContain('function WaterCrossBlock(');
    expect(PANEL).toContain('data-testid="yin_water_cross_validation"');
  });

  it('② 六态标签与引擎状态对齐', () => {
    for (const st of ['aligned', 'complementary', 'partial', 'divergent', "'single-source'", 'insufficient']) {
      expect(PANEL, `缺标签 ${st}`).toContain(st);
    }
    expect(PANEL).toContain('CROSS_LABEL[wcv.status] ??');
  });

  it('③ 两处调用：精简卡 + 完整卡（精简卡是最常见形态）', () => {
    const calls = PANEL.match(/<WaterCrossBlock wcv=\{wcv\} \/>/g) ?? [];
    expect(calls.length).toBe(2);
    // 精简分支：`if (!note && (wsb.demInferred ?? 0) === 0)` 的 return 里必须有调用
    const miniIdx = PANEL.indexOf('if (!note && (wsb.demInferred ?? 0) === 0)');
    const firstCall = PANEL.indexOf('<WaterCrossBlock wcv={wcv} />');
    expect(miniIdx).toBeGreaterThan(-1);
    expect(firstCall).toBeGreaterThan(miniIdx);
  });

  it('④ 显示三项实测数（中位/一致率/补盲率）', () => {
    expect(PANEL).toContain('Number.isFinite(Number(wcv.medianNearestM))');
    expect(PANEL).toContain('wcv.agreeRatio');
    expect(PANEL).toContain('wcv.gapShare');
  });

  it('⑤ 反证：删到只剩一处调用即红', () => {
    const one = PANEL.replace(/<WaterCrossBlock wcv=\{wcv\} \/>/, '');
    expect((one.match(/<WaterCrossBlock wcv=\{wcv\} \/>/g) ?? []).length).toBe(1);
  });
});
