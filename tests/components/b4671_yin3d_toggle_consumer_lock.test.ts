/**
 * B4671 —— 3D 图层开关同样必须有**渲染消费者**（B4666 的 3D 版）。
 *
 * 判据：`YinTerrain3DScene` 的 `LAYER_CONFIGS`（`{ id: 'xxx', label }`）里每个 id，
 * 必须在**运行时文件**里被引用（引擎 `layers.get('id')` / `layer_sync` 映射 / Cesium 场景），
 * 否则用户勾选它画布毫无变化（B4372「开关无内容」同族）。
 *
 * 当前实测：23 个 id，死开关 **0**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';
const RUNTIME = [
  'src/engine/fengshui/yin/yin_terrain_3d_engine.ts',
  'src/engine/fengshui/yin/layer_sync.ts',
  'src/components/panels/yin/useCesiumScene.ts',
];

function layerIds(): string[] {
  const s = fs.readFileSync(SCENE, 'utf8');
  return [...new Set([...s.matchAll(/\{\s*id:\s*'([^']+)',\s*label:/g)].map((m) => m[1]))];
}

function hasConsumer(id: string): boolean {
  const scene = fs.readFileSync(SCENE, 'utf8');
  if (scene.includes(`layers.get('${id}')`) || scene.includes(`layerVisibility['${id}']`)) return true;
  // 引擎/layer_sync/cesium 里的映射或引用
  return RUNTIME.some((f) => fs.readFileSync(f, 'utf8').includes(`'${id}'`));
}

describe('B4671 3D 开关必须有渲染消费者', () => {
  it('① 能解析到 20+ 个 3D 图层 id（防解析失效导致"全绿"）', () => {
    const ids = layerIds();
    expect(ids.length).toBeGreaterThanOrEqual(20);
    expect(ids).toContain('dragonVeins');
    expect(ids).toContain('depressions');
  });

  it('② 每个 3D 开关都有渲染消费者（死开关为空）', () => {
    const dead = layerIds().filter((id) => !hasConsumer(id));
    expect(dead).toEqual([]);
  });

  it('③ 反证：伪造一个不存在的层 ⇒ 判据会红（不是恒真）', () => {
    expect(hasConsumer('不存在的层_xyz')).toBe(false);
  });
});
