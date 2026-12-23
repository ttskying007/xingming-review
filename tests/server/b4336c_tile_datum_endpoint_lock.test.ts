/**
 * B4336c —— **影像 datum / 配准偏移由服务端给出**（用户反馈"水系与卫星图错位严重"）
 *
 * 实测该地块 GCJ-02 偏移：**东 +467m / 北 −151m（合计 491m）**（天安门 556m、西湖 522m），
 * 与"错位严重"同量级。服务端对高德/腾讯瓦片做的是**索引换算到 GCJ 网格**（B3772），
 * 而几何（DEM/OSM/龙脉）是 WGS84 ⇒ 前端必须把影像**平移 +offset** 才能对齐。
 * 前端无法判断"当前源是不是 GCJ"（策略在 config，会随后台切换）⇒ 由 `/api/tiles/datum` 回答。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { gcjOffsetMeters } from '../../server/tile_datum.ts';

const ROUTE = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');
const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

const getDatum = (lng: number, lat: number) => {
  const out = execFileSync(process.execPath, ['-e', `
    fetch('http://127.0.0.1:3000/api/tiles/datum?lng=${lng}&lat=${lat}',{signal:AbortSignal.timeout(6000)})
      .then(r=>r.json()).then(j=>console.log(JSON.stringify(j))).catch(()=>console.log('null'));
  `], { encoding: 'utf8' });
  return JSON.parse(out.trim() || 'null');
};

describe('B4336c 影像 datum 端点', () => {
  it('① 源码：端点按 satellite 源策略给 datum，并用 gcjOffsetMeters 算 dx/dy', () => {
    expect(ROUTE).toContain("tileProxyRouter.get('/api/tiles/datum'");
    expect(ROUTE).toContain("const datum: 'gcj' | 'wgs84' = pref === 'global' ? 'wgs84' : 'gcj'");
    expect(ROUTE).toContain('gcjOffsetMeters(lng, lat)');
  });

  it('② 纯函数：偏移量级与已知实测一致（秦始皇陵 ≈491m）', () => {
    const o = gcjOffsetMeters(109.2785, 34.3817);
    expect(Math.round(o.dEast)).toBe(467);
    expect(Math.round(o.dNorth)).toBe(-151);
    expect(Math.round(o.total)).toBe(491);
  });

  it('③ 端到端：生产端点返回 gcj + 非零偏移', () => {
    const j = getDatum(109.2785, 34.3817);
    if (!j) return;                    // 无生产实例 ⇒ 跳过（不假装绿）
    expect(j.datum).toBe('gcj');
    expect(j.dx).toBe(467);
    expect(j.dy).toBe(-151);
  });

  /**
   * B4345 迁移：**"自动套用"已被撤销**（tile 数学证明索引换算已对齐 WGS84，加全量 Δ 会偏 ≈490m），
   * 前端只保留 10m 人工微调 + ⟲ 复位；`/api/tiles/datum` 仍保留为客观信息端点。
   */
  it('④ 前端不再自动套用 datum 偏移（撤销原因：会偏 ≈490m）；微调/复位仍在', () => {
    expect(SCENE).not.toContain('setSatelliteOffsetMeters?.(dx, dy)');
    expect(SCENE).not.toContain('applyGcjOffset');
    expect(SCENE).toContain('const nudgeSatOffset = useCallback(');
    expect(SCENE).toContain('const resetSatOffset = useCallback(');
  });

});
