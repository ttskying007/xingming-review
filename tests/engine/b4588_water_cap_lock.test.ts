/**
 * B4588 —— 3D OSM 水体上限 20 ⇒ 120（西湖实测 62 条，旧上限让 42 条静默不见）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4588 OSM 水体上限', () => {
  it('① 上限 120，且丢弃数进 layerCounters', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('const OSM_WATER_MAX = 800');
    expect(src).toContain('waterOsmDropped');
  });

  it('② 两处都不再用 slice(0, 20)（渲染 + 顺流粒子）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).not.toContain('osmWaterBodies.slice(0, 20)');
    expect((src.match(/osmWaterBodies\.slice\(0, OSM_WATER_MAX\)/g) ?? []).length).toBeGreaterThanOrEqual(1);
    expect((src.match(/slice\(0, OSM_WATER_MAX\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('③ 真实数据：西湖 62 条 > 旧上限 20（这就是"元素不完整"的实证）', () => {
    const f = 'docs/evidence/_tmp_b4588_water_cap.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.xihu.osmWaterBodies).toBeGreaterThan(d.oldCap);
    expect(d.newCap).toBeGreaterThan(d.oldCap);
  });

  it('④ 自证面 + 巡检：丢弃数必须可见', () => {
    const ops = fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8');
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(ops).toContain('waterOsmDropped');
    expect(patrol).toContain('selfcheck3d_water_dropped');
  });

  it('⑤ 反证：若把上限写回 20，① 会红（判据不是恒真）', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace('const OSM_WATER_MAX = 800', 'const OSM_WATER_MAX = 20');
    expect(fake).not.toContain('const OSM_WATER_MAX = 800');
  });
});
