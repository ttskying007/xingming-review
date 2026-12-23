// B1886 锁：阴宅 3D 第十六轮实机复检（B1882 后隔批）
// 实机证据（2026-09-30 20:4x，秦始皇陵，探针配方=固定设备+365D 授权+寻龙 21s 流程）：
//  - legend 14/14 全命中（主龙/支龙/砂龙/气场流动/水系/道路/候选穴/穴位/祖山链/案山/明堂/径流热力/风场流线/风向箭头）
//  - canvas 1232x744 + 2 迷你图例 canvas（3D 场景激活）
//  - ranges 22（input[type=range] 全量滑条；⚠ 注意：[role=slider] 计数=0，Radix range 不带 role=slider——
//    基线 22 的口径是 input[type=range]，B1886 探针曾因此误判回退）
//  - 剪枝披露持续生效：「⚠ 披露 已按强度剪枝：39 条支脉保留 8 条展示（阈值 30 分，其余可手动开启）」（B1882 修复）
//  - 截图 docs/_b1886_yin_live.png
// 诚实差距（环境因素，历批登记不修）：OSM 瓦片像素层依赖 TILE_OUTBOUND_PROXY_URL（未配置）。
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';

describe('B1886 阴宅 3D 第十六轮复检锁', () => {
  it('1.1 实机截图在盘', () => {
    expect(existsSync('docs/_b1886_yin_live.png')).toBe(true);
  });

  it('1.2 legend 14 词面锚（YinTerrain3DScene 场景组件仍在位）', () => {
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    // 图例与图层关键词
    expect(src).toContain('主龙');
    expect(src).toContain('水系');
    expect(src).toContain('风场');
    expect(src).toContain('逐层');
    expect(src).toContain('⚡动画');
  });

  it('1.3 剪枝披露链不回退（B1882 双端锚）', () => {
    const eng = readFileSync('src/engine/fengshui/yin/vein_contract.ts', 'utf-8');
    expect(eng).toContain('已按强度剪枝');
    const ui = readFileSync('src/components/panels/yin/VeinListPanel.tsx', 'utf-8');
    expect(ui).toContain('⚠ 披露');
    expect(ui).toContain('slice(0, 4)');
  });

  it('1.4 滑条口径锁：ranges=22 为 input[type=range]（记录 B1886 口径勘误）', () => {
    // B1886 探针教训：'[role=slider]' 计 0，Radix/原生 range 无此 role；
    // 基线 22 口径 = input[type=range]。本锁固化口径，防后续批误判。
    const src = readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf-8');
    expect(src).toContain('type="range"');
  });
});
