import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useLayerDisplayStore } from '../../src/stores/layerDisplayStore.ts';

/**
 * B3314 — 结果面板 × 要素清单「互斥展开」根治重叠锁
 *
 * 背景：B3313 证明单点左移不可行（1600 宽下 380+256+顶栏工具条无法并列，
 * 左移后顶栏压住面板 228px）。本轮改设计：两浮层**互斥**——
 *  - 要素清单默认收起（右上角小 chip「要素清单 共N」，位于工具栏下方、结果面板左侧）；
 *  - 展开清单 → 结果面板自动收起为 36px chip（并左移 272px 避开清单）；
 *  - 展开结果面板 → 清单自动收起。
 * 实机几何（1600×950）三态重叠均 0：默认/清单展开/结果恢复。
 */

const read = (p: string) => readFileSync(join(__dirname, p), 'utf-8');

describe('B3314 浮层互斥', () => {
  it('锁1：store 默认收起 + setter', () => {
    const st = useLayerDisplayStore.getState();
    expect(st.veinListOpen).toBe(false);
    st.setVeinListOpen(true);
    expect(useLayerDisplayStore.getState().veinListOpen).toBe(true);
    st.setVeinListOpen(false);
  });

  it('锁2：面板互斥联动（清单展开→结果收起；结果展开→清单收起）', () => {
    const src = read('../../src/components/panels/FengshuiYinPanel.tsx');
    expect(src).toContain("if (veinListOpen && showResults) setShowResults(false);");
    expect(src).toContain('if (v) setVeinListOpen(false);');
    expect(src).toContain('setShowResults={openResults}');
  });

  it('锁3：清单收起 chip 定位避让（工具栏下方、结果面板左侧）', () => {
    const src = read('../../src/components/panels/yin/VeinListPanel.tsx');
    expect(src).toContain('const veinListOpen = useLayerDisplayStore((s) => s.veinListOpen);');
    expect(src).toContain('const collapsed = !veinListOpen;');
    expect(src).toContain('absolute top-24 right-[516px] z-[1100]');
  });

  it('锁4：结果面板清单展开时左移 272px（OverlaySlot.offsetRight）', () => {
    const layout = read('../../src/components/panels/shared/OverlayLayout.tsx');
    expect(layout).toContain('offsetRight?: number;');
    expect(layout).toContain('...(offsetRight != null ? { right: offsetRight } : {}),');
    const results = read('../../src/components/panels/yin/YinResultsPanel.tsx');
    expect(results).toContain('offsetRight={veinListOpen ? 272 : 12}');
    // 收起态按钮可辨识（此前只有图标，用户无法得知可恢复）
    expect(results).toContain("title={showResults ? '收起寻龙结果' : '展开寻龙结果（将收起要素清单）'}");
    expect(results).toContain("aria-label={showResults ? '收起寻龙结果' : '展开寻龙结果'}");
  });
});
