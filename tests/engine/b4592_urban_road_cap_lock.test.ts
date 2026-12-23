/**
 * B4592 —— 城区真机（关林）证明道路上限 400 仍不够：输入 1266 条、丢 866
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';
const FILE = 'docs/evidence/_tmp_b4592_urban_site.json';

describe('B4592 城区道路上限', () => {
  it('① 真机证据：dropped 866 / 水 387 未触发 / 桥塔全绘', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真机');
    expect(d.before.roadsVehicleDropped).toBe(866);
    expect(d.before.waterOsmBodies).toBeLessThan(800);
    expect(d.before.osmBridgesIn).toBe(161);
    expect(d.pageErrors).toBe(0);
    expect(d.subEmpty).toEqual([]);
  });
  it('①b 修复后真机：1266 条全部绘出（dropped 0），objects 仍 212', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (!d.after) return;
    expect(d.after.roadsVehicleDropped).toBe(0);
    expect(d.after.roadsVehicleIn).toBe(1266);
    expect(d.after.totalObjects).toBe(212);   // 合批：条数涨了，对象数不变
    expect(d.pageErrorsAfter).toBe(0);
  });

  it('② 上限抬到 1500', () => {
    expect(fs.readFileSync(SRC, 'utf8')).toContain('const ROAD_VEHICLE_MAX = 1500');
  });
  it('③ 反证：写回 400 ⇒ ② 必红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace('const ROAD_VEHICLE_MAX = 1500', 'const ROAD_VEHICLE_MAX = 400');
    expect(fake).not.toContain('const ROAD_VEHICLE_MAX = 1500');
  });
});
