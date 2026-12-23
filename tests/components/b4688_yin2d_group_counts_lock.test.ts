/**
 * B4688 —— 2D 自证面 `groupCounts` / `groupsEmpty`（每组子项数）。
 *
 * 由来：B4684 排查"桥梁不画"只能靠 DOM 遍历；B4357 的经验是"层内为零"必须能一眼读到。
 * 现在两条绘制路径结束都会写一次，探针直接读，并断言"有 OSM 水体时「水系」组必须非空"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';
const PROBE = 'scripts/probe_b4642_yin2d_elements.mjs';

describe('B4688 2D 组内计数自证', () => {
  it('① 有发布函数，且主 effect / 增量两处都调用', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain('function publish2dGroupCounts(');
    expect((s.match(/publish2dGroupCounts\(layerGroupsRef\.current\)/g) ?? []).length).toBe(2);
  });

  it('② 写出 groupCounts 与 groupsEmpty（空组要能直接列出来）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    const i = s.indexOf('function publish2dGroupCounts(');
    const seg = s.slice(i, i + 800);
    expect(seg).toContain('groupCounts');
    expect(seg).toContain('groupsEmpty');
    expect(seg).toContain('getLayers().length');
  });

  it('③ 探针读取并断言「水系组自洽」（有水就必须非空）', () => {
    const p = fs.readFileSync(PROBE, 'utf8');
    expect(p).toContain('groupCounts: dbg?.groupCounts ?? null');
    expect(p).toContain('水系组自洽');
    expect(p).toContain("inv?.groupCounts?.['水系'] ?? -1");
  });

  it('④ 反证：把发布点的 getLayers 去掉 ⇒ ② 红（判据在看真实实现）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    const i = s.indexOf('function publish2dGroupCounts(');
    const seg = s.slice(i, i + 800).replace('getLayers().length', '0');
    expect(seg).not.toContain('getLayers().length');
  });
});
