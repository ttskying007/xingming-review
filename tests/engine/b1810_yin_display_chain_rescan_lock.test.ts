/**
 * B1810（三百六十四）阴宅显示链孤儿键复扫审计锁
 * 背景：B933 首扫正则 `details\.` 存在缺口——未覆盖
 *   ①可选链 `details?.key` ②`(x as any).key` 间接消费 ③注释性引用。
 * 本轮修正口径复扫：write 侧 32 键 vs read 侧 69 键 → 8 候选逐键验证全部「已实现」，无真孤儿。
 * 锁定各键消费点源码位置，防止回退删除。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';

const read = (p: string) => readFileSync(p, 'utf8');

describe('B1810 阴宅显示链复扫', () => {
  it('luMaGuiRen：useYinDerived 经 as any 消费 details 值', () => {
    const src = read('src/components/panels/yin/useYinDerived.ts');
    expect(src).toContain(')?.luMaGuiRen || (activePoint as any)?.luMaGuiRen');
  });

  it('mountainLayers：useYinDerived 消费 activePoint/details 双源', () => {
    const src = read('src/components/panels/yin/useYinDerived.ts');
    expect(src).toContain('(activePoint as any)?.mountainLayers || (mainResult?.details as any)?.mountainLayers');
  });

  it('sittingFacing + facingMountainName：YinResultsPanel 坐向行显示', () => {
    const src = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(src).toContain('String((mainResult?.details as any).sittingFacing)');
    expect(src).toContain('String((mainResult?.details as any).facingMountainName)');
  });

  it('terrainSkeleton：YinResultsPanel + PDF 导出双消费', () => {
    expect(read('src/components/panels/yin/YinResultsPanel.tsx')).toContain(')?.terrainSkeleton as TerrainSkeletonSummary');
    expect(read('src/utils/fengshui_pdf_export.ts')).toContain("?.terrainSkeleton as {");
  });

  it('xueStarShape：引擎 manual_merge 合并覆盖并派生消费（UI 经 overrides store 编辑）', () => {
    const src = read('src/engine/fengshui/yin/manual_merge.ts');
    expect(src).toContain('details.xueStarShape = { star: String(overrides.xueStarShape.value), manual: true }');
    expect(src).toContain('asDict(details.xueStarShape)?.star');
  });

  it('manualOverrides：引擎镜像记录 + 报告链 fsSection + UI 徽标直读 store', () => {
    expect(read('src/engine/fengshui/yin/manual_merge.ts')).toContain('details.manualOverrides = keys;');
    // B5387：引擎把 manualOverrides 放在 details 顶层（不是 overrides 子对象）
    expect(read('src/utils/report_section_content.ts')).toContain("fsPick(ctx.data, 'manualOverrides')");
    expect(read('src/utils/report_section_content.ts')).toContain('手动干预记录');
    const panel = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(panel).toContain('manualOverrideKeys');
    expect(panel).toContain('已手动修正');
  });

  it('waterGate：details.waterGate 为注释性引用（幽灵键），等价数据经 details.waterGateInfo 全链显示', () => {
    const idx = read('src/engine/fengshui/yin/index.ts');
    expect(idx).toContain('waterGateInfo: bestPoints[0]?.features?.waterExit');
    const derived = read('src/components/panels/yin/useYinDerived.ts');
    expect(derived).toContain('details?.waterGateInfo');
    const scene = read('src/components/panels/yin/useCesiumScene.ts');
    expect(scene).toContain('waterGateData');
  });

  it('方法论锁：可选链/间接消费两种形式在本轮口径下可被捕获（防正则回退）', () => {
    const derived = read('src/components/panels/yin/useYinDerived.ts');
    expect(derived).toMatch(/details\?\.[a-zA-Z_]+/); // 可选链形式存在且须被扫描口径覆盖
    const panel = read('src/components/panels/yin/YinResultsPanel.tsx');
    expect(panel).toMatch(/as any\)\??\.[a-zA-Z_]+/); // as any 间接形式存在且须被逐键验证
  });
});
