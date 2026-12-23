/**
 * Isometric Furniture Sprites — 等轴测家具向量精灵
 *
 * 每个家具包含：
 * - path: SVG path data (在 viewBox 正方形内)
 * - viewBox: path 坐标系尺寸
 * - size: 渲染基础尺寸(px)
 * - color: 填充色
 * - stroke: 描边色
 * - label: 中文名
 */

export type FurnitureType =
  | 'sofa' | 'coffee_table' | 'tv_cabinet' | 'dining_table' | 'chair'
  | 'double_bed' | 'single_bed' | 'desk' | 'bookshelf' | 'wardrobe'
  | 'fridge' | 'washer' | 'stove' | 'toilet' | 'bathtub'
  | 'balcony_rail' | 'shoe_cabinet' | 'entrance_cabinet'
  | 'cash_register' | 'altar' | 'god_statue' | 'round_table'
  | 'booth_partition' | 'counter' | 'display_shelf';

export interface FurnitureSprite {
  path: string;
  viewBox: number;
  size: number;
  color: string;
  stroke: string;
  label: string;
}

export const FURNITURE_SPRITES: Record<FurnitureType, FurnitureSprite> = {
  // ─── 客厅 ───────────────────────────────
  sofa: {
    path: 'M10,30 L10,15 C10,10 15,8 20,8 L80,8 C85,8 90,10 90,15 L90,30 L90,70 C90,75 85,78 80,78 L20,78 C15,78 10,75 10,70 Z M15,25 L15,65 L85,65 L85,25 Z',
    viewBox: 100, size: 60, color: '#5c4033', stroke: '#3d2b1f', label: '沙发',
  },
  coffee_table: {
    path: 'M20,30 L80,30 L80,70 L20,70 Z M25,35 L75,35 L75,65 L25,65 Z',
    viewBox: 100, size: 35, color: '#6b4423', stroke: '#4a2f17', label: '茶几',
  },
  tv_cabinet: {
    path: 'M10,35 L90,35 L90,65 L10,65 Z M15,38 L85,38 L85,55 L15,55 Z M40,58 L60,58 L60,62 L40,62 Z',
    viewBox: 100, size: 50, color: '#2c2c2c', stroke: '#1a1a1a', label: '电视柜',
  },

  // ─── 餐厅 ───────────────────────────────
  dining_table: {
    path: 'M20,20 L80,20 L80,80 L20,80 Z M25,25 L75,25 L75,75 L25,75 Z',
    viewBox: 100, size: 50, color: '#5c3d1e', stroke: '#3d2810', label: '餐桌',
  },
  chair: {
    path: 'M30,30 L70,30 L70,70 L30,70 Z M35,20 L65,20 L65,30 L35,30 Z',
    viewBox: 100, size: 22, color: '#4a3520', stroke: '#2d2010', label: '椅子',
  },
  round_table: {
    path: 'M50,10 A40,40 0 1,1 49.99,10 Z M50,20 A30,30 0 1,1 49.99,20 Z',
    viewBox: 100, size: 45, color: '#5c3d1e', stroke: '#3d2810', label: '圆桌',
  },

  // ─── 卧室 ───────────────────────────────
  double_bed: {
    path: 'M10,15 L90,15 L90,85 L10,85 Z M12,17 L88,17 L88,25 L12,25 Z M12,25 L88,25 L88,83 L12,83 Z M45,25 L55,25 L55,83 L45,83 Z',
    viewBox: 100, size: 65, color: '#e8ddd0', stroke: '#b8a898', label: '双人床',
  },
  single_bed: {
    path: 'M15,15 L85,15 L85,85 L15,85 Z M17,17 L83,17 L83,25 L17,25 Z M17,25 L83,25 L83,83 L17,83 Z',
    viewBox: 100, size: 45, color: '#d4c8b8', stroke: '#a89880', label: '单人床',
  },
  wardrobe: {
    path: 'M10,10 L90,10 L90,90 L10,90 Z M50,10 L50,90 M30,45 L35,45 M65,45 L70,45',
    viewBox: 100, size: 55, color: '#6b5030', stroke: '#4a3520', label: '衣柜',
  },

  // ─── 书房 ───────────────────────────────
  desk: {
    path: 'M10,30 L90,30 L90,70 L10,70 Z M15,32 L85,32 L85,68 L15,68 Z M15,70 L15,85 M85,70 L85,85',
    viewBox: 100, size: 45, color: '#5c4535', stroke: '#3d2b1f', label: '书桌',
  },
  bookshelf: {
    path: 'M10,10 L90,10 L90,90 L10,90 Z M10,30 L90,30 M10,50 L90,50 M10,70 L90,70 M50,10 L50,90',
    viewBox: 100, size: 50, color: '#5c3d1e', stroke: '#3d2810', label: '书架',
  },

  // ─── 厨房 ───────────────────────────────
  fridge: {
    path: 'M20,10 L80,10 L80,90 L20,90 Z M20,50 L80,50 M72,25 L72,35 M72,60 L72,75',
    viewBox: 100, size: 35, color: '#c8c8c8', stroke: '#888888', label: '冰箱',
  },
  stove: {
    path: 'M10,20 L90,20 L90,80 L10,80 Z M25,35 A10,10 0 1,1 24.99,35 Z M65,35 A10,10 0 1,1 64.99,35 Z M25,60 A10,10 0 1,1 24.99,60 Z M65,60 A10,10 0 1,1 64.99,60 Z',
    viewBox: 100, size: 40, color: '#2c2c2c', stroke: '#1a1a1a', label: '灶台',
  },

  // ─── 卫生间 ─────────────────────────────
  toilet: {
    path: 'M35,20 L65,20 L65,45 L35,45 Z M30,45 A20,25 0 0,0 70,45 L70,75 A20,10 0 0,1 30,75 Z',
    viewBox: 100, size: 28, color: '#f0f0f0', stroke: '#cccccc', label: '马桶',
  },
  bathtub: {
    path: 'M10,20 L90,20 L90,80 L10,80 Z M15,25 C15,25 15,75 50,75 C85,75 85,25 85,25 L85,75 L15,75 Z',
    viewBox: 100, size: 55, color: '#f5f5f5', stroke: '#d0d0d0', label: '浴缸',
  },
  washer: {
    path: 'M20,15 L80,15 L80,85 L20,85 Z M50,55 A18,18 0 1,1 49.99,55 Z M30,25 L45,25 M65,25 A3,3 0 1,1 64.99,25',
    viewBox: 100, size: 30, color: '#e0e0e0', stroke: '#aaaaaa', label: '洗衣机',
  },

  // ─── 阳台 / 入口 ───────────────────────
  balcony_rail: {
    path: 'M5,40 L95,40 M5,60 L95,60 M15,40 L15,60 M30,40 L30,60 M45,40 L45,60 M60,40 L60,60 M75,40 L75,60 M90,40 L90,60',
    viewBox: 100, size: 55, color: '#7a8a7a', stroke: '#556655', label: '阳台栏杆',
  },
  shoe_cabinet: {
    path: 'M15,25 L85,25 L85,75 L15,75 Z M15,45 L85,45 M50,25 L50,75',
    viewBox: 100, size: 35, color: '#6b5030', stroke: '#4a3520', label: '鞋柜',
  },
  entrance_cabinet: {
    path: 'M10,15 L90,15 L90,85 L10,85 Z M10,50 L90,50 M55,15 L55,50 M30,60 L35,60 M70,60 L75,60',
    viewBox: 100, size: 40, color: '#5c4535', stroke: '#3d2b1f', label: '玄关柜',
  },

  // ─── 门店专用 ───────────────────────────
  cash_register: {
    path: 'M15,25 L85,25 L85,75 L15,75 Z M20,30 L80,30 L80,55 L20,55 Z M35,60 L65,60 L65,70 L35,70 Z',
    viewBox: 100, size: 35, color: '#c8a040', stroke: '#8b7030', label: '收银台',
  },
  altar: {
    path: 'M20,30 L80,30 L80,80 L20,80 Z M25,10 L75,10 L75,30 L25,30 Z M45,35 L55,35 L55,50 L45,50 Z M35,50 L65,50 L65,75 L35,75 Z',
    viewBox: 100, size: 40, color: '#8b2020', stroke: '#5c1010', label: '神台',
  },
  god_statue: {
    path: 'M40,80 L60,80 L60,60 L65,60 L50,15 L35,60 L40,60 Z',
    viewBox: 100, size: 30, color: '#d4a020', stroke: '#8b7020', label: '财神像',
  },
  booth_partition: {
    path: 'M10,20 L90,20 L90,25 L10,25 Z M10,20 L10,80 L15,80 L15,25 M85,25 L85,80 L90,80 L90,20',
    viewBox: 100, size: 50, color: '#4a3020', stroke: '#2d1a10', label: '包厢隔断',
  },
  counter: {
    path: 'M10,30 L90,30 L90,70 L10,70 Z M10,30 L10,20 L90,20 L90,30 M15,35 L85,35',
    viewBox: 100, size: 45, color: '#6b5535', stroke: '#4a3520', label: '柜台',
  },
  display_shelf: {
    path: 'M15,10 L85,10 L85,90 L15,90 Z M15,30 L85,30 M15,50 L85,50 M15,70 L85,70',
    viewBox: 100, size: 40, color: '#4a4a4a', stroke: '#2c2c2c', label: '展示架',
  },
};

