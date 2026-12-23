/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 催动物品视觉目录（remedy_visual_catalog）— W4c 扩展
 *
 * 30+ 催动物品专属 3D 造型参数：物品 → 几何组合/材质类/旋转轴/离地高度/吊顶挂法。
 * 数据驱动 House3DScene 渲染（由「可辨识网格体」升级为专属造型）。
 *
 * 结构：
 *  - id: 唯一标识
 *  - keywords: 匹配关键字（与 PlacementPlan.item 模糊匹配）
 *  - visualKind: 材质类（fengshui_materials RemedyVisualKind）
 *  - parts: 几何部件数组（kind + 尺寸比例 + 相对偏移 + 旋转）
 *  - defaultHeightCm: 默认离地高度（落地摆件 0，挂墙 160-180，吊顶 230-260）
 *  - mount: 摆放方式（floor 落地 / wall 挂墙 / ceiling 吊顶 / shelf 台面）
 *  - rotationAxis: 旋转轴（供交互旋转）
 *  - scale: 整体缩放（相对基准尺寸）
 *  - 依据: 古籍/行业惯例引用
 */

export type CatalogMount = 'floor' | 'wall' | 'ceiling' | 'shelf';

export interface CatalogPart {
  kind: 'box' | 'cylinder' | 'sphere' | 'cone' | 'torus' | 'ring' | 'plane' | 'circle' | 'icosa' | 'octa';
  size: [number, number, number];   // 盒: 宽高深；圆柱: 半径上/半径下/高；球: r; 锥: r/高; 环: r/t
  pos?: [number, number, number];   // 相对父组偏移（米，场景单位）
  rot?: [number, number, number];   // 欧拉角（弧度）
  color?: string;                   // 覆盖材质色
  /** 特殊细节标记 */
  detail?: 'fish' | 'coin' | 'dragon' | 'turtle' | 'pagoda-tip' | 'plant' | 'water' | 'glow';
}

export interface RemedyVisualSpec {
  id: string;
  keywords: string[];
  visualKind: string;              // RemedyVisualKind 名（glass-blue/crystal/mirror/red-cloth/pink-plant/wood/bronze/gold/stone）
  parts: CatalogPart[];
  defaultHeightCm: number;
  mount: CatalogMount;
  rotationAxis: 'y' | 'x' | 'z';
  scale: number;
  basis: string;
}

