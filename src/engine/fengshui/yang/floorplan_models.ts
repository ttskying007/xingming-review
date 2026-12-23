export interface FloorPlan {
  id: string;
  name: string;
  rooms: FloorPlanRoom[];
  doors: DoorPosition[];
  dimensions: { width: number; height: number };
  orientation: number; // 整体朝向角度（0=北，顺时针）
  /** 墙体线段（编辑器绘制，气流引擎光栅化用；可选，缺省时以房间边界推断） */
  walls?: WallSegment[];
  /** 窗户位置（气流出气口；可选） */
  windows?: WindowPosition[];
  /** 家具/设施（柜台、收银台、财神位、镜子等；可选） */
  furniture?: FurnitureItem[];
  /** 所在楼层（1=一层；可选，缺省视为平层/单层） */
  floorLevel?: number;
  /** 建筑总层数（可选） */
  totalFloors?: number;
  /** 大楼/院落入口朝向（多层建筑或院落大门方位；可选） */
  buildingEntryDirection?: DoorPosition['direction'];
  /** 是否带院落（农村院落/四合院等；可选） */
  courtyard?: boolean;
  /** 外六事：宅外道路/水体/大树/坑窝等环境要素（可选） */
  externalFeatures?: ExternalFeature[];
  /** R2b 气口（进/出气源）：门窗自动预置 + 用户手动放置，室内气场模拟用（可选） */
  qiInlets?: import('../qi_simulation/types').QiInlet[];
}

/** 外六事种类：宅外环境要素（煞气/得水判定用） */
export type ExternalFeatureKind =
  | 'road'     // 道路（直冲煞/反弓煞）
  | 'water'    // 水体（塘/河/沟）
  | 'tree'     // 大树
  | 'pit'      // 坑窝/洼地
  | 'lowland'  // 低地/窒地
  | 'pole'     // 电线杆/烟囱（杆煞）
  | 'tower'    // 高塔/高楼（压煞）
  | 'temple'   // 寺庙/祠堂
  | 'bridge';  // 桥梁

/** 外六事条目（与 FloorPlan.dimensions 同像素坐标系，可位于户型边界外） */
export interface ExternalFeature {
  id: string;
  kind: ExternalFeatureKind;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 相对宅体方位（如 '正南'/'东南'，缺省由坐标推算） */
  direction?: string;
  /** 煞气类型标注（如 '路冲煞'/'反弓煞'，由煞气引擎判定后填入） */
  shaType?: string;
  /** 自定义显示名 */
  label?: string;
}

/** 外六事种类中文名 */
export const EXTERNAL_FEATURE_LABELS: Record<ExternalFeatureKind, string> = {
  road: '道路', water: '水体', tree: '大树', pit: '坑窝', lowland: '低地',
  pole: '电线杆', tower: '高塔', temple: '寺庙', bridge: '桥梁',
};

/** 房间类型：住宅 8 类 + 门店 5 类 + 办公 5 类 + 农村院落 4 类 */
export type FloorPlanRoomType =
  | 'bedroom' | 'kitchen' | 'bathroom' | 'living' | 'study' | 'balcony' | 'storage' | 'dining'
  | 'hall' | 'booth' | 'warehouse' | 'cashier' | 'rest'
  | 'office' | 'meeting' | 'toilet' | 'corridor' | 'reception'
  | 'wing' | 'main_hall' | 'courtyard_space' | 'gatehouse';

export interface FloorPlanRoom {
  id: string;
  name: string;
  type: FloorPlanRoomType;
  x: number;
  y: number;
  width: number;
  height: number;
  auspiciousness?: number; // 方位吉凶度 0-100（分析后填入）
  direction?: string; // 对应方位（分析后填入）
}

export interface DoorPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  direction: 'north' | 'south' | 'east' | 'west';
  isMain?: boolean;
}

/** 墙体线段（像素坐标，与 FloorPlan.dimensions 同坐标系） */
export interface WallSegment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 墙厚（像素） */
  thickness: number;
  isLoadBearing?: boolean;
}

/** 窗户位置 */
export interface WindowPosition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 家具/设施种类：门店 + 住宅通用 */
export type FurnitureKind =
  | 'counter'      // 柜台
  | 'cashier_desk' // 收银台
  | 'god_of_wealth'// 财神位
  | 'mirror'       // 镜子
  | 'shelf'        // 货架
  | 'aquarium'     // 鱼缸/水景
  | 'bed'          // 床
  | 'sofa'         // 沙发
  | 'stove'        // 灶
  | 'desk'         // 书桌/办公桌
  | 'wardrobe';    // 衣柜/高柜

