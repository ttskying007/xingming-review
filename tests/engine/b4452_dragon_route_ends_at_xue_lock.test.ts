/**
 * B4452 —— 龙脉路线**不收尾到穴**（画面"脉断在穴前"）
 *
 * 实测（2026-11-13，真实 API，3 个地块）：`dragonRoute.path` 终点距主穴
 * **1275m / 422m / 649m**，而 `reason` 里写着"距穴 417m"——
 * 根因：`straightenDragonRoute()` 只做"定向 + 去折返"，**不会把路线接到穴位**。
 * 2D/3D 上表现为龙脉在穴前断开，与「太祖→结穴」的叙事不符。
 *
 * 处置：终点距穴 > 1 个 DEM 网格且 ≤3km ⇒ **补上穴位点**；> 3km 不强接（只留 `endGapM` 如实说明）。
 *
 * 判据：
 *  ① 源码：补接逻辑存在，且阈值是「>网格 且 ≤3000m」；
 *  ② `DragonRouteInfo` 透出 `endGapM` / `endGapFilled`（可核对"补了多少"）；
 *  ③ 真机证据（存在时）：`endGapFilled` 时 `path` 末点与穴的偏差 ≤1 格；
 *  ④ **反证**：若阈值改成 0（永补接），>3km 的远穴也会被硬接出一条长直线（判据有边界）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const TYPES = fs.readFileSync('src/engine/fengshui/types.ts', 'utf8');

describe('B4452 路线收尾到穴', () => {
  it('① 补接逻辑与阈值', () => {
    expect(IDX).toContain('const endGapM = lastPt ? Math.round(');
    expect(IDX).toContain('const endGapFilled = endGapM > cellM && endGapM <= 3000;');
    expect(IDX).toContain('if (endGapFilled) routePath.push([pt.coordinates[0], pt.coordinates[1]]);');
  });

  it('② 类型透出 endGapM / endGapFilled', () => {
    expect(TYPES).toContain('endGapM?: number;');
    expect(TYPES).toContain('endGapFilled?: boolean;');
    expect(IDX).toContain('endGapM,');
    expect(IDX).toContain('endGapFilled,');
  });

  it('③ 真机证据（存在时）：补接后末点≈穴', () => {
    const f = 'docs/evidence/_tmp_b4452_route_end_gap.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(Array.isArray(d.rows)).toBe(true);
    for (const r of d.rows) {
      if (r.endGapFilled) expect(r.endDistanceM).toBeLessThanOrEqual(40);
      else expect(r.endGapM).toBeGreaterThan(3000);
    }
  });

  it('④ 反证：阈值若为 0 则远穴也被硬接（当前实现有上界）', () => {
    expect(IDX).not.toContain('endGapFilled = endGapM > cellM;');
    expect(IDX).toContain('endGapM <= 3000');
  });
});
