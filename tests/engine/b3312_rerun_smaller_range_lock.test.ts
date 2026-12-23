import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3312 — 「缩小范围并复评」一键动作锁
 *
 * B3309/B3310 给出「粗 DEM → 缩小寻龙范围」的诚实建议，B3311 把有效分辨率前置。
 * 本批把建议变动作：评估卡粗 DEM 警示条内新增按钮「缩小到 5km 范围并复评（≈20m/格）」，
 * 点击后以 2.5km 半宽（=5km 档）原地复评同一穴位。
 *
 * 关键实现点：`setState` 异步 → 必须把新半径作为参数透传本次分析
 * （cacheKey / input.searchRadiusKm / bbox 三角共用同一 `radiusKm`），否则会用旧半径。
 * 注：源码断言一律用正则（文件为 CRLF，避免字面量换行匹配问题）。
 */

const read = (p: string) => readFileSync(join(__dirname, p), 'utf-8');

describe('B3312 一键缩小范围复评', () => {
  it('锁1：startAnalysis 支持半径覆盖并全程使用同一 radiusKm', () => {
    const src = read('../../src/components/panels/yin/useYinAnalysis.ts');
    expect(src).toContain('const startAnalysis = useCallback(async (overrideRadiusKm?: number) => {');
    // B3415：B3384 为防 Button onClick 把事件当半径，先做 number 守卫再取值
    expect(src).toContain("typeof overrideRadiusKm === 'number' && Number.isFinite(overrideRadiusKm)");
    expect(src).toContain('const radiusKm = override ?? searchRadiusKm;');
    // cacheKey 内 radiusKm（不再读 state 值）
    expect(src).toMatch(/lng: selectedPoint\[1\],[\s\S]{0,40}?radiusKm,/);
    // 引擎输入透传 radiusKm
    expect(src).toMatch(/searchRadiusKm:\s*radiusKm,/);
    // bbox 半宽由 radiusKm 推导
    expect(src).toMatch(/const deltaLat = radiusKm \/ 111;/);
    expect(src).toMatch(/const deltaLng = radiusKm \/ \(111 \* cosLat\);/);
    // 防回退：不得再用 state 值直接算本次 bbox
    expect(src).not.toMatch(/const deltaLat = searchRadiusKm \/ 111;/);
  });

  it('锁2：CTA 置于左侧工具栏（结果面板右半被龙脉清单覆盖，按钮不可点）', () => {
    const toolbar = read('../../src/components/panels/yin/YinToolbar.tsx');
    expect(toolbar).toContain('coarseDem?: { resolutionM: number; onRerunSmallerRange: () => void } | null;');
    expect(toolbar).toContain('↺ 缩小到 5km 并复评（当前 {coarseDem.resolutionM}m → ≈20m/格）');
    expect(toolbar).toContain('onClick={coarseDem.onRerunSmallerRange}');
    // 结果面板保留提示，但不再放不可点的按钮
    const results = read('../../src/components/panels/yin/YinResultsPanel.tsx');
    expect(results).toContain('可用左侧「寻龙范围」下方的「缩小到 5km 并复评」按钮执行');
    // B3415：B3389 已把该 CTA 正式接在平洋判据行（死 prop 已接线）；锁意改为「CTA 必须存在且传 2.5」
    expect(results).toContain('onClick={() => onRerunWithRange(2.5)}');
  });

  it('锁3：面板接线——设状态并立即以新半径（2.5km=5km档）触发分析', () => {
    const panel = read('../../src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain('const q = derived.existingXueEvaluation?.dataQuality;');
    expect(panel).toContain('onRerunSmallerRange: () => { setSearchRadiusKm(2.5); void startAnalysis(2.5); }');
  });
});
