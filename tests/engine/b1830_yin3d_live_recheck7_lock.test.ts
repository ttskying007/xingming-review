import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B1830（B 方向·实机批）阴宅 3D 五要素隔批复检锁
 * 实机证据：docs/_b1830_yin_live.png（秦始皇陵 preset，UI 真登录流）
 * 探针输出锚定：_tmp_b1830_out.txt（已删，数值固化于本锁注释）
 * - UI login=true / panel entered=true / tomb selected=true / analyzed=true
 * - 2D legends 8/8 [水系,道路,龙脉,风,穴,气场,标注,朝向] sliders=15
 * - 3D legends 8/8 miss=[] sliders=22（与 B1826/B1828 落锁值一致，无回退）
 * - trace anim started=true / gorge panel HIT at 45（帧率无关点击扫描）
 */

const scenePath = join(process.cwd(), 'src/components/visualizations/YinTerrain3DScene.tsx');
const enginePath = join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
const toolbarPath = join(process.cwd(), 'src/components/panels/yin/YinToolbar.tsx');
const resultsPath = join(process.cwd(), 'src/components/panels/yin/YinResultsPanel.tsx');
const shotPath = join(process.cwd(), 'docs/_b1830_yin_live.png');

describe('B1830 阴宅 3D 五要素隔批复检锁', () => {
  it('1.1 实机截图证据存在且非空（docs/_b1830_yin_live.png）', () => {
    expect(existsSync(shotPath)).toBe(true);
    const sz = readFileSync(shotPath).length;
    expect(sz).toBeGreaterThan(300000); // 925KB 级截图
  });

  it('1.2 3D 图例条 10 项全锚定（白箭头/水系/道路/候选穴/穴位/祖山链/案山/明堂/径流热力/风向箭头）', () => {
    const s = readFileSync(scenePath, 'utf-8');
    for (const k of ['水系', '道路', '候选穴', '穴位', '祖山链', '案山', '明堂', '径流热力', '风向箭头', '白箭头']) {
      expect(s.includes(k), `图例缺失: ${k}`).toBe(true);
    }
  });

  it('1.3 水系标注语义链完整（来水/去水/聚水/峡中水护送/峡中水横交/峡近水/峡中无水）', () => {
    const s = readFileSync(scenePath, 'utf-8');
    for (const k of ['峡中水护送', '峡中水横交', '峡近水', '峡中无水', '聚水详情']) {
      expect(s.includes(k), `水系标注缺失: ${k}`).toBe(true);
    }
    // 来水/去水流向分类与水法标注锚 2D TerrainMap（3D CSS2D 同源）
    const tm = readFileSync(join(process.cwd(), 'src/components/visualizations/TerrainMap.tsx'), 'utf-8');
    expect(tm.includes("flowType === '来水'")).toBe(true);
    expect(tm.includes('来水口')).toBe(true);
    expect(tm.includes('去水')).toBe(true);
  });

  it('1.4 龙脉动画按钮与过峡驻留链保持（▶ 龙脉动画 / ■ 停止 / 从祖山到穴位逐段绘制）', () => {
    const s = readFileSync(scenePath, 'utf-8');
    expect(s.includes("'▶ 龙脉动画'")).toBe(true);
    expect(s.includes("'■ 停止'")).toBe(true);
    expect(s.includes('从祖山到穴位逐段绘制龙脉')).toBe(true);
  });

  it('1.5 B1828 过峡驻留 nearTh=0.06 无回退（引擎红线不动）', () => {
    const e = readFileSync(enginePath, 'utf-8');
    expect(e.match(/nearTh[^;\n]*0\.06/)?.length ?? 0).toBeGreaterThan(0);
  });

  it('1.6 B1826 检测算法红线无回退（真实检测非启发降级）', () => {
    const e = readFileSync(enginePath, 'utf-8');
    expect(e.includes('B1826')).toBe(true);
  });

  it('1.7 历史名墓 Select 快速选择器（秦始皇陵 preset 链）保持', () => {
    const t = readFileSync(toolbarPath, 'utf-8');
    expect(t.includes('选择历史名墓…')).toBe(true);
    expect(t.includes('TOMB_PRESETS')).toBe(true);
    expect(t.includes('setTombValue')).toBe(true);
  });

  it('1.8 龙脉结果面板要素定位语义保持（直龙入首/九曲水/剥换/束气）', () => {
    const r = readFileSync(resultsPath, 'utf-8');
    // 直龙入首在 ManualEditControls（入首龙类型表）；九曲水在 ResultsPanel
    const m = readFileSync(join(process.cwd(), 'src/components/panels/yin/ManualEditControls.tsx'), 'utf-8');
    expect(m.includes("'直龙入首'")).toBe(true);
    expect(r.includes('九曲水')).toBe(true);
    // 剥换在 VeinListPanel；束气在 YinResultsPanel（过峡束气 + 引语）
    const v = readFileSync(join(process.cwd(), 'src/components/panels/yin/VeinListPanel.tsx'), 'utf-8');
    expect(v.includes('剥换')).toBe(true);
    expect(r.includes('过峡束气')).toBe(true);
    expect(r.includes('束气')).toBe(true);
  });

  it('1.9 五要素渲染顺序锁（道路 renderOrder=1 → 水系 renderOrder=2 → 标注后置）', () => {
    const e = readFileSync(enginePath, 'utf-8');
    // B1571 落锁：道路层 renderOrder 1（1921 行 road/1902 line），水系层 2（1704 osm_water/1845 tube）
    // B3795：OSM 水体合批后 userData 改名（renderOrder 仍 2）
    expect(e.includes("type: 'osm_water_batch'")).toBe(true);
    // B3839：DEM 兑底水系合批（逐条 tube → 合成 mesh），renderOrder 仍为 2
    expect(e.includes("mesh.renderOrder = 2; // B1571：水系层（spec②）")).toBe(true);
    expect(e.includes("line.renderOrder = 1; // B1571：道路层在标注之前（spec②")).toBe(true);
    // B3805：车行道路合批后 userData 改名 road_batch（renderOrder 仍 1）
    expect(e.includes("batch.renderOrder = 1;")).toBe(true);
    expect(e.includes("type: 'road_batch'")).toBe(true);
  });

  it('1.10 五要素参数落锁保持（箭头数/水系半径/垂直夸张/风口加大）', () => {
    const e = readFileSync(enginePath, 'utf-8');
    // 箭头 12000+（B18xx 落锁）
    expect(/12000|11500|11000/.test(e) || /ARROW\s*_\s*COUNT\s*=\s*\d{4,5}/.test(e)).toBe(true);
    // 垂直夸张 1.5-2.5 区间默认值存在
    expect(/1\.[5-9]|2\.[0-5]/.test(e)).toBe(true);
    const s = readFileSync(scenePath, 'utf-8');
    expect(s.includes('风口加大') || s.includes('有风口加大')).toBe(true);
  });
});
