/**
 * B3384：手动选点分析崩溃修复锁（寻龙点穴按钮把 MouseEvent 当 overrideRadiusKm）
 *
 * 实机复现（Playwright · 开封/西安 城市下拉 + 地图点选 + 点「寻龙点穴」）：
 *   TypeError: radiusKm.toFixed is not a function
 *     at buildYinAnalysisCacheKey ← buildYinClientCacheKey ← startAnalysis
 * 根因：`<Button onClick={onStartAnalysis}>` 直接绑 `startAnalysis(overrideRadiusKm?)`，
 *   React 把点击事件作为第一个实参传入 → radiusKm=Event → 缓存键 toFixed 抛错 →
 *   分析中断（后续 bbox 为 NaN，Leaflet 再抛 Invalid LatLng）。
 *   历史名墓路径走 `startAnalysisRef.current()` 无实参，故长期未暴露。
 *
 * 修复三层：①按钮改箭头函数调用；②startAnalysis 入参守卫；③缓存键数值化兜底。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildYinAnalysisCacheKey } from '../../src/utils/cache_service';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B3384 手动选点分析事件守卫', () => {
  it('锁1：按钮不再裸绑 startAnalysis（必须箭头函数包裹）', () => {
    const panel = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain('onStartAnalysis={() => { void startAnalysis(); }}');
    expect(panel).not.toContain('onStartAnalysis={startAnalysis}');
  });

  it('锁2：startAnalysis 入参守卫（非 number 一律视为未传）', () => {
    const hook = read('src/components/panels/yin/useYinAnalysis.ts');
    expect(hook).toContain("typeof overrideRadiusKm === 'number' && Number.isFinite(overrideRadiusKm)");
    expect(hook).toContain('const radiusKm = override ?? searchRadiusKm;');
  });

  it('锁3：缓存键对字符串/对象半径不抛错，且与数值版一致', () => {
    const base = { lat: 34.8, lng: 114.3, gridSize: 'standard' };
    const numeric = buildYinAnalysisCacheKey({ ...base, radiusKm: 10 });
    const str = buildYinAnalysisCacheKey({ ...base, radiusKm: '10' as unknown as number });
    expect(str).toBe(numeric);
    // 事件/undefined 兜底为 10km，不影响其它维度
    const junk = buildYinAnalysisCacheKey({ ...base, radiusKm: { type: 'click' } as unknown as number });
    expect(junk).toBe(numeric);
    expect(junk).toContain(':34.8000:114.3000:10.0:');
  });
});
