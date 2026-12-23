import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B1832（B 方向）阴宅视图入口消歧 + B1830 链保持锁
 * 修复：B1828 台账 P2「🌐 3D vs 🐲 寻龙」双入口易混淆——
 * ①「🌐 3D」加 title「简易 3D 地形视图（无寻龙点穴场景…）」；
 * ②「🐲 寻龙」title 扩充为五要素主视图语义。
 */

const toolbarPath = join(process.cwd(), 'src/components/panels/yin/YinToolbar.tsx');

describe('B1832 阴宅视图入口消歧锁', () => {
  it('1.1 「🌐 3D」按钮带消歧 title（简易 3D，非寻龙场景）', () => {
    const s = readFileSync(toolbarPath, 'utf-8');
    expect(s.includes('简易 3D 地形视图（无寻龙点穴场景；寻龙分析请用「🐲 寻龙」）')).toBe(true);
  });

  it('1.2 「🐲 寻龙」title 扩充五要素主视图语义', () => {
    const s = readFileSync(toolbarPath, 'utf-8');
    expect(s.includes('阴宅五要素主视图：向量场/水系/道路/地形/标注')).toBe(true);
  });

  it('1.3 寻龙按钮 DEM 门控保持（disabled={!hasDem}）', () => {
    const s = readFileSync(toolbarPath, 'utf-8');
    expect(s.includes("disabled={!hasDem}")).toBe(true);
  });

  it('1.4 卫星3D 按钮语义不变（Cesium 卫星影像 3D 地球）', () => {
    const s = readFileSync(toolbarPath, 'utf-8');
    expect(s.includes('Cesium 卫星影像 3D 地球')).toBe(true);
  });

  it('1.5 视图四分支容器未动（cesium3d/3d-dragon/3d/2d）', () => {
    const s = readFileSync(join(process.cwd(), 'src/components/panels/yin/YinMapView.tsx'), 'utf-8');
    expect(s.includes("viewMode === '3d-dragon'")).toBe(true);
    expect(s.includes("viewMode === 'cesium3d'")).toBe(true);
  });
});
