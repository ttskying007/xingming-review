/**
 * 家具五行归类（G51 需求 5.1）
 *
 * 布局图/家具五行 Tab 按五行分组（金木水火土 5 卡）：
 * - 每家具由材质推导五行（MATERIAL_WUXING 单一事实源 + 关键字兜底）
 * - 每家具标注催动目标（财/官/文昌/健康/人缘，FURNITURE_GOALS 关键字匹配）
 * - 家具与所在宫位五行生克标记（相生/相克/比和，含方向性详情）
 * 纯逻辑无 UI 依赖：node（vitest）与浏览器均可安全 import。
 */

import { WUXING_SHENG, WUXING_KE } from '../constants';

export type FiveElement = '金' | '木' | '水' | '火' | '土';
export type CuiGoal = '财' | '官' | '文昌' | '健康' | '人缘';
export type WuxingRelation = '相生' | '相克' | '比和';

/** 五行固定组序（金木水火土） */
export const FIVE_ELEMENTS: FiveElement[] = ['金', '木', '水', '火', '土'];

/** 五行主题色（低饱和，卡片/徽章着色） */
export const ELEMENT_COLORS: Record<FiveElement, string> = {
  金: '#d4c9a8',
  木: '#7fb069',
  水: '#5b9bd5',
  火: '#e07a5f',
  土: '#c9a66b',
};

/**
 * 材质 id → 五行（与 ResidentialEditor.MATERIALS 内置材质同步 + 常见扩展；
 * 引擎层单一事实源，组件与测试共用）
 */
export const MATERIAL_WUXING: Record<string, FiveElement> = {
  // ResidentialEditor 内置材质
  wood_oak: '木',
  wood_maple: '木',
  wood_pine: '木',
  metal_silver: '金',
  water_blue: '水',
  // 常见扩展（3D/门店/摆件材质按 id 直配）
  metal_gold: '金',
  metal_copper: '金',
  metal_brass: '金',
  metal_iron: '金',
  stone_marble: '土',
  stone_granite: '土',
  ceramic: '土',
  clay: '土',
  glass_blue: '水',
  glass: '水',
  aquarium: '水',
  red_cloth: '火',
  candle: '火',
  leather: '火',
  bamboo: '木',
  plant: '木',
  wood: '木',
};

/** 家具 kind/名称关键字 → 催动目标（合并去重；貔貅等同时催财官） */
export const FURNITURE_GOALS: Array<{ keywords: string[]; goals: CuiGoal[] }> = [
  { keywords: ['发财树', '金钱树', '招财树', '貔貅', '金蟾', '五帝钱', '保险柜', '鱼缸', '流水', '水晶', '金元宝', '聚宝盆'], goals: ['财'] },
  { keywords: ['貔貅', '官印', '文昌塔', '麒麟', '龙头龟'], goals: ['官'] },
  { keywords: ['书桌', '书架', '书柜', '文昌', '文竹', '笔架', '台灯'], goals: ['文昌'] },
  { keywords: ['床', '葫芦', '健身', '艾草'], goals: ['健康'] },
  { keywords: ['沙发', '餐桌', '茶台', '桃花', '粉晶', '蝴蝶兰', '合影'], goals: ['人缘'] },
];

/** 八方位/九宫 → 五行（坎水/离火/震木/兑金/巽木/坤土/艮土/乾金/中土） */
export const PALACE_WUXING: Record<string, FiveElement> = {
  北: '水', 坎: '水',
  南: '火', 离: '火',
  东: '木', 震: '木',
  西: '金', 兑: '金',
  东南: '木', 巽: '木',
  西南: '土', 坤: '土',
  东北: '土', 艮: '土',
  西北: '金', 乾: '金',
  中: '土', 中宫: '土',
};

/** 户型像素点 → 九宫方位（3×3；与 ResidentialEditor.DIR_GRID 同构，orientation=0 北朝上） */
export function palaceFromPoint(width: number, height: number, x: number, y: number): string {
  const col = Math.min(2, Math.max(0, Math.floor((x / Math.max(width, 1)) * 3)));
  const row = Math.min(2, Math.max(0, Math.floor((y / Math.max(height, 1)) * 3)));
  return [['西北', '北', '东北'], ['西', '中', '东'], ['西南', '南', '东南']][row][col];
}

