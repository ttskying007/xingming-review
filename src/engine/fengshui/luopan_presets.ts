/**
 * 18种罗盘盘面预设 — 每种预设 = 图层组合 + 中心指示 + 说明
 *
 * 阳宅组（9种）：玄空盘 / 三元盘 / 玄空飞星盘 / 八宅风水盘 / 向山九宫盘 /
 *                 奇门遁甲盘 / 九星翻卦盘 / 九星八宅翻卦盘 / 二十九层综合盘
 * 阴宅组（9种）：三合盘 / 十二长生水法盘 / 龙门八局盘 / 排龙诀盘 / 杨公线盘 /
 *                 透地奇门盘 / 辅星水法盘 / 金玉锁关盘 / 三十八层综合盘
 *
 * 每预设列出参与层 id（从 LUOPAN_33_LAYERS 中选取），渲染时按预设过滤可见层。
 */

export interface LuopanPreset {
  id: string;
  name: string;
  group: 'yang' | 'yin';
  description: string;
  /** 参与此盘面的图层 id 列表（从 LUOPAN_33_LAYERS 中选取） */
  layerIds: number[];
}

export const LUOPAN_18_PRESETS: LuopanPreset[] = [
  // ═══════════════════════════════════════
  // 阳宅组
  // ═══════════════════════════════════════
  {
    id: 'xuankong',
    name: '玄空盘',
    group: 'yang',
    description: '玄空飞星盘，配九宫/二十四山/节气/天盘缝针/太阳到向，用于阳宅飞星排布与旺衰判断',
    layerIds: [1, 2, 3, 5, 6, 15, 21, 29, 30, 31, 33],
  },
  {
    id: 'sanyuan',
    name: '三元盘',
    group: 'yang',
    description: '三元罗盘，配三元龙/六十四卦/透地六十龙/地盘百二十分金，用于三元地理与卦气判断',
    layerIds: [1, 2, 5, 7, 8, 9, 11, 12, 21, 22, 26],
  },
  {
    id: 'xuankong_feixing',
    name: '玄空飞星盘',
    group: 'yang',
    description: '玄空飞星专用盘，九宫/洛书/天盘缝针/太阳到向/紫白飞星，聚焦飞星布盘',
    layerIds: [1, 3, 5, 15, 21, 29, 31, 33],
  },
  {
    id: 'bazhai',
    name: '八宅风水盘',
    group: 'yang',
    description: '八宅风水专用盘，配龙门八局/劫曜煞/二十四节气/紫白，用于八宅游年星分布',
    layerIds: [1, 3, 5, 6, 21, 29, 30, 33],
  },
  {
    id: 'xiangshan_jiugong',
    name: '向山九宫盘',
    group: 'yang',
    description: '向山九宫飞星盘，以向首定九宫排布，配天盘缝针/太阳到向',
    layerIds: [1, 3, 5, 15, 21, 29, 31],
  },
  {
    id: 'qimen',
    name: '奇门遁甲盘',
    group: 'yang',
    description: '奇门遁甲专用盘，配先天八卦/二十四天星/人盘中针/十二星次/分野/二十八宿',
    layerIds: [1, 2, 4, 5, 6, 9, 13, 14, 19, 21],
  },
  {
    id: 'fangua',
    name: '九星翻卦盘',
    group: 'yang',
    description: '九星翻卦盘，配六十四卦/九星/三元/穿山七十二龙，用于翻卦九星判断',
    layerIds: [1, 2, 5, 7, 8, 21, 22, 25, 26],
  },
  {
    id: 'fangua_bazhai',
    name: '九星八宅翻卦盘',
    group: 'yang',
    description: '九星八宅综合盘，翻卦九星与八宅游星并见，配龙门八局/劫曜煞',
    layerIds: [1, 3, 5, 21, 22, 25, 26, 29, 30],
  },
  {
    id: 'zonghe_29',
    name: '二十九层综合盘',
    group: 'yang',
    description: '阳宅综合盘，含二十九层核心信息，从先天八卦到珠宝线标识，阳宅通用',
    layerIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
  },

  // ═══════════════════════════════════════
  // 阴宅组
  // ═══════════════════════════════════════
  {
    id: 'sanhe',
    name: '三合盘',
    group: 'yin',
    description: '三合风水专用盘，配三合四大局/地盘正针/人盘中针/天盘缝针/穿山七十二龙/透地六十龙',
    layerIds: [1, 5, 7, 8, 9, 11, 15, 17, 21],
  },
  {
    id: 'shier_changsheng',
    name: '十二长生水法盘',
    group: 'yin',
    description: '十二长生水法盘，配长生十二宫/天盘缝针/盈缩六十龙/浑天星度五行/二十八宿度数',
    layerIds: [1, 5, 7, 8, 15, 17, 18, 19, 21],
  },
  {
    id: 'longmen_baju',
    name: '龙门八局盘',
    group: 'yin',
    description: '龙门八局风水盘，配龙门八局/劫曜煞/太阳到向/人盘中针/天盘缝针',
    layerIds: [1, 5, 9, 15, 21, 29, 30, 31],
  },
  {
    id: 'pailong_jue',
    name: '排龙诀盘',
    group: 'yin',
    description: '排龙诀专用盘，配穿山七十二龙/透地六十龙/六十四卦卦名卦象/透地六十分金',
    layerIds: [1, 5, 7, 8, 11, 12, 21, 22, 23],
  },
  {
    id: 'yanggong_xian',
    name: '杨公线盘',
    group: 'yin',
    description: '杨公风水线法盘，配穿山七十二龙/百二十分金/透地六十龙/珠宝线标识/人盘中针',
    layerIds: [1, 5, 7, 8, 9, 11, 15, 17, 21, 28],
  },
  {
    id: 'toudi_qimen',
    name: '透地奇门盘',
    group: 'yin',
    description: '透地奇门盘，配透地六十龙/六十分金/穿山七十二龙/十二星次/分野，阴宅奇门通用',
    layerIds: [1, 5, 7, 9, 11, 12, 13, 14, 21],
  },
  {
    id: 'fuxing_shuifa',
    name: '辅星水法盘',
    group: 'yin',
    description: '辅星水法盘，配人盘中针/天盘缝针/浑天星度五行/二十八宿度数吉凶，辅星水法判断',
    layerIds: [1, 5, 9, 15, 17, 18, 19, 20, 21],
  },
  {
    id: 'jinyu_suoguan',
    name: '金玉锁关盘',
    group: 'yin',
    description: '金玉锁关盘，配穿山七十二龙/百二十分金/透地六十龙/384爻分金/珠宝线',
    layerIds: [1, 5, 7, 8, 9, 11, 21, 22, 27, 28],
  },
  {
    id: 'zonghe_38',
    name: '三十八层综合盘',
    group: 'yin',
    description: '阴宅综合盘，含全部三十三层信息，阴宅通用',
    layerIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33],
  },
];

/** 按盘面 id 查找预设 */
export function getPresetById(id: string): LuopanPreset | undefined {
  return LUOPAN_18_PRESETS.find(p => p.id === id);
}

/** 按分组获取盘面列表 */
/**
 * 按分组取罗盘预设。
 *
 * @unwired 已知未接线（B4847）：罗盘面板直接消费 `LUOPAN_PRESETS` 全表并按需过滤，
 * 分组便捷查询无读者。
 */
export function getPresetsByGroup(group: 'yang' | 'yin'): LuopanPreset[] {
  return LUOPAN_18_PRESETS.filter(p => p.group === group);
}