/**
 * B5633 —— 用户要求「2D / 卫星 / 3D / 3D 卫星 四视图都要有这些要素；2D 没有就把数据加进来」。
 *
 * 本批做了三件事：
 *  ① **四视图覆盖矩阵**（`scripts/audit_yin_fourview_coverage.mjs`，30 要素 × 5 视图，带棘轮基线）；
 *  ② **数据面补两处硬 bug**：
 *     - `traceAncestors`：主脉骨架只有 5 点时窗口写死 5 ⇒ 起伏点循环一次都不进 ⇒ 祖山链恒空；
 *       且路径第 0 点就是穴位端时只反向走 1 点 ⇒ 降级推断也进不去（现在按"哪边剩的点多"选方向）；
 *     - `findTableMountain`：`round(50/227)=0 / round(300/227)=1`，循环 `s += 2` 只取 0 ⇒ 粗网格下**永远找不到案山**；
 *  ③ **分辨率门槛写进报告**：>60m/格 时明确提示"案山/朝山/乐山/鬼山/禽星/祖山链 分辨不出，请缩范围或切高清"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { traceAncestors } from '../../src/engine/fengshui/yin/dragon_vein_trace.ts';
import { findTableMountain } from '../../src/engine/fengshui/yin/mountain_method.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

function syntheticDEM(opts: { size?: number; res?: number; bump?: { col: number; row: number; h: number } } = {}): DEMGrid {
  const size = opts.size ?? 100;
  const data = new Float32Array(size * size);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) data[r * size + c] = 500 - r * 2 - c * 2;
  }
  if (opts.bump) {
    const { col, row, h } = opts.bump;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const c = col + dc, r = row + dr;
        if (c < 0 || r < 0 || c >= size || r >= size) continue;
        const w = 1 - Math.hypot(dr, dc) / 3;
        if (w > 0) data[r * size + c] += h * w;
      }
    }
  }
  return {
    width: size, height: size, data,
    bbox: [109.0, 34.0, 109.05, 34.05],
    resolution: opts.res ?? 30,
    metadata: { source: 'synthetic' },
  } as unknown as DEMGrid;
}

describe('B5633 四视图要素覆盖 / 数据面补齐', () => {
  it('① 四视图矩阵：30 要素 × 5 视图，无"生产了没人读"，棘轮基线不新增缺口', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_yin_fourview_coverage.mjs', '--json'], { encoding: 'utf8' });
    const j = JSON.parse(out) as {
      matrix: Array<{ feature: string; views: Record<string, boolean> }>;
      gaps: { unread: string[]; missingDragon: string[]; missing2d: string[]; emptyViews: string[] };
    };
    expect(j.matrix.length).toBeGreaterThanOrEqual(25);
    expect(Object.keys(j.matrix[0].views).length).toBe(5);
    expect(j.gaps.unread).toEqual([]);            // 幽灵字段
    expect(j.gaps.emptyViews).toEqual([]);        // 空视图
    // 棘轮：缺口数不许比基线多（基线写死在脚本里，补齐时要同步删）
    expect(j.gaps.missingDragon.length).toBeLessThanOrEqual(3);
    expect(j.gaps.missing2d.length).toBeLessThanOrEqual(7);
    // 关键要素必须在 2D 与 3D 寻龙都有
    for (const f of ['龙脉', '祖山链(祖山/少祖/父母山)', '案山', '朝山', '明堂', '四象', '过峡', '禽星/曜星']) {
      const row = j.matrix.find((r) => r.feature === f);
      expect(row, `矩阵缺要素 ${f}`).toBeTruthy();
      expect(row!.views['2d'], `${f} 2D 未消费`).toBe(true);
      expect(row!.views.dragon, `${f} 3D 寻龙未消费`).toBe(true);
    }
    const gate = () => execFileSync(process.execPath, ['scripts/audit_yin_fourview_coverage.mjs', '--gate'], { encoding: 'utf8' });
    expect(gate).not.toThrow();
  });

  it('② 祖山链：路径只有 5 点、且第 0 点就是穴位端时也必须非空（原先恒空）', () => {
    const dem = syntheticDEM({ res: 30 });
    const dLat = 0.00027, dLng = 0.00032;
    const farToXue = [0, 1, 2, 3, 4].map((i) => [34 + (4 - i) * dLat, 109 + (4 - i) * dLng] as [number, number]);
    const xue = farToXue[farToXue.length - 1];
    const forward = traceAncestors(dem, farToXue, xue);
    const reversed = traceAncestors(dem, [...farToXue].reverse(), xue);   // 穴位端在第 0 点
    expect(forward.length).toBe(3);
    expect(reversed.length, 'reversed=true 时仍应非空').toBe(3);
    expect(reversed.map((a) => a.type)).toEqual(['少祖山', '父山', '祖山']);
    // 距离必须单调递增（从近穴到远）
    const ds = reversed.map((a) => a.distance);
    expect(ds[0]).toBeLessThan(ds[1]);
    expect(ds[1]).toBeLessThan(ds[2]);
  });

  it('③ 案山：粗网格（227m/格）下搜索区间不许塌成 0 格', () => {
    // 穴位在 (50,50)，前方（南，facing=180）2 格处有一个 +20m 的小丘
    const dem = syntheticDEM({ res: 227, bump: { col: 50, row: 52, h: 25 } });
    const [cc] = [50];
    const coord = (() => {
      const [minLng, minLat, , maxLat] = dem.bbox;
      const lat = maxLat - (50 / (dem.height - 1)) * (maxLat - minLat);
      const lng = minLng + (cc / (dem.width - 1)) * (dem.bbox[2] - minLng);
      return [lat, lng] as [number, number];
    })();
    const found = findTableMountain(dem, coord, 180);
    expect(found, '粗网格下案山应能找到前方 2 格的小丘').toBeTruthy();
    expect(found!.distance).toBeGreaterThan(0);
  });

  it('④ 分辨率门槛进报告（>60m 必须明确提示，不静默）', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toMatch(/dem\.resolution > 60/);
    expect(s).toContain('案山/朝山/乐山/鬼山/禽星/祖山链');
  });

  it('⑤ 3D 寻龙消费剥换（bohuan）——矩阵里 3D 列不许再是空的', () => {
    const e = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(e).toContain('B5633');
    expect(e).toContain("deepMarkSubGroup('剥换'");
    expect(e).toContain('deep_marks:剥换');
    expect(e).toContain('bohuanDrawn');
  });
});