/** 获取指定房间类型的推荐家具 */
export function getDefaultFurniture(roomType: string): FurnitureType[] {
  const mapping: Record<string, FurnitureType[]> = {
    living: ['sofa', 'coffee_table', 'tv_cabinet'],
    bedroom: ['double_bed', 'wardrobe'],
    kitchen: ['fridge', 'stove'],
    bathroom: ['toilet', 'washer'],
    study: ['desk', 'bookshelf', 'chair'],
    balcony: ['balcony_rail'],
    dining: ['dining_table', 'chair', 'chair', 'chair', 'chair'],
    storage: ['display_shelf'],
    // 门店
    hall: ['round_table', 'chair'],
    booth: ['booth_partition', 'round_table'],
    cashier: ['cash_register', 'counter'],
    warehouse: ['display_shelf'],
    rest: ['sofa', 'coffee_table'],
  };
  return mapping[roomType] || [];
}

/** 根据房间尺寸自动计算家具布局位置 */
export function autoPlaceFurniture(
  room: { x: number; y: number; width: number; height: number; type: string },
): { type: FurnitureType; x: number; y: number; rotation?: number }[] {
  const types = getDefaultFurniture(room.type);
  const placements: { type: FurnitureType; x: number; y: number; rotation?: number }[] = [];

  const cx = room.x + room.width / 2;
  const cy = room.y + room.height / 2;

  types.forEach((type, i) => {
    const angle = (i / types.length) * Math.PI * 2;
    const radius = Math.min(room.width, room.height) * 0.25;
    placements.push({
      type,
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      rotation: 0,
    });
  });

  return placements;
}
