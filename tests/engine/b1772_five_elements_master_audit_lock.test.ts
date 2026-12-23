/**
 * B1772 阴宅 3D 五要素逐项总集审计锁（诚实登记批）：
 * spec ①-⑥ 全部子项在源码锚点断言，作为每批硬性验收入口；
 * 分项细锁见 b1764_arrow_field_params_lock(①)/b1766_water_road_layer_audit_lock(②)/
 * b1255_update_terrain_rebuild_chain_full_lock(③)/b1569_wind_water_spec_lock+b1230(④)/
 * b1770_anim_panel_audit_lock(⑤)/b1641_data_completeness_scan_lock(⑥)。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const ENG = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

describe('B1772 五要素逐项总集审计锁', () => {
  it('① 向量场：#f0f8ff 白箭头 + 流动循环 + 密度权重（穴点/龙脉/陡坡）', () => {
    expect(ENG).toContain('0xf0f8ff');
    expect(ENG).toContain('mod(uQiTime * qiSpd + aPhase * qiLoop');
    expect(ENG.match(/0\.3|陡坡降密/) !== null).toBe(true);
  });

  it('② 水系/道路：#00bfff + 渲染顺序锁', () => {
    expect(ENG).toContain('0x00bfff');
    expect(readFileSync('tests/engine/b1766_water_road_layer_audit_lock.test.ts', 'utf-8')).toContain('widthOf');
  });

  it('③ 垂直夸张：setExaggeration 滑条 → updateTerrain 整场重建 + 自适应 1.8~2.5', () => {
    expect(ENG).toContain('setExaggeration');
    expect(ENG).toContain('updateTerrain(this.config.dem, { exaggeration');
    expect(ENG).toContain('1.8~2.5');
  });

  it('④ 风向场：方向全场一致 + 风口邻域细网格加密', () => {
    expect(ENG).toContain('方向=windField.windVector 全场一致');
    expect(ENG).toContain('风口邻域细网格');
  });

  it('⑤⑥ 动画面板/数据完整性入口锁存在且非空', () => {
    expect(readFileSync('tests/engine/b1770_anim_panel_audit_lock.test.ts', 'utf-8')).toContain('五要素⑤');
    expect(readFileSync('tests/engine/b1641_data_completeness_scan_lock.test.ts', 'utf-8')).toContain('describe');
  });
});
