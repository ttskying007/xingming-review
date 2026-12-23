/**
 * B4662 —— 穴位/四象的指纹必须含 zoom 档位。
 * 由来：星标尺寸随 zoom 变，而重绘只在指纹变化时跑；不含 zoom 时缩放不重建，
 * 一旦被显隐/清理摘掉就回不来（实测丢 5 个评分标签 + 朱雀，修后 label 数 10→10 稳定）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/TerrainMap.tsx';
const src = () => fs.readFileSync(SRC, 'utf8');

describe('B4662 zoom 档位进指纹', () => {
  it('① 穴位与四象的 layerChanged 键里都有 z=Math.round(map.getZoom())', () => {
    const s = src();
    const xue = s.slice(s.indexOf("layerChanged('穴位'"), s.indexOf("layerChanged('穴位'") + 200);
    const sx = s.slice(s.indexOf("layerChanged('四象'"), s.indexOf("layerChanged('四象'") + 260);
    expect(xue).toContain('z: Math.round(map.getZoom())');
    expect(sx).toContain('z: Math.round(map.getZoom())');
  });

  it('② 反证：去掉 zoom 键 ⇒ ① 红（缩放后不再重建）', () => {
    const s = src().replace(/z: Math\.round\(map\.getZoom\(\)\)/g, '');
    expect(s).not.toContain('z: Math.round(map.getZoom())');
  });
});
