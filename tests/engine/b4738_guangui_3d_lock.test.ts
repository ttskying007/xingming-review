/**
 * B4738 —— 3D 官鬼禽曜未检出占位（与 2D B4732 对齐）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4738 3D 官鬼禽曜占位', () => {
  it('① 未空分支画玫红环 + 标签并计数', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(s).toContain('B4738');
    expect(s).toContain("type: 'guangui_unresolved'");
    expect(s).toContain("'官鬼禽曜未检出'");
    expect(s).toContain('layerCounters.guanguiUnresolvedMarks');
  });

  it('② 自证白名单收录', () => {
    expect(fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8')).toContain("'guanguiUnresolvedMarks'");
  });
});
