/**
 * B4735 —— 3D 朝案三档全空也要有图形（与 2D B4730 对齐），且四个面都要接上。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const E3 = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';
const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';

describe('B4735 3D 朝案未检出占位', () => {
  it('① 引擎未空分支画紫环 + 标签并计数', () => {
    const s = fs.readFileSync(E3, 'utf8');
    expect(s).toContain('B4735');
    expect(s).toContain("'mountain_layers_unresolved'");
    expect(s).toContain('朝案山：${missing} 未检出');
    expect(s).toContain('layerCounters.mountainLayersUnresolvedMarks');
  });

  it('② 四个面都接上（props / 解构 / 构造 / updateTerrain）', () => {
    const s = fs.readFileSync(SCENE, 'utf8');
    const hits = s.match(/mountainLayersBasis/g) ?? [];
    expect(hits.length).toBeGreaterThanOrEqual(4);
  });

  it('③ 自证白名单收录（巡检能看到）', () => {
    expect(fs.readFileSync('server/routes/ops_selfcheck.ts', 'utf8')).toContain("'mountainLayersUnresolvedMarks'");
  });
});
