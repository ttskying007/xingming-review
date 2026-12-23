/**
 * R6-3 图层同步 — 2D/3D/寻龙/卫星四视图共享图层状态
 *
 * 解决的问题：
 *   - 2D Leaflet 地图使用中文名（龙脉/穴位/四象...）
 *   - 3D Three.js 场景使用英文 YinLayerType（dragonVeins/xuePoints/fourSymbols...）
 *   - 切换视图时图层状态丢失
 *
 * 方案：
 *   1. LAYER_MAP 双向映射（中文 ↔ YinLayerType）
 *   2. useSyncedLayers hook 包装 useYinDerived 共享状态
 *   3. toYinLayerState / fromYinLayerState 批量转换
 *
 * 使用：
 *   const { layers, toggleLayer, yinLayerState } = useSyncedLayers();
 *   // yinLayerState 直接传给 YinTerrain3DScene
 */

import type { YinLayerType } from './yin_terrain_3d_engine';

// ═══════════════════════════════════════
// 图层映射表（中文 ↔ YinLayerType）
// ═══════════════════════════════════════

/**
 * 2D 中文图层名 → 3D YinLayerType 映射
 * 一对多时取主图层（如"罗盘"映射到 compass，compassClassic 由独立开关控制）
 */
export const LAYER_MAP_ZH_TO_EN: Record<string, YinLayerType> = {
  '龙脉': 'dragonVeins',
  '寻龙': 'landmarks',       // 寻龙要素（过峡/束气/入首/护砂/帐）→ landmarks 图层
  '穴位': 'xuePoints',
  '四象': 'fourSymbols',
  '水法': 'water',
  '砂手': 'dragonVeins',     // 砂手归入龙脉（sand 级别）
  '朝案山': 'landmarks',
  '明堂': 'landmarks',
  '罗城': 'envFeatures',
  '河流': 'water',
  '道路': 'roads',
  '湖泊': 'water',
  '标注': 'envFeatures',
  '罗盘': 'compass',
  '形家': 'xingjia',        // M2-T2.3 形家要素标注图层（四视图同步）
};

/**
 * 3D YinLayerType → 2D 中文图层名 反向映射
 * （G62：compassClassic 已无 2D 中文入口，仅引擎内部保留渲染能力，故不列入）
 */
export const LAYER_MAP_EN_TO_ZH: Partial<Record<YinLayerType, string>> = {
  'terrain': '地形',
  'dragonVeins': '龙脉',
  'xuePoints': '穴位',
  'fourSymbols': '四象',
  'water': '水法',
  'compass': '罗盘',
  'qiParticles': '龙气',
  'mountains': '朝案山',
  'gorges': '过峡',
  'landmarks': '寻龙',
  'qiField': '气场',
  'xueHeatmap': '穴场热力',
  'roads': '道路',
  'envFeatures': '标注',
  'xingjia': '形家',
};

// ═══════════════════════════════════════
// 转换函数
// ═══════════════════════════════════════

/**
 * 2D 中文图层状态 → 3D YinLayerType 状态
 * @param zhLayers 2D 图层开关（如 { '龙脉': true, '穴位': true, '罗盘': false }）
 * @returns 3D 图层开关（如 { dragonVeins: true, xuePoints: true, compass: false }）
 */
export function toYinLayerState(zhLayers: Record<string, boolean>): Record<YinLayerType, boolean> {
  const result = {} as Record<YinLayerType, boolean>;

  // 先初始化所有 3D 图层为 false
  const allTypes: YinLayerType[] = [
    'terrain', 'dragonVeins', 'xuePoints', 'fourSymbols',
    'water', 'compass', 'compassClassic', 'qiParticles',
    'mountains', 'gorges', 'landmarks', 'qiField', 'xueHeatmap',
    'roads', 'envFeatures', 'xingjia',
  ];
  for (const t of allTypes) result[t] = false;

  // 地形始终开启
  result.terrain = true;

  // 映射 2D → 3D
  for (const [zhName, visible] of Object.entries(zhLayers)) {
    const enType = LAYER_MAP_ZH_TO_EN[zhName];
    if (enType) {
      result[enType] = visible;
    }
  }

  return result;
}

/**
 * 3D YinLayerType 状态 → 2D 中文图层状态
 */
export function fromYinLayerState(enLayers: Record<YinLayerType, boolean>): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  for (const [zhName, enType] of Object.entries(LAYER_MAP_ZH_TO_EN)) {
    result[zhName] = enLayers[enType] ?? false;
  }
  return result;
}

/**
 * 获取图层的默认可见性（与 FengshuiYinPanel 初始值对齐）
 */
export function getDefaultLayers(): Record<string, boolean> {
  const names = [
    '龙脉', '寻龙', '穴位', '四象', '水法', '砂手', '朝案山', '明堂',
    '罗城', '河流', '道路', '湖泊', '标注', '罗盘',
    '形家',
  ];
  return Object.fromEntries(names.map((k, i) => [k, i < 13]));
  // 罗盘/形家 默认关闭
}

/**
 * 3D 场景默认图层可见性
 */
export function getDefaultYinLayerState(): Record<YinLayerType, boolean> {
  return toYinLayerState(getDefaultLayers());
}
