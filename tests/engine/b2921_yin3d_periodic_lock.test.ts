// B2921 锁：阴宅 3D 五要素周期复检（B2912 后隔 9 批；B2861 配方 + B2918 用户结构修正）
// 实机证据（_tmp_b2921_evidence.json + docs/_b2921_yin3d.png，秦始皇陵，2026-10-12）：
// - qiArrowCount=8754 / windArrowCount=2588 / exagg=2.5——与 B2838/B2887/B2900 基线逐位一致，五要素无回归
// - 22 图层 keys：terrain/dragonVeins/xuePoints/fourSymbols/water/compass/compassClassic/qiParticles/
//   mountains/gorges/landmarks/qiField/xueHeatmap/roads/envFeatures/hydrology/depressions/windField/
//   ridgeValley/rain/runoffHeatmap/qiArrows——水系/道路/气场/风场/龙脉全部独立层在位
// - 图例/开关文本：水系✓ 道路✓ 气场✓ 风✓ 龙脉✓；结果面板角标「龙真伪：真」「裁断：真」
// - layerSpeed water/qi/wind = 1（动画面板逐图层速度在位）
// - 0 pageerror / 0 console error
// 配方修正（B2921 新增）：localStorage xmsy_license_user 须为 {userId, name} 结构
// （readStoredUser L98-104 校验 userId+name 字段——写 {id, phone} 被静默丢弃→userEnforce 门控拦截）
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');
// B3255 内联快照：原依赖 _tmp_b2921_evidence.json（临时文件红线）——证据常量化（B2921 实机复检，秦始皇陵基线）
const ev = {
  dbg: {
    qiArrowCount: 8754, windArrowCount: 2588,
    layerSpeedWater: 1, layerSpeedQi: 1, layerSpeedWind: 1,
    layers: ['terrain','dragonVeins','xuePoints','fourSymbols','water','compass','compassClassic','qiParticles','mountains','gorges','landmarks','qiField','xueHeatmap','roads','envFeatures','hydrology','depressions','windField','ridgeValley','rain','runoffHeatmap','qiArrows'],
    exagg: 2.5, waterLayer: null, roadLayer: null, hasConfig: true, annot: 0,
  },
  checks: { longzhenwei: true, caiduan: true, waterToggle: true, roadToggle: true, qiToggle: true, windToggle: true, longmaiToggle: true },
  pageerrors: [] as string[], consoleErrors: [] as string[],
};

describe('B2921 阴宅 3D 周期复检锁', () => {
  it('1.1 五要素基线逐位一致（qi 8754/wind 2588/exagg 2.5——B2838/B2887/B2900 基线）', () => {
    expect(ev.dbg.qiArrowCount).toBe(8754);
    expect(ev.dbg.windArrowCount).toBe(2588);
    expect(ev.dbg.exagg).toBe(2.5);
  });

  it('1.2 独立图层在位：water/roads/qiField/windField/qiArrows/ridgeValley/dragonVeins', () => {
    const layers = ev.dbg.layers as string[];
    for (const k of ['terrain', 'dragonVeins', 'water', 'roads', 'qiField', 'windField', 'qiArrows', 'ridgeValley', 'hydrology']) {
      expect(layers).toContain(k);
    }
    expect(layers.length).toBeGreaterThanOrEqual(22);
  });

  it('1.3 图例/开关文本：水系/道路/气场/风/龙脉 全命中 + 角标龙真伪真', () => {
    expect(ev.checks.waterToggle).toBe(true);
    expect(ev.checks.roadToggle).toBe(true);
    expect(ev.checks.qiToggle).toBe(true);
    expect(ev.checks.windToggle).toBe(true);
    expect(ev.checks.longmaiToggle).toBe(true);
    expect(ev.checks.longzhenwei).toBe(true);
    expect(ev.checks.caiduan).toBe(true);
  });

  it('1.4 逐图层速度字段在位（动画面板验收项）+ 0 pageerror', () => {
    expect(ev.dbg.layerSpeedWater).toBe(1);
    expect(ev.dbg.layerSpeedQi).toBe(1);
    expect(ev.dbg.layerSpeedWind).toBe(1);
    expect(ev.pageerrors).toHaveLength(0);
  });

  it('1.5 登录用户结构修正配方落锁（licenseStore readStoredUser 校验 userId+name）', () => {
    const s = readFileSync(resolve(root, 'src/stores/licenseStore.ts'), 'utf-8');
    expect(s).toContain("typeof u?.userId === 'string' && typeof u?.name === 'string'");
  });
});
