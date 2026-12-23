/**
 * B1576 永久锁：阴宅 3D 五要素实机复验锚（B1573 后首轮回访）。
 *
 * 复验方式：playwright chromium-1208 实机秦始皇陵全链（preset→寻龙→3D 场景），DOM 断言结果：
 *   canvas×3、图层按钮 title 锚（地形/水系/道路/气场/龙气/风场流线 各1）、⚙逐层动画面板
 *   水流/气场/龙脉/风 4 滑条在场、22 个 range 滑条（含垂直夸张）、0 pageerror。
 *   截图存档 docs/B1576_实机截图_五要素复验.png（模型不可读图，供用户目验）。
 * 本锁固化实机断言对应的源码锚：图层 title 文本、逐层速度面板 4 通道、图例可见文本——
 * 后续任何改动删除这些 UI（降级实机可见性）必须显式重审本锁。
 * 五要素参数本体落锁见：b1199/b1229/b1244/b1345（向量场）、b1571（渲染顺序）、
 * b1255（夸张全量重建）、b1230（风向场）、b1570（逐层速度）、b1569（风线/水系参数）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SCENE = readFileSync(resolve(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');

describe('B1576 阴宅 3D 五要素实机复验锚', () => {
  it('锁1 图层控制：水系/道路/风场流线/气场/龙气/地形 title 锚在场（实机 DOM 对应源码）', () => {
    expect(SCENE).toContain("{ id: 'water', label: '水系'");
    expect(SCENE).toContain("{ id: 'roads', label: '道路(OSM贴地缎带)'");
    expect(SCENE).toContain("{ id: 'windField', label: '风场流线");
    expect(SCENE).toContain("{ id: 'qiField', label: '气场");
    expect(SCENE).toContain("{ id: 'qiParticles', label: '龙气'");
    expect(SCENE).toContain("{ id: 'terrain', label: '地形'");
    // 实机断言方式：按钮只显示 emoji，label 挂 title（悬浮提示）——渲染链路锁定
    expect(SCENE).toMatch(/LAYER_CONFIG\.map\(layer =>/);
    expect(SCENE).toContain('title={`${layer.label}');   // B5631 起 title 带开关态；B5648 同步
  });

  it('锁2 逐层动画面板：summary 提示 + 水流/气场/龙脉/风 4 通道滑条在场（实机 4/4）', () => {
    expect(SCENE).toContain('逐图层动画速度：水流/气场/龙脉/风各别调速');
    expect(SCENE).toContain("['water', '🌊 水流', 'layerSpeedWater']");
    expect(SCENE).toContain("['qi', '✨ 气场', 'layerSpeedQi']");
    expect(SCENE).toContain("['dragon', '🐉 龙脉', 'layerSpeedDragon']");
    expect(SCENE).toContain("['wind', '🌬 风', 'layerSpeedWind']");
    expect(SCENE).toContain('layerSpeeds: layerSpeedsRef.current'); // 重建时保持逐层速度
  });

  it('锁3 OSM 兑底诚实化：失败/空数据提示与 DEM 水文兑底文案在场（实机「水系」可见文本来源之一）', () => {
    expect(SCENE).toContain('范围内 OSM 无水系/道路数据');
    expect(SCENE).toContain('已自动从 DEM 水文提取水系');
  });

  it('锁4 复验存档：截图文件在场（docs/B1576_实机截图_五要素复验.png）', () => {
    const png = readFileSync(resolve(__dirname, '../../docs/B1576_实机截图_五要素复验.png'));
    expect(png.length).toBeGreaterThan(50000);
  });
});
