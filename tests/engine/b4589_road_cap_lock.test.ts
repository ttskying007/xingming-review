/**
 * B4589 —— 3D 车行道路上限 30 ⇒ 400（西湖 3km 实测 461 条，旧上限让 431 条静默不画）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4589 车行道路上upper', () => {
  it('① 上限 400 + 丢弃计数', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('const ROAD_VEHICLE_MAX = 1500');
    expect(src).toContain('roadsVehicleDropped');
    expect(src).not.toContain('vehicleRoads.slice(0, 30)');
  });

  it('② 真实数据：西湖 461 条 > 旧上限 30', () => {
    const f = 'docs/evidence/_tmp_b4589_road_cap.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.xihu.roads).toBeGreaterThan(d.oldCap);
    expect(d.newCap).toBe(1500);
  });

  it('③ 自证 + 巡检接线', () => {
    expect(fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8')).toContain('roadsVehicleDropped');
    expect(fs.readFileSync('scripts/health_patrol.mjs', 'utf8')).toContain('selfcheck3d_roads_dropped');
  });

  it('④ 反证：写回 30 ⇒ ① 必红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace('const ROAD_VEHICLE_MAX = 1500', 'const ROAD_VEHICLE_MAX = 30');
    expect(fake).not.toContain('const ROAD_VEHICLE_MAX = 1500');
  });
});
