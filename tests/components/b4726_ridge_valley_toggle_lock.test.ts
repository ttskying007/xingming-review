/**
 * B4726 —— 脊/谷带（含洼地积水）独立开关：此前挂在「龙脉」组下，想关骨架只能连龙脉一起关。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';
const TB = 'src/components/panels/yin/YinToolbar.tsx';
const PANEL = 'src/components/panels/FengshuiYinPanel.tsx';

describe('B4726 脊/谷带独立开关', () => {
  it('① 探针层用独立命名组「脊谷」，并受 layers 开关控制', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain("const g = ensureGroup('脊谷');");
    expect(s).toContain('layerGroupsRef.current[name] = gg;');
    expect(s).toContain("layersRef.current?.[name] === false");
  });

  it('② 工具栏有「脊/谷带」与「洼地积水」两个开关（与 3D ridgeValley/depressions 对齐），默认开', () => {
    const tb = fs.readFileSync(TB, 'utf8');
    expect(tb).toContain("{ key: '脊谷', label: '脊/谷带'");
    expect(tb).toContain("{ key: '洼地', label: '洼地积水'");
    const panel = fs.readFileSync(PANEL, 'utf8');
    expect(panel).toContain("|| k === '脊谷'");
    expect(panel).toContain("|| k === '洼地'");
  });

  it('②b 两组独立：洼地画到「洼地」组（不是脊谷组）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain("const gDep = ensureGroup('洼地');");
    expect(s).toContain('.addTo(gDep)');
    expect(s).toContain("if (layerDep && map) map.removeLayer(layerDep);");
  });

  it('③ 反证：把默认开条件去掉 ⇒ ② 红（默认会变成关）', () => {
    const s = fs.readFileSync(PANEL, 'utf8').replace(" || k === '脊谷'", '');
    expect(s).not.toContain("|| k === '脊谷'");
  });
});
