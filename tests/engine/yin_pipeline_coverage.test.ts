/**
 * 阴宅寻龙三级对账审计测试（阶段0）
 *
 * 1) 一级死规则审计可运行且结构合法；
 * 2) 二级/三级静态快照的漂移检测：审计模块中的键名清单必须与
 *    yin/index.ts details 字面量、FengshuiYinPanel props 源码保持同步，
 *    否则本测试失败提示更新 pipeline_coverage.ts 快照。
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  auditPassageTokenCoverage,
  auditDetailsCoverage,
  auditViewPropsGap,
  ENGINE_DETAILS_KEYS,
  PANEL_CONSUMED_KEYS,
  VIEW_PROPS,
} from '../../src/engine/fengshui/yin/audit/pipeline_coverage';

const ROOT = path.resolve(__dirname, '..', '..');
const yinIndexSrc = fs.readFileSync(path.join(ROOT, 'src/engine/fengshui/yin/index.ts'), 'utf-8');
// 阶段1-11 面板拆分后，“面板层源码”= 主文件 + yin/ 子目录全部拆分件拼接（消费点已散布）
const panelSrc = [
  'src/components/panels/FengshuiYinPanel.tsx',
  'src/components/panels/yin/useYinDerived.ts',
  'src/components/panels/yin/YinResultsPanel.tsx',
  'src/components/panels/yin/YinToolbar.tsx',
  'src/components/panels/yin/YinMapView.tsx',
  'src/components/panels/yin/YinPanelOverlays.tsx',
  'src/components/panels/yin/useYinAnalysis.ts',
  'src/components/panels/yin/useCesiumScene.ts',
  'src/components/panels/yin/useYinMapInteractions.ts',
].map(p => fs.readFileSync(path.join(ROOT, p), 'utf-8')).join('\n');

describe('一级：条文→引擎 死规则审计', () => {
  const r = auditPassageTokenCoverage();

  it('存在阴宅适用 rule 条文且审计可运行', () => {
    expect(r.yinRulePassages).toBeGreaterThan(100);
    expect(r.tokenPoolSize).toBeGreaterThan(80);
  });

  it('死规则条目结构合法（含未覆盖 token 明细）', () => {
    for (const d of r.deadRules) {
      expect(d.id).toBeTruthy();
      expect(d.uncovered.length).toBeGreaterThan(0);
    }
  });

  it('可触发规则数不回退（阶段0 实测基线：4845 条中 384 条可触发，7.9%）', () => {
    // 当前契约接通现状的不回退基线；接通高频 token 后应同步上调
    expect(r.coveredRules).toBeGreaterThanOrEqual(380);
    expect(r.deadRules.length).toBeLessThanOrEqual(4470);
  });
});

describe('二级：引擎→报告 快照漂移检测', () => {
  it('ENGINE_DETAILS_KEYS 与 yin/index.ts details 字面量保持同步', () => {
    // details 字面量位于 analyzeYinHouse 内，每个键以 `key:` 形式出现
    const missing = ENGINE_DETAILS_KEYS.filter(k => !new RegExp(`\\b${k}\\s*:`).test(yinIndexSrc));
    expect(missing, `快照键在 yin/index.ts 中已消失，请更新 pipeline_coverage.ts: ${missing.join(',')}`).toEqual([]);
  });

  it('PANEL_CONSUMED_KEYS 均在面板源码中出现', () => {
    const missing = PANEL_CONSUMED_KEYS.filter(k => !panelSrc.includes(k));
    expect(missing, `快照键在 FengshuiYinPanel.tsx 中已消失: ${missing.join(',')}`).toEqual([]);
  });

  it('幽灵键清单：阶段五批3 裁决后应清零', () => {
    const r = auditDetailsCoverage();
    // 阶段0 基线 6 个幽灵键（demGrid/nineStarDirections/yuanChenWater/suiLongWater/qinXing/bestPointsDetails）
    // 裁决（2026-08-31）：demGrid→dem、bestPointsDetails→bestPoints、qinXing→dragonFeatures.guanGuiQinYao(禽星)
    // 三个修复；nineStarDirections/yuanChenWater/suiLongWater 死读取删除，清单应清零
    expect(r.phantomConsumed).toEqual([]);
    expect(r.computedNotDisplayed.length).toBe(0); // 展示补齐后全部 15+ 键均被消费
  });
});

describe('三级：报告→三视图 props 差集', () => {
  it('VIEW_PROPS 快照与面板源码同步（抽查每视图全部 props 名存在）', () => {
    for (const [view, props] of Object.entries(VIEW_PROPS)) {
      const src = view === 'dragonFlythrough'
        ? fs.readFileSync(path.join(ROOT, 'src/components/visualizations/DragonFlythrough.tsx'), 'utf-8')
        : panelSrc;
      const missing = props.filter(p => !src.includes(p));
      expect(missing, `${view} 快照 props 源码中不存在: ${missing.join(',')}`).toEqual([]);
    }
  });

  it('已知缺口：3D 场景缺 luMaGuiRen/huangQuan/nineStarData', () => {
    const r = auditViewPropsGap();
    expect(r.missing.yinScene3D).toEqual(
      expect.arrayContaining(['luMaGuiRen', 'huangQuan', 'nineStarData']),
    );
    // 2D 全量视图应为最全（缺口最少）
    expect(r.missing.terrainMap2D.length).toBeLessThanOrEqual(r.missing.yinScene3D.length);
  });
});
