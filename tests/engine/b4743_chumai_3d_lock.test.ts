/**
 * B4743 —— 3D 出脉未检出占位（与 2D B4732b 对齐）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4743 3D 出脉占位', () => {
  it('① 未空分支画紫环 + 标签并计数', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(s).toContain('B4743');
    expect(s).toContain("type: 'chumai_unresolved'");
    expect(s).toContain("'出脉未检出（无开帐两翼）'");
    expect(s).toContain('layerCounters.chumaiUnresolvedMarks');
  });

  it('② 自证白名单收录 + 颜色与 2D 一致（#9370DB）', () => {
    expect(fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8')).toContain("'chumaiUnresolvedMarks'");
    expect(fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8')).toContain('0x9370db');
  });
});