/** 目录总表（30+ 物品） */
export const REMEDY_VISUAL_CATALOG: RemedyVisualSpec[] = [
  {
    id: 'pi_xiu', keywords: ['貔貅'],
    visualKind: 'bronze',
    parts: [
      { kind: 'box', size: [0.34, 0.1, 0.18], pos: [0, 0.05, 0] },        // 身体
      { kind: 'sphere', size: [0.09, 0, 0], pos: [0.16, 0.14, 0] },       // 头
      { kind: 'cone', size: [0.06, 0.12, 0], pos: [0.24, 0.16, 0], rot: [0, 0, -1.4] }, // 嘴
      { kind: 'cone', size: [0.05, 0.1, 0], pos: [0.2, 0.2, 0.08] },      // 角
      { kind: 'cone', size: [0.05, 0.1, 0], pos: [0.2, 0.2, -0.08] },     // 角
      { kind: 'box', size: [0.06, 0.06, 0.12], pos: [-0.14, 0.13, 0] },   // 尾
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '《通书》貔貅招财进宝，头朝门向外，尾向内',
  },
  {
    id: 'jin_chan', keywords: ['金蟾', '蟾'],
    visualKind: 'bronze',
    parts: [
      { kind: 'sphere', size: [0.16, 0, 0], pos: [0, 0.08, 0] },          // 身
      { kind: 'sphere', size: [0.07, 0, 0], pos: [0.1, 0.15, 0] },        // 头
      { kind: 'circle', size: [0.1, 0, 0], pos: [0.16, 0.12, 0], rot: [0, 0.8, 0] }, // 钱
      { kind: 'sphere', size: [0.03, 0, 0], pos: [0.14, 0.2, 0.04] },     // 眼
      { kind: 'sphere', size: [0.03, 0, 0], pos: [0.14, 0.2, -0.04] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 0.9,
    basis: '金蟾口衔金钱，宜对门摆放（招财）',
  },
  {
    id: 'crystal_ball', keywords: ['水晶球', '水晶'],
    visualKind: 'crystal',
    parts: [
      { kind: 'sphere', size: [0.14, 0, 0], pos: [0, 0.14, 0], detail: 'glow' },
      { kind: 'cylinder', size: [0.06, 0.06, 0.02], pos: [0, 0.02, 0] },  // 底座
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '水晶球聚气凝神，五行按色（白=金/紫=火/黄=土/绿=木/蓝=水）',
  },
  {
    id: 'crystal_cave', keywords: ['水晶洞'],
    visualKind: 'crystal',
    parts: [
      { kind: 'cone', size: [0.16, 0.2, 0], pos: [0, 0.1, 0] },
      { kind: 'cone', size: [0.1, 0.16, 0], pos: [0.05, 0.16, 0.03], rot: [0, 0.5, 0.3] },
      { kind: 'cone', size: [0.1, 0.14, 0], pos: [-0.05, 0.15, -0.02], rot: [0, -0.5, -0.3] },
      { kind: 'box', size: [0.2, 0.02, 0.2], pos: [0, 0.02, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '紫水晶洞聚财，宜放财位',
  },
  {
    id: 'wudi_coins', keywords: ['五帝钱', '铜钱', '帝钱'],
    visualKind: 'gold',
    parts: [
      { kind: 'cylinder', size: [0.09, 0.09, 0.02], pos: [0, 0, 0], detail: 'coin' },
      { kind: 'cylinder', size: [0.09, 0.09, 0.02], pos: [0.11, 0, 0], detail: 'coin' },
      { kind: 'cylinder', size: [0.09, 0.09, 0.02], pos: [0.22, 0, 0], detail: 'coin' },
      { kind: 'cylinder', size: [0.09, 0.09, 0.02], pos: [-0.11, 0, 0], detail: 'coin' },
      { kind: 'cylinder', size: [0.09, 0.09, 0.02], pos: [-0.22, 0, 0], detail: 'coin' },
    ],
    defaultHeightCm: 175, mount: 'wall', rotationAxis: 'y', scale: 1,
    basis: '五帝钱（顺治/康熙/雍正/乾隆/嘉庆）化煞招财，挂门楣或财位',
  },
  {
    id: 'wencang_ta', keywords: ['文昌塔'],
    visualKind: 'wood',
    parts: [
      { kind: 'cylinder', size: [0.14, 0.16, 0.12], pos: [0, -0.22, 0] },
      { kind: 'cylinder', size: [0.12, 0.14, 0.12], pos: [0, -0.09, 0] },
      { kind: 'cylinder', size: [0.1, 0.12, 0.12], pos: [0, 0.04, 0] },
      { kind: 'cylinder', size: [0.08, 0.1, 0.12], pos: [0, 0.17, 0] },
      { kind: 'cylinder', size: [0.06, 0.08, 0.12], pos: [0, 0.3, 0] },
      { kind: 'cone', size: [0.06, 0.14, 0], pos: [0, 0.42, 0], detail: 'pagoda-tip' },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '文昌塔（九层）利文运，宜放书桌文昌位',
  },
  {
    id: 'taomu_jian', keywords: ['桃木剑'],
    visualKind: 'wood',
    parts: [
      { kind: 'box', size: [0.5, 0.035, 0.08], pos: [0, 0, 0] },
      { kind: 'cone', size: [0.02, 0.08, 0], pos: [0.27, 0, 0] },
      { kind: 'cylinder', size: [0.05, 0.05, 0.015], pos: [0.2, 0, 0] },
      { kind: 'box', size: [0.07, 0.05, 0.02], pos: [-0.24, 0, 0] },
    ],
    defaultHeightCm: 190, mount: 'wall', rotationAxis: 'y', scale: 1,
    basis: '桃木剑镇宅化煞，宜挂卧室门楣或煞位',
  },
  {
    id: 'taishan_shi', keywords: ['泰山石敢当', '泰山石'],
    visualKind: 'stone',
    parts: [
      { kind: 'box', size: [0.26, 0.5, 0.1], pos: [0, 0.25, 0] },
      { kind: 'box', size: [0.3, 0.06, 0.14], pos: [0, 0.02, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 0.9,
    basis: '泰山石敢当镇煞辟邪，宜对煞位放置',
  },
  {
    id: 'copper_gourd', keywords: ['葫芦', '铜葫芦'],
    visualKind: 'bronze',
    parts: [
      { kind: 'sphere', size: [0.11, 0, 0], pos: [0, -0.06, 0] },
      { kind: 'sphere', size: [0.075, 0, 0], pos: [0, 0.08, 0] },
      { kind: 'cylinder', size: [0.015, 0.015, 0.04], pos: [0, 0.15, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '葫芦化病纳福，宜放床头或病位',
  },
  {
    id: 'bagua_mirror', keywords: ['八卦镜'],
    visualKind: 'mirror',
    parts: [
      { kind: 'circle', size: [0.16, 0, 0], pos: [0, 0, 0], rot: [0, 0, 0] },
      { kind: 'torus', size: [0.16, 0.02, 0], pos: [0, 0, 0] },
      { kind: 'box', size: [0.04, 0.04, 0.01], pos: [0.1, 0.1, 0] },
    ],
    defaultHeightCm: 200, mount: 'wall', rotationAxis: 'y', scale: 1,
    basis: '八卦镜化煞反射，宜挂煞方外墙（凸镜化煞/凹镜收气）',
  },
  {
    id: 'fish_tank', keywords: ['鱼缸'],
    visualKind: 'glass-blue',
    parts: [
      { kind: 'box', size: [0.5, 0.3, 0.28], pos: [0, 0.15, 0], detail: 'water' },
      { kind: 'box', size: [0.52, 0.02, 0.3], pos: [0, 0.01, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '鱼缸招财（风水轮流转），忌放卧室/神位旁',
  },
  {
    id: 'fortune_tree', keywords: ['招财树', '发财树', '金钱树'],
    visualKind: 'wood',
    parts: [
      { kind: 'cylinder', size: [0.04, 0.06, 0.25], pos: [0, 0.12, 0] },
      { kind: 'sphere', size: [0.18, 0, 0], pos: [0, 0.34, 0], detail: 'plant' },
      { kind: 'sphere', size: [0.12, 0, 0], pos: [0.12, 0.3, 0.06], detail: 'plant' },
      { kind: 'sphere', size: [0.1, 0, 0], pos: [-0.1, 0.28, -0.05], detail: 'plant' },
      { kind: 'cylinder', size: [0.09, 0.11, 0.03], pos: [0, 0.02, 0] }, // 盆
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '发财树招财旺财，宜放财位或客厅',
  },
  {
    id: 'bamboo', keywords: ['富贵竹', '竹子', '竹'],
    visualKind: 'pink-plant',
    parts: [
      { kind: 'cylinder', size: [0.015, 0.015, 0.3], pos: [0, 0.15, 0] },
      { kind: 'cylinder', size: [0.015, 0.015, 0.28], pos: [0.05, 0.14, 0.02] },
      { kind: 'cylinder', size: [0.015, 0.015, 0.26], pos: [-0.05, 0.13, -0.02] },
      { kind: 'cylinder', size: [0.07, 0.09, 0.04], pos: [0, 0.02, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '富贵竹节节高升（水养），宜放文昌位',
  },
  {
    id: 'green_plant', keywords: ['绿萝', '植物', '盆栽'],
    visualKind: 'pink-plant',
    parts: [
      { kind: 'cylinder', size: [0.03, 0.04, 0.15], pos: [0, 0.08, 0] },
      { kind: 'sphere', size: [0.14, 0, 0], pos: [0, 0.24, 0], detail: 'plant' },
      { kind: 'sphere', size: [0.1, 0, 0], pos: [0.09, 0.2, 0.04], detail: 'plant' },
      { kind: 'cylinder', size: [0.08, 0.1, 0.04], pos: [0, 0.02, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '绿植生旺气，忌放卧室过多',
  },
  {
    id: 'caishen', keywords: ['财神', '财神像'],
    visualKind: 'gold',
    parts: [
      { kind: 'box', size: [0.2, 0.4, 0.1], pos: [0, 0.2, 0] },
      { kind: 'sphere', size: [0.08, 0, 0], pos: [0, 0.43, 0] },
      { kind: 'cone', size: [0.05, 0.1, 0], pos: [0, 0.5, 0] },
      { kind: 'box', size: [0.24, 0.02, 0.14], pos: [0, 0.02, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 0.95,
    basis: '财神像宜高不宜低，面向屋内',
  },
  {
    id: 'guan_yin', keywords: ['观音', '观音像'],
    visualKind: 'gold',
    parts: [
      { kind: 'box', size: [0.18, 0.36, 0.08], pos: [0, 0.18, 0] },
      { kind: 'sphere', size: [0.07, 0, 0], pos: [0, 0.4, 0] },
      { kind: 'box', size: [0.1, 0.03, 0.14], pos: [0, 0.44, 0] }, // 莲台
      { kind: 'box', size: [0.22, 0.02, 0.16], pos: [0, 0.02, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 0.95,
    basis: '观音像宜清净高处，忌对厕所',
  },
  {
    id: 'door_gods', keywords: ['门神'],
    visualKind: 'red-cloth',
    parts: [
      { kind: 'box', size: [0.06, 0.3, 0.015], pos: [-0.15, 0.15, 0] },
      { kind: 'box', size: [0.06, 0.3, 0.015], pos: [0.15, 0.15, 0] },
    ],
    defaultHeightCm: 160, mount: 'wall', rotationAxis: 'y', scale: 1,
    basis: '门神贴门，镇宅辟邪（秦琼/尉迟恭）',
  },
  {
    id: 'red_carpet', keywords: ['地毯', '红地毯'],
    visualKind: 'red-cloth',
    parts: [
      { kind: 'plane', size: [0.7, 0.45, 0], pos: [0, 0.005, 0], rot: [-Math.PI / 2, 0, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '红地毯迎贵纳吉，宜门口',
  },
  {
    id: 'knot', keywords: ['中国结'],
    visualKind: 'red-cloth',
    parts: [
      { kind: 'torus', size: [0.06, 0.012, 0], pos: [0, 0, 0] },
      { kind: 'torus', size: [0.06, 0.012, 0], pos: [0, 0.05, 0] },
      { kind: 'torus', size: [0.06, 0.012, 0], pos: [0, 0.1, 0] },
      { kind: 'cone', size: [0.04, 0.08, 0], pos: [0, -0.12, 0], rot: [Math.PI, 0, 0] },
    ],
    defaultHeightCm: 200, mount: 'wall', rotationAxis: 'y', scale: 1,
    basis: '中国结吉祥如意，宜挂客厅/门口',
  },
  {
    id: 'lantern', keywords: ['灯笼'],
    visualKind: 'red-cloth',
    parts: [
      { kind: 'sphere', size: [0.1, 0, 0], pos: [0, 0, 0] },
      { kind: 'cylinder', size: [0.03, 0.03, 0.06], pos: [0, -0.11, 0] },
      { kind: 'cylinder', size: [0.02, 0.02, 0.05], pos: [0, 0.12, 0] },
    ],
    defaultHeightCm: 240, mount: 'ceiling', rotationAxis: 'y', scale: 1,
    basis: '灯笼喜庆兴旺，宜门口/玄关吊挂',
  },
  {
    id: 'screen', keywords: ['屏风', '影壁'],
    visualKind: 'wood',
    parts: [
      { kind: 'box', size: [0.8, 0.6, 0.06], pos: [0, 0.3, 0] },
      { kind: 'box', size: [0.82, 0.04, 0.08], pos: [0, 0.02, 0] },
      { kind: 'box', size: [0.82, 0.04, 0.08], pos: [0, 0.6, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '屏风挡煞聚气（藏风聚气），宜玄关',
  },
  {
    id: 'tortoise', keywords: ['龟', '乌龟', '貔貅龟'],
    visualKind: 'bronze',
    parts: [
      { kind: 'sphere', size: [0.13, 0, 0], pos: [0, 0.07, 0] },
      { kind: 'sphere', size: [0.06, 0, 0], pos: [0.14, 0.1, 0] },
      { kind: 'box', size: [0.05, 0.03, 0.12], pos: [0.12, 0.06, 0] },
      { kind: 'box', size: [0.05, 0.03, 0.12], pos: [0.12, 0.06, 0.03] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 0.9,
    basis: '长寿龟延年益寿，宜放东方（青龙位）',
  },
  {
    id: 'kirin', keywords: ['麒麟'],
    visualKind: 'bronze',
    parts: [
      { kind: 'box', size: [0.36, 0.12, 0.16], pos: [0, 0.06, 0] },
      { kind: 'sphere', size: [0.1, 0, 0], pos: [0.18, 0.16, 0] },
      { kind: 'cone', size: [0.06, 0.14, 0], pos: [0.24, 0.18, 0], rot: [0, 0, -1.2] },
      { kind: 'box', size: [0.07, 0.07, 0.12], pos: [-0.16, 0.15, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '麒麟送子/镇宅，宜放客厅',
  },
  {
    id: 'gold_fish', keywords: ['金鱼', '锦鲤'],
    visualKind: 'glass-blue',
    parts: [
      { kind: 'box', size: [0.4, 0.16, 0.24], pos: [0, 0.08, 0], detail: 'water' },
      { kind: 'box', size: [0.42, 0.02, 0.26], pos: [0, 0.01, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '金鱼缸招财，鱼数宜 6/8/9 尾',
  },
  {
    id: 'money_box', keywords: ['聚宝盆', '聚财盆'],
    visualKind: 'gold',
    parts: [
      { kind: 'sphere', size: [0.14, 0, 0], pos: [0, 0.06, 0], detail: 'glow' },
      { kind: 'cylinder', size: [0.16, 0.18, 0.05], pos: [0, 0.02, 0] },
      { kind: 'cylinder', size: [0.09, 0.09, 0.015], pos: [0.08, 0.14, 0.05], detail: 'coin' },
      { kind: 'cylinder', size: [0.09, 0.09, 0.015], pos: [-0.06, 0.13, -0.04], detail: 'coin' },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '聚宝盆聚财纳福，宜放财位',
  },
  {
    id: 'fan', keywords: ['扇', '风水扇'],
    visualKind: 'wood',
    parts: [
      { kind: 'circle', size: [0.12, 0, 0], pos: [0, 0, 0] },
      { kind: 'box', size: [0.24, 0.015, 0.015], pos: [0, 0, 0] },
    ],
    defaultHeightCm: 190, mount: 'wall', rotationAxis: 'y', scale: 1,
    basis: '风水扇（玄学扇）招财化煞，宜挂客厅',
  },
  {
    id: 'liudong_water', keywords: ['流水', '水车', '风水球', '风水轮'],
    visualKind: 'glass-blue',
    parts: [
      { kind: 'cylinder', size: [0.14, 0.14, 0.2], pos: [0, 0.1, 0], detail: 'water' },
      { kind: 'torus', size: [0.12, 0.015, 0], pos: [0, 0.22, 0] },
      { kind: 'box', size: [0.2, 0.02, 0.2], pos: [0, 0.01, 0] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '流水风水球招财（财源滚滚），宜放财位',
  },
  {
    id: 'huo_sha', keywords: ['火麒麟', '麒麟送子'],
    visualKind: 'bronze',
    parts: [
      { kind: 'box', size: [0.34, 0.12, 0.16], pos: [0, 0.06, 0] },
      { kind: 'sphere', size: [0.1, 0, 0], pos: [0.17, 0.16, 0] },
      { kind: 'cone', size: [0.06, 0.13, 0], pos: [0.23, 0.17, 0], rot: [0, 0, -1.2] },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 0.95,
    basis: '麒麟送子，求子宜放卧室',
  },
  {
    id: 'wind_chime', keywords: ['风铃', '铜铃'],
    visualKind: 'bronze',
    parts: [
      { kind: 'cone', size: [0.06, 0.12, 0], pos: [0, 0, 0], rot: [Math.PI, 0, 0] },
      { kind: 'cylinder', size: [0.005, 0.005, 0.1], pos: [0, 0.12, 0] },
      { kind: 'torus', size: [0.05, 0.006, 0], pos: [0, 0.18, 0] },
    ],
    defaultHeightCm: 230, mount: 'ceiling', rotationAxis: 'y', scale: 1,
    basis: '风铃引气化煞，宜挂窗前（风动生财）',
  },
  {
    id: 'vase', keywords: ['花瓶', '瓷瓶'],
    visualKind: 'glass-blue',
    parts: [
      { kind: 'cylinder', size: [0.06, 0.1, 0.28], pos: [0, 0.14, 0] },
      { kind: 'cylinder', size: [0.09, 0.06, 0.06], pos: [0, 0.31, 0] },
      { kind: 'sphere', size: [0.06, 0, 0], pos: [0, 0.36, 0], detail: 'plant' },
    ],
    defaultHeightCm: 0, mount: 'floor', rotationAxis: 'y', scale: 1,
    basis: '花瓶平安（瓶=平），插花宜双数',
  },
];

/** 关键字 → 视觉规格 */
const KEYWORD_INDEX = new Map<string, RemedyVisualSpec>();
for (const spec of REMEDY_VISUAL_CATALOG) {
  for (const kw of spec.keywords) {
    if (!KEYWORD_INDEX.has(kw)) KEYWORD_INDEX.set(kw, spec);
  }
}

/**
 * 按物品名匹配视觉规格（关键字最长匹配优先；找不到返回通用）
 */
export function resolveRemedyVisual(item: string): RemedyVisualSpec | null {
  if (!item) return null;
  // 按关键字长度降序匹配（更具体的先命中，如"紫水晶洞"优先"水晶洞"）
  const candidates: { kw: string; spec: RemedyVisualSpec }[] = [];
  for (const [kw, spec] of KEYWORD_INDEX) {
    if (item.includes(kw)) candidates.push({ kw, spec });
  }
  candidates.sort((a, b) => b.kw.length - a.kw.length);
  return candidates[0]?.spec ?? null;
}

/** 目录规模统计 */
export function getRemedyCatalogStats(): { total: number; mounts: Record<string, number> } {
  const mounts: Record<string, number> = {};
  for (const s of REMEDY_VISUAL_CATALOG) {
    mounts[s.mount] = (mounts[s.mount] ?? 0) + 1;
  }
  return { total: REMEDY_VISUAL_CATALOG.length, mounts };
}
