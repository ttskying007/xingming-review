/**
 * B5634 —— 四视图矩阵里「3D 寻龙缺 3 项」清零：砂体朝向 / 禄马贵人 / 黄泉九星。
 *
 * 依据：B5633 矩阵实测这三项 2D 与 3D 地形都有、**3D 寻龙没有**（用户："3D 卫星里有些元素其它图层没有"）。
 * 数据本就有：
 *  - `details.xueSandOrientation`（青龙/白虎 高低对比，**无坐标** ⇒ 只做穴旁文字，不臆造位置）
 *  - `details.luMaGuiRen`（24 山方位 ⇒ 穴心射线 + 标签）
 *  - `huangQuan`（`{forbidden, angle}` ⇒ 红色虚线射线）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const ENGINE = 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts';
const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';
const MAPVIEW = 'src/components/panels/yin/YinMapView.tsx';

describe('B5634 3D 寻龙补理气三件套', () => {
  it('① 引擎：config 三字段 + builder + 计数 + 两个构建落点', () => {
    const e = fs.readFileSync(ENGINE, 'utf8');
    for (const k of ['sandOrientation?:', 'luMaGuiRen?:', 'huangQuan?:']) expect(e).toContain(k);
    expect(e).toContain('private buildLiqiDirections(): void');
    // 构造期 + updateTerrain 各一次（否则报告晚到/切穴后不刷新）
    expect((e.match(/this\.buildLiqiDirections\(\);/g) ?? []).length).toBeGreaterThanOrEqual(2);
    for (const c of ['liqiRaysDrawn', 'huangQuanDrawn', 'sandOrientationLabels']) expect(e).toContain(c);
    // 三条要素都有绘制（射线 + 虚线）
    expect(e).toContain("type: dashed ? 'huangquan_ray' : 'liqi_ray'");
    expect(e).toContain('LineDashedMaterial');
    expect(e).toContain('砂体 青龙');
  });

  it('② 场景/面板接线（数据从派发层传到引擎）', () => {
    const s = fs.readFileSync(SCENE, 'utf8');
    expect(s).toContain('sandOrientation?:');
    expect(s).toContain('luMaGuiRen?:');
    expect(s).toContain('huangQuan?:');
    expect(s).toContain('sandOrientation: sandOrientation ?? null');
    const m = fs.readFileSync(MAPVIEW, 'utf8');
    expect(m).toContain('sandOrientation={sandOrientationData}');
    expect(m).toContain('luMaGuiRen={luMaGuiRenData}');
    expect(m).toContain('huangQuan={huangQuanData}');
  });

  it('③ 矩阵：3D 寻龙缺口清零（基线 missingDragon = []）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_yin_fourview_coverage.mjs', '--json'], { encoding: 'utf8' });
    const j = JSON.parse(out) as { gaps: { missingDragon: string[] } };
    expect(j.gaps.missingDragon).toEqual([]);
    expect(() => execFileSync(process.execPath, ['scripts/audit_yin_fourview_coverage.mjs', '--gate'], { encoding: 'utf8' })).not.toThrow();
  });
});
