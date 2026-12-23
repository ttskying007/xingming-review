/**
 * B4344 —— **自动套用 GCJ 偏移被降级为"一键"**（符号未证 ⇒ 风险管理）
 *
 * B4336c 曾默认按 `/api/tiles/datum` 的 dx/dy 自动平移影像。复核数学后**符号存疑**：
 * 瓦片索引已换算到 GCJ 网格，其内容对应的物理范围 ≈ 该 WGS84 瓦片本身 ⇒ 再平移 **+offset 可能变成双倍偏移**。
 * 站点像素判定受阻（取到的是近空白小瓦片，r≈g≈b≈53），**无法证明符号正确**
 * ⇒ 改为：默认**不动**；提供 `GCJ` 按钮由用户目视确认（可 ⟲ 复位）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

describe('B4344 配准偏移默认不自动', () => {
  it('① 不再有"自动套用 datum 偏移"的 effect（`if (satOffsetUserSet) return;` 那段已删）', () => {
    expect(SCENE).not.toContain('if (satOffsetUserSet) return;');
    expect(SCENE).not.toContain('setSatOffsetAuto');
  });

  it('② B4345 迁移：**一键也已移除**（索引换算已对齐 WGS84，加全量 Δ 会偏 ≈490m）', () => {
    expect(SCENE).not.toContain('applyGcjOffset');
    expect(SCENE).not.toContain('setSatelliteOffsetMeters?.(dx, dy)');
  });

  it('③ 反证：手动微调与复位仍在（用户必须能自己救回来）', () => {
    expect(SCENE).toContain('const nudgeSatOffset = useCallback(');
    expect(SCENE).toContain('const resetSatOffset = useCallback(');
  });
});
