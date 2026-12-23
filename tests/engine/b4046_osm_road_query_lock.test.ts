/**
 * B4046 — OSM 道路查询**剔除纯步行/骑行道**（否则城区查询 502）
 *
 * 实测（2026-11-08，北京城区 1.2km 窗口，同一 Overpass 通道）：
 *   全要素（含 footway/steps/bridleway/cycleway）⇒ **502 / 10.0s 失败**；
 *   去步行道 ⇒ **200 / 6.8s / 463 条**。
 *
 * 依据：风水「路冲/反弓/割脚」判的是**车行道路**；步行台阶/自行车道不构成路冲，
 * 却让城区数据量翻倍。**保留** service/track/path（B1268：乡村墓址的主要道路形态）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4046 OSM 道路查询要素集', () => {
  it('锁1：不含 footway/steps/bridleway/cycleway（纯步行/骑行道）', () => {
    const m = SRC.match(/way\["highway"~"\^\(([^)]+)\)\$"\]/);
    expect(m).toBeTruthy();
    const kinds = m![1].split('|');
    for (const k of ['footway', 'steps', 'bridleway', 'cycleway']) expect(kinds).not.toContain(k);
  });

  it('锁2（不误删）：车行道与乡村小路都要保留', () => {
    const m = SRC.match(/way\["highway"~"\^\(([^)]+)\)\$"\]/)!;
    const kinds = m[1].split('|');
    for (const k of ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'track', 'path']) {
      expect(kinds).toContain(k);
    }
  });

  it('锁3：改动留痕（说明为什么剔除、依据是什么实测）', () => {
    expect(SRC).toContain('B4046');
    expect(SRC).toContain('502 / 10.0s');
    expect(SRC).toContain('463 条');
  });
});
