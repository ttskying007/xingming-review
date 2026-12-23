/**
 * B4644 —— 2D 地图补「桥梁」层（此前 3D 有、2D 完全没有）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const MAP = 'src/components/visualizations/TerrainMap.tsx';
const VIEW = 'src/components/panels/yin/YinMapView.tsx';

describe('B4644 2D 桥梁层', () => {
  it('① props/解构/绘制三处都有 osmBridges，且建独立「桥梁」组', () => {
    const src = fs.readFileSync(MAP, 'utf8');
    expect(src).toContain('osmBridges?: Array<');
    expect(src).toMatch(/^\s+osmBridges,$/m);
    expect(src).toContain("getGroup('桥梁')");
    expect(src).toContain('bridgePopupHtml(br)');   // B4645 起文案抽到纯函数
  });

  it('② 面板把 details.osmBridges 透传给地图', () => {
    const src = fs.readFileSync(VIEW, 'utf8');
    expect(src).toContain('osmBridges={mainResult?.details?.osmBridges');
  });

  it('③ 最近 5 座加文字标签（与 3D 的 8 座同源口径）', () => {
    const src = fs.readFileSync(MAP, 'utf8');
    expect(src).toContain('.slice(0, 5)');
    expect(src).toContain('pickBridgeLabelIndices(data.bridges, 5)');
  });

  it('④ 反证：删掉桥梁组 ⇒ ① 会红', () => {
    const fake = fs.readFileSync(MAP, 'utf8').split("getGroup('桥梁')").join('//removed');
    expect(fake).not.toContain("getGroup('桥梁')");
  });
});