/** 五行生克关系（任意两行：同气比和，生环内为相生，其余相克） */
export function wuxingRelation(a: FiveElement, b: FiveElement): WuxingRelation {
  if (a === b) return '比和';
  if (WUXING_SHENG[a] === b || WUXING_SHENG[b] === a) return '相生';
  return '相克';
}

/** 生克方向性详情（UI tooltip/说明用） */
export function relationDetail(a: FiveElement, b: FiveElement): string {
  if (a === b) return `${a}与${b}比和同气`;
  if (WUXING_SHENG[a] === b) return `${a}生${b}（家具生宫位，吉）`;
  if (WUXING_SHENG[b] === a) return `${b}生${a}（宫位生家具，吉）`;
  if (WUXING_KE[a] === b) return `${a}克${b}（家具克宫位，耗气）`;
  return `${b}克${a}（宫位克家具，受制）`;
}

/** 家具五行：材质直配 → materialId 关键字兜底 → kind 关键字兜底 → 缺省土 */
export function resolveFurnitureElement(materialId: string, kind: string): FiveElement {
  if (MATERIAL_WUXING[materialId]) return MATERIAL_WUXING[materialId];
  const m = materialId.toLowerCase();
  if (m.includes('wood') || m.includes('bamboo') || m.includes('plant')) return '木';
  if (m.includes('metal') || m.includes('gold') || m.includes('silver') || m.includes('copper') || m.includes('iron') || m.includes('steel')) return '金';
  if (m.includes('water') || m.includes('glass') || m.includes('aqua') || m.includes('blue')) return '水';
  if (m.includes('fire') || m.includes('red') || m.includes('candle') || m.includes('leather')) return '火';
  if (m.includes('stone') || m.includes('ceramic') || m.includes('clay') || m.includes('marble') || m.includes('earth')) return '土';
  const k = kind.toLowerCase();
  if (k.includes('plant')) return '木';
  if (k.includes('aquarium') || k.includes('water')) return '水';
  if (k.includes('stove') || k.includes('fire')) return '火';
  if (k.includes('safe') || k.includes('metal')) return '金';
  return '土';
}

/** 家具催动目标（名称+kind 关键字匹配，合并去重；无匹配返回空数组） */
export function furnitureGoals(name: string, kind: string): CuiGoal[] {
  const hay = `${name}${kind}`;
  const goals: CuiGoal[] = [];
  for (const row of FURNITURE_GOALS) {
    if (row.keywords.some(kw => hay.includes(kw))) {
      for (const g of row.goals) if (!goals.includes(g)) goals.push(g);
    }
  }
  return goals;
}

/** 单条家具归类结果（五行 + 催动目标 + 宫位 + 生克） */
export interface FurnitureWuxingEntry {
  id: string;
  name: string;
  kind: string;
  materialId?: string;
  /** 家具五行（材质推导） */
  element: FiveElement;
  /** 催动目标（可能为空数组） */
  goals: CuiGoal[];
  /** 所在宫位（八方位/中） */
  palace: string;
  /** 宫位五行 */
  palaceElement: FiveElement;
  /** 家具 vs 宫位生克 */
  relation: WuxingRelation;
  /** 生克方向性详情（如「金克木（宫位克家具，受制）」） */
  detail: string;
}

export interface FurnitureWuxingInput {
  id: string;
  name: string;
  kind: string;
  materialId?: string;
  /** 画布中心点 x（户型像素） */
  x: number;
  /** 画布中心点 y（户型像素） */
  y: number;
}

/** 单条家具归类（宫位由画布坐标按 3×3 九宫定位） */
export function classifyFurniture(item: FurnitureWuxingInput, width: number, height: number): FurnitureWuxingEntry {
  const element = resolveFurnitureElement(item.materialId ?? '', item.kind);
  const palace = palaceFromPoint(width, height, item.x, item.y);
  const palaceElement = PALACE_WUXING[palace] ?? '土';
  return {
    id: item.id,
    name: item.name,
    kind: item.kind,
    materialId: item.materialId,
    element,
    goals: furnitureGoals(item.name, item.kind),
    palace,
    palaceElement,
    relation: wuxingRelation(element, palaceElement),
    detail: relationDetail(element, palaceElement),
  };
}

/** 按五行分组（金木水火土固定组序，组内保持原序） */
export function groupFurnitureByWuxing(entries: FurnitureWuxingEntry[]): Array<{ element: FiveElement; items: FurnitureWuxingEntry[] }> {
  return FIVE_ELEMENTS.map(element => ({
    element,
    items: entries.filter(e => e.element === element),
  }));
}
