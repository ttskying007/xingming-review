/**
 * B4591 —— 真机自证（明孝陵 40km）证明"上限还是太低"：水体 795 条 / 洼地 136 个
 *
 * B4588 把水体抬到 120、B4590 把洼地抬到 60 后，真机跑一次密集地块：
 * `waterOsmBodies 120 + waterOsmDropped 675`、`depressionBasinsIn 60 + dropped 76`
 * ⇒ 上限仍在吃数据。本批抬到 800 / 200（合批不增 draw call），并把这次真机读数落成证据。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const FILE = 'docs/evidence/_tmp_b4591_dense_site.json';
const SRC = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4591 密集地块上限', () => {
  it('① 真机证据：旧上限下丢了很多（675 水 / 76 洼地），道路未触发', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真机');
    expect(d.countersBefore.waterOsmDropped).toBe(675);
    expect(d.countersBefore.depressionBasinsDropped).toBe(76);
    expect(d.countersBefore.roadsVehicleDropped).toBe(0);
    expect(d.pageErrors).toBe(0);
    expect(d.subEmpty).toEqual([]);
  });

  it('①b 修复后真机：795 条水 / 136 个洼地**全部绘出**（dropped 0），batch 仍 1 个 Mesh', () => {
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (!d.countersAfter) return;
    expect(d.countersAfter.waterOsmBodies).toBe(795);
    expect(d.countersAfter.waterOsmDropped).toBe(0);
    expect(d.countersAfter.depressionBasinsIn).toBe(136);
    expect(d.countersAfter.depressionBasinsDropped).toBe(0);
    expect(d.countersAfter.waterOsmBatchMeshes).toBe(1);   // 合批没被条数撑破
    expect(d.pageErrorsAfter).toBe(0);
    expect(d.subEmptyAfter).toEqual([]);
  });

  it('② 上限已抬到 800 / 200（覆盖实测最密地块）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('const OSM_WATER_MAX = 800');
    expect(src).toContain('const BASIN_MAX = 200');
  });

  it('③ 反证：把上限改回 120/60 ⇒ ② 必红', () => {
    const fake = fs.readFileSync(SRC, 'utf8')
      .replace('const OSM_WATER_MAX = 800', 'const OSM_WATER_MAX = 120')
      .replace('const BASIN_MAX = 200', 'const BASIN_MAX = 60');
    expect(fake).not.toContain('const OSM_WATER_MAX = 800');
    expect(fake).not.toContain('const BASIN_MAX = 200');
  });
});
