/**
 * B1822（三百七十六）3D 过峡 hover 详情弹窗锁
 *
 * 缺口（B1818 诚实登记）：2D TerrainMap 过峡形态细分有 bindPopup 详情
 * （形态/高程差/依据 desc，R15-T1.3），而 3D 点击仅有泛化文案
 * 「龙脉束气之处，脉气聚而不散」，morph/elevDiff/waistRatio/desc 全丢失。
 *
 * 本轮修复：
 * 1. 引擎 buildDragonFeatureMarks：gorgeMorphs 每点交叉杆 bar.userData =
 *    { type:'gorge_morph', index, morph, elevDiff, waistRatio, desc }；
 * 2. raycastAt：dragonVeins 组拦截 gorge_morph → { type:'gorge', data:{...} }，
 *    优先于旧 gorge_instanced 金环（保留兜底）；
 * 3. YinTerrain3DScene gorge 详情面板：morph 标题 + 高程差 + 谷宽比 +
 *    desc 依据（无细分时回落泛化文案）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const engineSrc = readFileSync(
  resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);
const sceneSrc = readFileSync(
  resolve(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'),
  'utf-8',
);

describe('B1822 3D 过峡详情弹窗（对齐 2D bindPopup 信息量）', () => {
  it('引擎：gorge_morph userData 含 morph/elevDiff/waistRatio/desc 全字段', () => {
    expect(engineSrc).toContain("type: 'gorge_morph'");
    expect(engineSrc).toContain('morph: g.morph, elevDiff: g.elevDiff, waistRatio: g.waistRatio, desc: g.desc');
  });

  it('引擎：raycastAt 拦截 gorge_morph 并透传形态字段', () => {
    expect(engineSrc).toContain("ud?.type === 'gorge_morph'");
    expect(engineSrc).toMatch(/return \{ type: 'gorge', data: \{ index: ud\.index, morph: ud\.morph/);
  });

  it('引擎：旧 gorge_instanced 金环拾取保留（无细分回退兜底）', () => {
    expect(engineSrc).toContain("type === 'gorge_instanced'");
    expect(engineSrc).toContain("{ type: 'gorge', data: { index: hit.instanceId ?? 0 } }");
  });

  it('场景：gorge 详情面板渲染 morph 标题与高程差/谷宽比/desc', () => {
    expect(sceneSrc).toContain("selectedInfo.data.morph ? ` · ${selectedInfo.data.morph}` : ''");
    expect(sceneSrc).toContain('selectedInfo.data.elevDiff !== undefined');
    expect(sceneSrc).toContain('selectedInfo.data.waistRatio !== undefined');
    expect(sceneSrc).toContain('selectedInfo.data.desc ?');
    expect(sceneSrc).toContain('龙脉束气之处，脉气聚而不散');
  });

  it('场景：详情面板标题保留「过峡详情」', () => {
    expect(sceneSrc).toContain("'gorge' ? '过峡详情'");
  });

  it('B1818 多点多色渲染不回退（MORPH_COLORS_3D 五形态仍在）', () => {
    expect(engineSrc).toContain('蜂腰: 0xff00ff, 鹤膝: 0xff69b4, 串珠: 0xdda0dd, 崩洪: 0xff4500');
    expect(engineSrc).toContain('`过峡·${g.morph}`');
  });
});
