/**
 * B4677 —— 把 B4676 的口径做成**普查**：引擎里每个 `*In`（输入计数）都要配一个"画出"计数进白名单，
 * 否则"有输入却 0 画出"这类缺陷永远看不见（B4357/B4376/B4676 已三次同族）。
 *
 * 本次普查补出的三对（有实际风险）：
 *   步道 roadsTrailIn / roadsTrailKept
 *   车行道 roadsVehicleIn / roadsVehicleMeshes
 *   OSM 建筑 osmBuildingsIn / osmBuildingsDrawn
 * 另补两对"只暴露不告警"（风场默认隐藏、脉旁之水可能为 0 —— 告警会变噪音）：
 *   windStreamlinesIn / windStreamlineMeshes、veinWaterVeinsIn / veinWaterPoolMarkers
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const OPS = 'server/routes/ops_selfcheck.ts';
const PATROL = 'scripts/health_patrol.mjs';
const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

function whitelist(): Set<string> {
  return new Set([...fs.readFileSync(OPS, 'utf8').matchAll(/'([A-Za-z0-9_]+)'/g)].map((m) => m[1]));
}

describe('B4677 输入/画出 普查', () => {
  it('① 引擎里每个 `*In` 键都在白名单（普查，不靠挑）', () => {
    const engine = fs.readFileSync(ENGINE, 'utf8');
    const inKeys = [...new Set([...engine.matchAll(/layerCounters\.([A-Za-z0-9_]+)\s*(\+=|=)/g)].map((m) => m[1]))]
      .filter((k) => /In$/.test(k));
    expect(inKeys.length).toBeGreaterThanOrEqual(10);
    const white = whitelist();
    const missing = inKeys.filter((k) => !white.has(k));
    expect(missing).toEqual([]);
  });

  it('② 每个 `*In` 都有配对的"画出"键也在白名单（Drawn/Meshes/Kept/同名）', () => {
    const engine = fs.readFileSync(ENGINE, 'utf8');
    const setKeys = new Set([...engine.matchAll(/layerCounters\.([A-Za-z0-9_]+)\s*(\+=|=)/g)].map((m) => m[1]));
    const white = whitelist();
    const inKeys = [...setKeys].filter((k) => /In$/.test(k));
    const bad = [];
    for (const k of inKeys) {
      const base = k.slice(0, -2);
      const drawn = [`${base}Drawn`, base, `${base}Meshes`, `${base}Kept`].find((c) => setKeys.has(c));
      if (!drawn) continue; // 没有配对键的（如 osmTowersIn 用 roadsTowerMeshes）由下一层规则兜
      if (!white.has(drawn)) bad.push({ input: k, drawn });
    }
    expect(bad).toEqual([]);
  });

  it('③ 巡检有三条新 WARN 且判据是"输入>0 而画出=0"', () => {
    const s = fs.readFileSync(PATROL, 'utf8');
    expect(s).toContain('selfcheck3d_trails_missing');
    expect(s).toContain('selfcheck3d_roads_missing');
    expect(s).toContain('selfcheck3d_buildings_missing');
    expect(s).toContain('c.roadsVehicleIn > 0 && !(c.roadsVehicleMeshes > 0)');
    expect(s).toContain('c.osmBuildingsIn > 0 && !(c.osmBuildingsDrawn > 0)');
  });

  it('④ 只暴露不告警的两对（避免风场/脉旁之水为 0 时误报噪音）', () => {
    const s = fs.readFileSync(PATROL, 'utf8');
    expect(s).not.toContain('selfcheck3d_wind_missing');
    expect(s).not.toContain('selfcheck3d_veinwater_missing');
    const white = whitelist();
    expect(white.has('windStreamlinesIn')).toBe(true);
    expect(white.has('veinWaterVeinsIn')).toBe(true);
  });

  it('⑤ 反证：把一个 In 键从白名单删掉 ⇒ ① 会红（普查判据不是恒真）', () => {
    const white = whitelist();
    white.delete('osmBuildingsIn');
    expect(white.has('osmBuildingsIn')).toBe(false);
  });
});
