/**
 * B1147 永久测试：水流水带/水滴 + 风场流线/粒子点击拾取（源码级锁）
 *
 * 遗留项补全（B933/B1135 同族）：raycastAt 此前仅支持 xuePoints/fourSymbols/
 * landmarks/gorges/depressions 五类，hydrology 与 windField 组对象不可点选 ⇒
 * B1131 坡度流速（velocityMs）、B1133 汇流时间（travelMin）、B1027 风场分区
 * （迎风加速/背风风影）字段 UI 不可达。
 * 本批：①引擎 userData 富化（水带/水滴附 velocityMs/travelMin）；
 * ②raycastAt 加 hydrology/windField 两分支（风场按 avgRatio 分区 + 参考风速/风向）；
 * ③面板呈现水流详情（流速/汇流时间/汇流级）与风场详情（分区/倍率/风速/风向）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const UI = () => readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

describe('B1147 水流与风场点击拾取', () => {
  it('① 引擎 userData 富化：水带/水滴附 velocityMs/travelMin（B1131/B1133 字段可达）', () => {
    const src = ENG();
    // B3815：水带改为按 class 合批 + 段表，flowClass/velocityMs/travelMin 原样搬进 segment.data
    expect(src).toContain('velocityMs: Number.isFinite(vSeedB1147) ? vSeedB1147 : undefined,');
    expect(src).toContain('travelMin: Number.isFinite(tSeedB1147) ? tSeedB1147 : undefined,');
    expect(src).toContain("data: { type: 'hydrology_flow_ribbon', ...seg.data }");
    // B3783：水滴改为 InstancedMesh —— userData 从「每颗一个对象」变成 batch 上的 per[]，
    // 但字段一个不少（flowClass/velocityMs/travelMin），命中时按 instanceId 还原成原形状。
    expect(src).toContain('flowClass: cls,');
    expect(src).toContain('per: hydroDropSpecs.map((d) => d.info),');
    expect(src).toContain("return { type: 'hydrology', data: { type: 'hydrology_droplet', ...one } };");
  });

  it('② 引擎 raycastAt：hydrology / windField 两拾取分支在位', () => {
    const src = ENG();
    expect(src).toContain("const hyGroup = this.layers.get('hydrology')");
    expect(src).toContain("ud?.type === 'hydrology_flow_ribbon' || ud?.type === 'hydrology_droplet'");
    expect(src).toContain("const wfGroup = this.layers.get('windField')");
    expect(src).toContain("ud?.type === 'wind_streamline' || ud?.type === 'wind_particle'");
    // 风场分区判据（avgRatio 相对倍率）与参考风速/风向透传
    expect(src).toContain("ratio > 1.05 ? 'upwind' : ratio < 0.85 ? 'shelter' : 'neutral'");
    expect(src).toContain('windSpeedMs: this.config.windField?.windSpeedMs');
    expect(src).toContain('windDirDeg: this.config.windField?.windDirDeg');
  });

  it('③ UI 面板：水流详情（汇流级/流速/汇流时间）与风场详情（分区/倍率/风速/风向）在位', () => {
    const src = UI();
    expect(src).toContain("selectedInfo.type === 'hydrology' ? '水流详情'");
    expect(src).toContain("selectedInfo.type === 'windField' ? '风场详情'");
    expect(src).toContain('selectedInfo.data.velocityMs');
    expect(src).toContain('selectedInfo.data.travelMin');
    expect(src).toContain("selectedInfo.data.zone === 'upwind'");
    expect(src).toContain("selectedInfo.data.zone === 'shelter'");
    expect(src).toContain('selectedInfo.data.windSpeedMs');
    // 诚实标注：流速模型口径注记保留
    // B5303：批次号已从 UI 正文清零（B5266）；锁模型公式本身
    expect(src).toContain('坡度流速模型 v=clamp');
    expect(src).not.toContain('B1131 坡度流速模型');
  });

  it('④ fail-safe：速度/时间仅 Number.isFinite 时透传（防 NaN 入 userData）', () => {
    const src = ENG();
    expect(src).toContain('Number.isFinite(vSeedB1147) ? vSeedB1147 : undefined');
    expect(src).toContain('Number.isFinite(tSeedB1147) ? tSeedB1147 : undefined');
  });

  it('⑤ B1148：山路/道路拾取分支与面板呈现（B1028 龙脉行度参考语义注记）', () => {
    const src = ENG();
    expect(src).toContain("const rdGroup = this.layers.get('roads')");
    expect(src).toContain("ud?.type === 'mountain_trail'");
    expect(src).toContain("return { type: 'trail', data: ud }");
    expect(src).toContain("return { type: 'road', data: ud }");
    const ui = UI();
    expect(ui).toContain("selectedInfo.type === 'trail' ? '山路详情'");
    expect(ui).toContain("selectedInfo.type === 'road' ? '道路详情'");
    expect(ui).toContain('龙脉行度与入山路径的参考');
  });
});
