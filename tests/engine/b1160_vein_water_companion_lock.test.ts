/**
 * B1160 永久测试：水随龙行（脉旁之水）+ 聚水口标记——「聚水」状态本体（用户定案）
 *
 * B1130-B1149 已表达地面径流与水带，但「水沿龙脉从山顶向低处走」的伴随水线缺失——
 * 藏风聚水只表达了风的半边（B1159），水的贴脉路径与终点汇聚未可视。
 * 本批：脉骨架抽样 → 侧旁低格种子 → D8 下行伴随水线（贴脉而走）；
 * 主脉终点为洼地 ⇒「聚水·汇」标记（窝钳之证）。诚实：D8 经验汇流，非流体力学。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8').replace(/\r\n/g, '\n');

describe('B1160 脉旁之水（水随龙行）', () => {
  it('① 伴随水线构建在位：hydrology 重建时随建（早退前，不依赖雨情情景）', () => {
    const src = ENG();
    expect(src).toContain('this.disposeGroup(\'rain\');\n    this.buildRainCurtain();');
    expect(src).toMatch(/this\.buildRainCurtain\(\);\s*\n\s*\/\/ B1160：脉旁之水[\s\S]{0,80}this\.buildVeinWaterCompanions\(\);/);
  });

  it('② 物理口径锁：侧旁低格种子（比脉点低 ≥1m 的 8 邻域最低）+ D8 下行（同径流口径）', () => {
    const src = ENG();
    expect(src).toContain('let bestE = e0 - 1;');
    expect(src).toContain('const tr = traceFlowPath(dem, best, 2000, { field: flowField });'); // B1163 共享流向场
    expect(src).toContain('type: \'vein_water_companion\'');
  });

  it('③ 聚水标记：主脉 D8 终点洼地 ⇒「聚水·汇」（限 3 个防杂乱）+ 诚实 basis', () => {
    const src = ENG();
    expect(src).toContain("'聚水·汇'");
    expect(src).toContain('poolMarkers < 3');
    expect(src).toContain('D8 汇流洼地（经验口径）');
    expect(src).toContain('developer_note：D8 经验汇流，非流体力学');
  });

  it('④ 伴随水滴在位：贴水线行进（hydrology 层，速度缓于主径流）', () => {
    const src = ENG();
    expect(src).toContain("type: 'vein_water_droplet'");
    expect(src).toContain("speedPerSec: 0.13, layer: 'hydrology'"); // B1163 提速
  });
});