/** 家具/设施条目（像素坐标；height 为实际净高厘米，用于太极分割判定） */
export interface FurnitureItem {
  id: string;
  kind: FurnitureKind;
  x: number;
  y: number;
  width: number;
  height: number;
  /** 旋转角度（度，顺时针） */
  rotation?: number;
  /** 实物高度（厘米）：>180 分割太极，120-150 分隔 */
  realHeightCm?: number;
  /** 自定义显示名 */
  label?: string;
}

/** 家具种类中文名 */
export const FURNITURE_KIND_LABELS: Record<FurnitureKind, string> = {
  counter: '柜台', cashier_desk: '收银台', god_of_wealth: '财神位',
  mirror: '镜子', shelf: '货架', aquarium: '鱼缸',
  bed: '床', sofa: '沙发', stove: '灶台', desk: '书桌', wardrobe: '高柜',
};

export const ROOM_TYPE_COLORS: Record<FloorPlanRoomType, string> = {
  bedroom: '#3b82f6',   // 蓝
  kitchen: '#f97316',   // 橙
  bathroom: '#6b7280',  // 灰
  living: '#22c55e',    // 绿
  study: '#a855f7',     // 紫
  balcony: '#06b6d4',   // 青
  storage: '#78716c',   // 棕灰
  dining: '#eab308',    // 黄
  hall: '#3b82f6',      // 大厅（同客厅蓝）
  booth: '#8b5cf6',     // 包厢
  warehouse: '#9ca3af', // 仓库
  cashier: '#f59e0b',   // 收银区
  rest: '#22c55e',      // 休息区
  office: '#0ea5e9',    // 办公区（天蓝）
  meeting: '#8b5cf6',   // 会议室（紫）
  toilet: '#6b7280',    // 卫生间（同灰）
  corridor: '#d1d5db',  // 走廊（浅灰）
  reception: '#f59e0b', // 前台（橙黄）
  wing: '#3b82f6',      // 厢房（同卧室蓝）
  main_hall: '#ef4444', // 正房/堂屋（红）
  courtyard_space: '#84cc16', // 院心（草绿）
  gatehouse: '#a16207', // 门楼/倒座（土棕）
};

export const ROOM_TYPE_LABELS: Record<FloorPlanRoomType, string> = {
  bedroom: '卧室', kitchen: '厨房', bathroom: '卫生间',
  living: '客厅', study: '书房', balcony: '阳台',
  storage: '储物间', dining: '餐厅',
  hall: '大厅', booth: '包厢', warehouse: '仓库',
  cashier: '收银区', rest: '休息区',
  office: '办公区', meeting: '会议室', toilet: '卫生间',
  corridor: '走廊', reception: '前台',
  wing: '厢房', main_hall: '正房', courtyard_space: '院心', gatehouse: '门楼',
};

/**
 * 八方位名称
 */
export const EIGHT_DIRECTIONS = [
  '正北', '东北', '正东', '东南',
  '正南', '西南', '正西', '西北',
] as const;

/**
 * 根据房间中心点和户型朝向，计算该房间对应的八方位
 * @param room 房间信息
 * @param floorPlan 户型信息
 * @returns 方位字符串，如 '正北'|'东北'|'正东'...
 *
 * 已知局限：floorPlan.orientation 在编辑器导出/OCR 识别/Worker/预设四条生产路径均恒为 0，
 * 回退方位为图纸"上北"相对方位，未按真实罗盘坐向校准；坐向非正北宅图需外部换算 orientation 后调用。
 */
export function calculateRoomDirection(
  room: FloorPlanRoom,
  floorPlan: FloorPlan,
): string {
  const cx = room.x + room.width / 2;
  const cy = room.y + room.height / 2;
  const centerX = floorPlan.dimensions.width / 2;
  const centerY = floorPlan.dimensions.height / 2;

  // 计算相对中心的角度（Canvas坐标y轴向下，atan2 顺时针为正：0=右、90=下）
  let angle = Math.atan2(cy - centerY, cx - centerX) * (180 / Math.PI);
  if (angle < 0) angle += 360;
  // B504：转为地理方位角（0=北，顺时针为正）。
  // 全库约定（preset_store_layouts 门 south 在 y 底边 / auspicious_positions 与
  // shop_position_calc 罗盘 北=-90°→屏幕上方）为「屏幕上方=北」；旧公式 90-angle
  // 隐含「上=南」，导致房间方位 N/S 反断（P0，B504 对拍裁定）。
  // 正确映射：右(0°)→东(90°)、下(90°)→南(180°)、上(270°)→北(0°)，即 geo = angle + 90。
  angle = (angle + 90) % 360;
  // 减去户型朝向偏移
  angle = (angle - floorPlan.orientation + 720) % 360;

  // 将360度分为8份，每份45度
  const sectorIndex = Math.round(angle / 45) % 8;
  return EIGHT_DIRECTIONS[sectorIndex];
}
