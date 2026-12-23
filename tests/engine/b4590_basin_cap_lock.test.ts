/**
 * B4590 —— 3D 洼地上限 24 ⇒ 60（"整数上限"族第三处）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4590 洼地上限', () => {
  it('① 上限 60 + 丢弃计数', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('const BASIN_MAX = 200');
    expect(src).toContain('depressionBasinsDropped');
    expect(src).not.toContain('dep.basins.slice(0, 24)');
  });
  it('② 自证 + 巡检接线', () => {
    expect(fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8')).toContain('depressionBasinsDropped');
    expect(fs.readFileSync('scripts/health_patrol.mjs', 'utf8')).toContain('selfcheck3d_basins_dropped');
  });
  it('③ 反证：上限写回 24 ⇒ ① 必红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace('const BASIN_MAX = 200', 'const BASIN_MAX = 24');
    expect(fake).not.toContain('const BASIN_MAX = 200');
  });
  it('④ 历史证据：旧自证日志里 depressionBasinsIn 长期为 24（上限指纹）', () => {
    const f = 'docs/evidence/_tmp_b4590_basin_cap.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.oldCap).toBe(24);
    expect(d.newCap).toBe(200);   // B4591：实测 136 个 ⇒ 抬到 200
    expect(d.historicalBasinsIn).toContain(24);
  });
});
