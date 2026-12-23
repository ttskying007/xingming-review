/**
 * B4054 — `TRAIL_TYPES` 必须与 Overpass 查询口径一致（B3858 同族：同一张表两处）
 *
 * B4046 把 `footway / steps / bridleway / cycleway` 从查询里剔除（纯步行/骑行道，城区数据量翻倍），
 * 但 `TRAIL_TYPES` 仍列着它们 ⇒ "列表里有、永远不会出现"。
 * 实测线索：3D 自证面 `roadsTrailIn 91 → 8`，我一度以为山路被误删。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4054 TRAIL_TYPES 与查询口径对齐', () => {
  it('锁1：TRAIL_TYPES 只含查询里真的会返回的类型', () => {
    const trail = SRC.match(/const TRAIL_TYPES = \[([^\]]+)\]/);
    expect(trail).toBeTruthy();
    const kinds = trail![1].split(',').map((x) => x.trim().replace(/['"]/g, '')).filter(Boolean);
    expect(kinds).toEqual(['track', 'path']);
  });

  it('锁2（一致性）：每个 TRAIL_TYPE 都必须出现在道路查询的正则里', () => {
    const q = SRC.match(/way\["highway"~"\^\(([^)]+)\)\$"\]/);
    expect(q).toBeTruthy();
    const queried = q![1].split('|');
    for (const t of ['track', 'path']) expect(queried).toContain(t);
  });

  it('锁3（反证）：已剔除的四种不许回到 TRAIL_TYPES', () => {
    const trail = SRC.match(/const TRAIL_TYPES = \[([^\]]+)\]/)![1];
    for (const t of ['footway', 'steps', 'bridleway', 'cycleway']) expect(trail).not.toContain(t);
  });

  it('锁4：留痕（含 91 → 8 这个实测数字）', () => {
    expect(SRC).toContain('B4054');
    expect(SRC).toContain('91 → 8');
  });
});
