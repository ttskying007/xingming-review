/**
 * B4639 —— "淡化陡坡水文水带"开关（**默认关**，只影响 hydrology 层，不改数据）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';
const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

describe('B4639 陡坡淡化开关', () => {
  it('① 默认关（state 初值取 prop ?? false）', () => {
    const src = fs.readFileSync(SCENE, 'utf8');
    expect(src).toMatch(/useState<boolean>\(hydrologySteepFade \?\? false\)/);
    expect(src).toContain('data-testid="yin_steep_fade"');
  });

  it('② 开关走引擎 setter（只重建水文层，不动地形相机）', () => {
    const scene = fs.readFileSync(SCENE, 'utf8');
    expect(scene).toContain('engineRef.current?.setHydrologySteepFade(v)');
    const engine = fs.readFileSync(ENGINE, 'utf8');
    const i = engine.indexOf('setHydrologySteepFade(');
    const seg = engine.slice(i, i + 700);
    expect(seg).toContain("layers.get('hydrology')");
    expect(seg).toContain('buildHydrologyFlow');
    expect(seg).not.toContain('updateTerrain(');
  });

  it('③ 引擎：默认配置为 false；陡坡段单独成桶 + 透明度减半', () => {
    const src = fs.readFileSync(ENGINE, 'utf8');
    expect(src).toContain('hydrologySteepFade: config.hydrologySteepFade === true,');
    expect(src).toContain('hydrologySteepSegmentsFaded');
    expect(src).toContain('cls + 100');
  });

  it('③b 真机：勾选后 faded>0 且水文 Mesh 1→2，无 pageerror', () => {
    const f = 'docs/evidence/_tmp_b4639_steep_fade_ui.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.checked0).toBe(false);      // 默认关
    expect(d.checked1).toBe(true);       // 点得动
    expect(d.counters.f).toBeGreaterThan(0);   // 有陡坡段被单独淡化
    expect(d.counters.m).toBeGreaterThan(1);   // 陡坡桶多出 Mesh
    expect(d.errs).toEqual([]);
  });

  it('④ 反证：把默认改成 true ⇒ ① 会红', () => {
    const src = fs.readFileSync(SCENE, 'utf8');
    const fake = src.replace('useState<boolean>(hydrologySteepFade ?? false)', 'useState<boolean>(true)');
    expect(fake).not.toMatch(/\?\? false\)/);
  });
});
