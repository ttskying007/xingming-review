/**
 * S13h：3D 视图寻龙深化 8 开关接入（YinToolbar → YinMapView → YinTerrain3DScene → 引擎）
 *
 * 背景（三视角 review 建议项）：YinToolbar 寻龙深化组 8 个开关（出脉/入首/星峰/龙格/三落/七要/
 * 水口砂/官鬼禽曜）此前只驱动 2D 图层，3D buildDragonDeepMarks 恒渲染——"只算不画"铁律的反向
 * 缺口（算了也画了，但开关管不住）。
 *
 * 修复：引擎新增 deepMarksLayers 配置 + deepMarkSubGroup 子组注册 + setDeepMarkLayers 运行时切换；
 * YinTerrain3DScene 新增 layers prop 透传；YinMapView 把 2D 同款 layers 传给 3D 场景。
 *
 * 断言方式：3D 引擎强依赖 WebGLRenderer + DOM，无法在 vitest node 实例化，
 * 故采用源码级静态断言（与 yin_liftm_fix.test.ts 同模式）。
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const ROOT = path.resolve(__dirname, '..', '..');
const engineSrc = fs.readFileSync(
  path.join(ROOT, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);
const sceneSrc = fs.readFileSync(
  path.join(ROOT, 'src/components/visualizations/YinTerrain3DScene.tsx'),
  'utf-8',
);
const mapViewSrc = fs.readFileSync(
  path.join(ROOT, 'src/components/panels/yin/YinMapView.tsx'),
  'utf-8',
);
const toolbarSrc = fs.readFileSync(
  path.join(ROOT, 'src/components/panels/yin/YinToolbar.tsx'),
  'utf-8',
);
const terrainMapSrc = fs.readFileSync(
  path.join(ROOT, 'src/components/visualizations/TerrainMap.tsx'),
  'utf-8',
);

/** 寻龙深化组 8 开关 key（与 YinToolbar LAYER_GROUPS 契约） */
const DEEP_MARK_KEYS = ['出脉', '入首', '星峰', '龙格', '三落', '七要', '水口砂', '官鬼禽曜'];

describe('S13h：YinToolbar 寻龙深化组 8 开关定义完整', () => {
  it('LAYER_GROUPS 含"寻龙深化"分组且 8 个 key 与契约严格同名', () => {
    const groupStart = toolbarSrc.indexOf("group: '寻龙深化'");
    expect(groupStart, '寻龙深化分组存在').toBeGreaterThan(-1);
    // 分组块到下一分组/数组结束（以 "],\n  }," 或组定义结束为准，取到 LAYER_GROUPS 结尾）
    const groupEnd = toolbarSrc.indexOf('];', groupStart);
    const block = toolbarSrc.slice(groupStart, groupEnd);
    for (const key of DEEP_MARK_KEYS) {
      expect(block, `分组块含 key=${key}`).toContain(`key: '${key}'`);
    }
  });
});

describe('S13h：2D 端 renderDragonDeepFeatures 消费同名 key', () => {
  it('TerrainMap 对 8 个 key 均有 getGroup 消费（2D/3D 契约一致）', () => {
    for (const key of DEEP_MARK_KEYS) {
      expect(terrainMapSrc, `2D getGroup('${key}')`).toContain(`getGroup('${key}')`);
    }
  });
});

describe('S13h：引擎 deepMarkSubGroup 覆盖全部 8 个 key', () => {
  it('deepMarkSubGroup 注册 8 个 key（出脉/星峰/龙格/三落/七要/水口砂/官鬼禽曜 在 buildDragonDeepMarks，入首在 buildDragonFeatureMarks）', () => {
    for (const key of DEEP_MARK_KEYS) {
      expect(engineSrc, `引擎 deepMarkSubGroup('${key}')`).toContain(`this.deepMarkSubGroup('${key}', group)`);
    }
  });

  it('deepMarkSubGroup 以 deepMarksLayers 驱动初始可见性（key 缺省=可见）', () => {
    expect(engineSrc).toContain('sub.visible = this.config.deepMarksLayers[key] !== false');
  });

  it('setDeepMarkLayers 方法存在且更新 config 与子组可见性', () => {
    expect(engineSrc).toContain('setDeepMarkLayers(layers: Record<string, boolean>): void {');
    expect(engineSrc).toContain('this.config.deepMarksLayers = { ...this.config.deepMarksLayers, ...layers }');
    expect(engineSrc).toContain('this.deepMarkGroups.get(key)');
  });

  it('updateTerrain 支持 deepMarksLayers 增量更新（dem 重建后开关状态不丢）', () => {
    /**
     * B4027 在 updateTerrain 的 Pick<> 里追加了 `'advisoryMarks'` ⇒ 原先钉死一整行的字面量不再匹配。
     * 锁**能力**：这些键都必须出现在 updateTerrain 的允许更新列表里。
     */
    for (const key of ['osmWaterBodies', 'osmRoads', 'osmStructures', 'envFeatures', 'deepMarksLayers', 'advisoryMarks']) {
      expect(engineSrc).toContain(`'${key}'`);
    }
  });

  it('dispose/updateTerrain 清理 deepMarkGroups 引用防泄漏', () => {
    expect(engineSrc).toContain('this.deepMarkGroups.clear()');
  });
});

describe('S13h：YinTerrain3DScene 透传 layers 到引擎', () => {
  it('props 接口声明 layers（与 2D TerrainMap 同款对象）', () => {
    expect(sceneSrc).toContain('layers?: Record<string, boolean>;');
  });

  it('引擎创建与 updateTerrain 均传 deepMarksLayers', () => {
    const createCount = (sceneSrc.match(/deepMarksLayers: layers,/g) ?? []).length;
    expect(createCount).toBeGreaterThanOrEqual(2); // 构造 + updateTerrain 两处
  });

  it('layers 变化时运行时同步 setDeepMarkLayers（免重建）', () => {
    expect(sceneSrc).toContain('engineRef.current.setDeepMarkLayers(layers)');
  });
});

describe('S13h：YinMapView 将 2D layers 传给 3D 场景', () => {
  it('YinTerrain3DSceneLazy 接收 layers prop（与 2D TerrainMap 同源）', () => {
    // 3D 分支（3d-dragon）必须传 layers；2D/MapLibre3D 分支原本就有
    const dragonBranchStart = mapViewSrc.indexOf('viewMode === \'3d-dragon\'');
    expect(dragonBranchStart, '3d-dragon 分支存在').toBeGreaterThan(-1);
    const dragonBranchEnd = mapViewSrc.indexOf('viewMode === \'3d\'', dragonBranchStart);
    const block = mapViewSrc.slice(dragonBranchStart, dragonBranchEnd);
    expect(block, '3D 寻龙分支传 layers').toContain('layers={layers}');
  });
});
