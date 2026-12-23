import type { FloorPlan } from '../engine/fengshui/yang/floorplan_models';

/**
 * 门店预置布局模板库
 *
 * 按业态预置常见门店布局（含房间分区 + 门窗 + 家具设施：柜台/收银/财神位/镜子/仓库），
 * 导入 FloorPlanEditor 后可自由编辑（拖拽/缩放/增删/改类型改尺寸）。
 * 坐标单位：像素（100px ≈ 1m），height 为分区平面进深，realHeightCm 为实物净高。
 */
export const PRESET_STORE_LAYOUTS: FloorPlan[] = [
  // 1. 小型零售店（便利店/杂货）
  {
    id: 'store_retail_s',
    name: '小型零售店',
    dimensions: { width: 800, height: 1000 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '营业大厅', type: 'hall', x: 0, y: 0, width: 800, height: 700 },
      { id: 'r2', name: '收银区', type: 'cashier', x: 0, y: 700, width: 320, height: 300 },
      { id: 'r3', name: '仓库', type: 'warehouse', x: 320, y: 700, width: 480, height: 300 },
    ],
    doors: [
      { x: 200, y: 990, width: 120, height: 10, direction: 'south', isMain: true },
      { x: 150, y: 700, width: 70, height: 10, direction: 'north' },
      { x: 480, y: 700, width: 70, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 40, y: 990, width: 100, height: 10 },
      { id: 'w2', x: 540, y: 990, width: 220, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 0, y1: 700, x2: 800, y2: 700, thickness: 12 },
      { id: 'wl2', x1: 320, y1: 700, x2: 320, y2: 1000, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 80, y: 740, width: 120, height: 60, realHeightCm: 105 },
      { id: 'f2', kind: 'god_of_wealth', x: 60, y: 60, width: 60, height: 50, realHeightCm: 150 },
      { id: 'f3', kind: 'shelf', x: 160, y: 120, width: 160, height: 40, realHeightCm: 190 },
      { id: 'f4', kind: 'shelf', x: 440, y: 120, width: 160, height: 40, realHeightCm: 190 },
      { id: 'f5', kind: 'shelf', x: 160, y: 320, width: 160, height: 40, realHeightCm: 190 },
      { id: 'f6', kind: 'shelf', x: 440, y: 320, width: 160, height: 40, realHeightCm: 190 },
    ],
  },

  // 2. 餐饮店（小型餐馆）
  {
    id: 'store_restaurant',
    name: '餐饮店',
    dimensions: { width: 1200, height: 900 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '用餐大厅', type: 'hall', x: 0, y: 0, width: 700, height: 900 },
      { id: 'r2', name: '包厢', type: 'booth', x: 700, y: 0, width: 500, height: 300 },
      { id: 'r3', name: '厨房', type: 'kitchen', x: 700, y: 300, width: 500, height: 300 },
      { id: 'r4', name: '收银区', type: 'cashier', x: 700, y: 600, width: 260, height: 300 },
      { id: 'r5', name: '卫生间', type: 'bathroom', x: 960, y: 600, width: 120, height: 300 },
      { id: 'r6', name: '仓库', type: 'warehouse', x: 1080, y: 600, width: 120, height: 300 },
    ],
    doors: [
      { x: 300, y: 890, width: 140, height: 10, direction: 'south', isMain: true },
      { x: 700, y: 120, width: 10, height: 70, direction: 'west' },
      { x: 700, y: 420, width: 10, height: 70, direction: 'west' },
      { x: 700, y: 700, width: 10, height: 60, direction: 'west' },
      { x: 960, y: 700, width: 10, height: 60, direction: 'east' },
      { x: 1080, y: 700, width: 10, height: 60, direction: 'east' },
    ],
    windows: [
      { id: 'w1', x: 100, y: 0, width: 280, height: 10 },
      { id: 'w2', x: 480, y: 0, width: 180, height: 10 },
      { id: 'w3', x: 0, y: 300, width: 10, height: 160 },
      { id: 'w4', x: 80, y: 890, width: 140, height: 10 },
      { id: 'w5', x: 560, y: 890, width: 120, height: 10 },
      { id: 'w6', x: 820, y: 0, width: 240, height: 10 },
      { id: 'w7', x: 1200, y: 400, width: 10, height: 100 },
    ],
    walls: [
      { id: 'wl1', x1: 700, y1: 0, x2: 700, y2: 600, thickness: 12 },
      { id: 'wl2', x1: 700, y1: 600, x2: 1200, y2: 600, thickness: 12 },
      { id: 'wl3', x1: 960, y1: 600, x2: 960, y2: 900, thickness: 12 },
      { id: 'wl4', x1: 1080, y1: 600, x2: 1080, y2: 900, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 740, y: 680, width: 130, height: 60, realHeightCm: 110 },
      { id: 'f2', kind: 'god_of_wealth', x: 60, y: 60, width: 60, height: 50, realHeightCm: 150 },
      { id: 'f3', kind: 'stove', x: 820, y: 380, width: 120, height: 60, realHeightCm: 85 },
      { id: 'f4', kind: 'counter', x: 200, y: 120, width: 160, height: 60, label: '餐台', realHeightCm: 75 },
      { id: 'f5', kind: 'counter', x: 460, y: 120, width: 160, height: 60, label: '餐台', realHeightCm: 75 },
      { id: 'f6', kind: 'counter', x: 200, y: 340, width: 160, height: 60, label: '餐台', realHeightCm: 75 },
      { id: 'f7', kind: 'counter', x: 460, y: 340, width: 160, height: 60, label: '餐台', realHeightCm: 75 },
    ],
  },

  // 3. 服装店
  {
    id: 'store_clothing',
    name: '服装店',
    dimensions: { width: 900, height: 1100 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '展售大厅', type: 'hall', x: 0, y: 0, width: 560, height: 1100 },
      { id: 'r2', name: '试衣间', type: 'rest', x: 560, y: 0, width: 340, height: 260 },
      { id: 'r3', name: '收银区', type: 'cashier', x: 560, y: 260, width: 340, height: 240 },
      { id: 'r4', name: '仓库', type: 'warehouse', x: 560, y: 500, width: 340, height: 600 },
    ],
    doors: [
      { x: 200, y: 1090, width: 160, height: 10, direction: 'south', isMain: true },
      { x: 560, y: 100, width: 10, height: 60, direction: 'west' },
      { x: 560, y: 360, width: 10, height: 60, direction: 'west' },
      { x: 560, y: 700, width: 10, height: 60, direction: 'west' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 280, height: 10 },
      { id: 'w2', x: 0, y: 400, width: 10, height: 180 },
      { id: 'w3', x: 60, y: 1090, width: 120, height: 10 },
      { id: 'w4', x: 480, y: 1090, width: 80, height: 10 },
      { id: 'w5', x: 900, y: 80, width: 10, height: 100 },
      { id: 'w6', x: 900, y: 700, width: 10, height: 160 },
      { id: 'w7', x: 700, y: 1090, width: 140, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 560, y1: 0, x2: 560, y2: 1100, thickness: 12 },
      { id: 'wl2', x1: 560, y1: 260, x2: 900, y2: 260, thickness: 12 },
      { id: 'wl3', x1: 560, y1: 500, x2: 900, y2: 500, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 600, y: 320, width: 130, height: 60, realHeightCm: 105 },
      { id: 'f2', kind: 'mirror', x: 60, y: 400, width: 12, height: 100, label: '全身镜', realHeightCm: 180 },
      { id: 'f3', kind: 'shelf', x: 200, y: 100, width: 200, height: 40, label: '展架', realHeightCm: 160 },
      { id: 'f4', kind: 'shelf', x: 300, y: 100, width: 200, height: 40, label: '展架', realHeightCm: 160 },
      { id: 'f5', kind: 'shelf', x: 200, y: 360, width: 200, height: 40, label: '展架', realHeightCm: 160 },
      { id: 'f6', kind: 'shelf', x: 300, y: 360, width: 200, height: 40, label: '展架', realHeightCm: 160 },
      { id: 'f7', kind: 'god_of_wealth', x: 480, y: 60, width: 55, height: 50, realHeightCm: 150 },
    ],
  },

  // 4. 美容美发店
  {
    id: 'store_beauty',
    name: '美容美发店',
    dimensions: { width: 1000, height: 900 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '接待大厅', type: 'hall', x: 0, y: 420, width: 600, height: 480 },
      { id: 'r2', name: '理发区', type: 'booth', x: 0, y: 0, width: 600, height: 420 },
      { id: 'r3', name: '美容包间', type: 'booth', x: 600, y: 0, width: 400, height: 340 },
      { id: 'r4', name: '洗头区', type: 'rest', x: 600, y: 340, width: 400, height: 240 },
      { id: 'r5', name: '收银区', type: 'cashier', x: 600, y: 580, width: 240, height: 320 },
      { id: 'r6', name: '储物间', type: 'storage', x: 840, y: 580, width: 160, height: 320 },
    ],
    doors: [
      { x: 200, y: 890, width: 140, height: 10, direction: 'south', isMain: true },
      { x: 100, y: 420, width: 80, height: 10, direction: 'south' },
      { x: 600, y: 160, width: 10, height: 60, direction: 'west' },
      { x: 600, y: 400, width: 10, height: 60, direction: 'west' },
      { x: 600, y: 700, width: 10, height: 60, direction: 'west' },
      { x: 840, y: 700, width: 10, height: 60, direction: 'east' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 300, height: 10 },
      { id: 'w2', x: 680, y: 0, width: 240, height: 10 },
      { id: 'w3', x: 1000, y: 120, width: 10, height: 120 },
      { id: 'w4', x: 0, y: 600, width: 10, height: 180 },
      { id: 'w5', x: 60, y: 890, width: 120, height: 10 },
      { id: 'w6', x: 400, y: 890, width: 140, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 600, y1: 0, x2: 600, y2: 900, thickness: 12 },
      { id: 'wl2', x1: 600, y1: 340, x2: 1000, y2: 340, thickness: 12 },
      { id: 'wl3', x1: 600, y1: 580, x2: 1000, y2: 580, thickness: 12 },
      { id: 'wl4', x1: 840, y1: 580, x2: 840, y2: 900, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 610, y: 660, width: 120, height: 55, realHeightCm: 105 },
      { id: 'f2', kind: 'mirror', x: 60, y: 80, width: 12, height: 90, label: '理发镜', realHeightCm: 170 },
      { id: 'f3', kind: 'mirror', x: 60, y: 220, width: 12, height: 90, label: '理发镜', realHeightCm: 170 },
      { id: 'f4', kind: 'sofa', x: 120, y: 560, width: 180, height: 70, label: '等候沙发', realHeightCm: 85 },
      { id: 'f5', kind: 'god_of_wealth', x: 480, y: 520, width: 55, height: 50, realHeightCm: 150 },
    ],
  },

  // 5. 办公工作室
  {
    id: 'store_office',
    name: '办公工作室',
    dimensions: { width: 1100, height: 800 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '开放办公区', type: 'hall', x: 0, y: 0, width: 680, height: 560 },
      { id: 'r2', name: '老板室', type: 'booth', x: 680, y: 0, width: 420, height: 280 },
      { id: 'r3', name: '会议室', type: 'booth', x: 680, y: 280, width: 420, height: 280 },
      { id: 'r4', name: '前台接待', type: 'cashier', x: 0, y: 560, width: 320, height: 240 },
      { id: 'r5', name: '茶水间', type: 'rest', x: 320, y: 560, width: 240, height: 240 },
      { id: 'r6', name: '档案室', type: 'storage', x: 560, y: 560, width: 240, height: 240 },
      { id: 'r7', name: '卫生间', type: 'bathroom', x: 800, y: 560, width: 300, height: 240 },
    ],
    doors: [
      { x: 100, y: 790, width: 120, height: 10, direction: 'south', isMain: true },
      { x: 680, y: 100, width: 10, height: 60, direction: 'west' },
      { x: 680, y: 380, width: 10, height: 60, direction: 'west' },
      { x: 360, y: 560, width: 80, height: 10, direction: 'north' },
      { x: 620, y: 560, width: 70, height: 10, direction: 'north' },
      { x: 800, y: 680, width: 10, height: 60, direction: 'east' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 260, height: 10 },
      { id: 'w2', x: 380, y: 0, width: 240, height: 10 },
      { id: 'w3', x: 760, y: 0, width: 260, height: 10 },
      { id: 'w4', x: 1100, y: 340, width: 10, height: 120 },
      { id: 'w5', x: 0, y: 640, width: 10, height: 120 },
      { id: 'w6', x: 1100, y: 680, width: 10, height: 100 },
    ],
    walls: [
      { id: 'wl1', x1: 680, y1: 0, x2: 680, y2: 560, thickness: 12 },
      { id: 'wl2', x1: 680, y1: 280, x2: 1100, y2: 280, thickness: 12 },
      { id: 'wl3', x1: 0, y1: 560, x2: 1100, y2: 560, thickness: 12 },
      { id: 'wl4', x1: 320, y1: 560, x2: 320, y2: 800, thickness: 12 },
      { id: 'wl5', x1: 560, y1: 560, x2: 560, y2: 800, thickness: 12 },
      { id: 'wl6', x1: 800, y1: 560, x2: 800, y2: 800, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'counter', x: 80, y: 620, width: 150, height: 55, label: '前台', realHeightCm: 110 },
      { id: 'f2', kind: 'desk', x: 780, y: 100, width: 160, height: 70, label: '老板桌', realHeightCm: 76 },
      { id: 'f3', kind: 'desk', x: 120, y: 120, width: 130, height: 60, realHeightCm: 76 },
      { id: 'f4', kind: 'desk', x: 320, y: 120, width: 130, height: 60, realHeightCm: 76 },
      { id: 'f5', kind: 'desk', x: 120, y: 300, width: 130, height: 60, realHeightCm: 76 },
      { id: 'f6', kind: 'desk', x: 320, y: 300, width: 130, height: 60, realHeightCm: 76 },
      { id: 'f7', kind: 'aquarium', x: 500, y: 60, width: 90, height: 45, realHeightCm: 130 },
      { id: 'f8', kind: 'god_of_wealth', x: 60, y: 60, width: 55, height: 50, realHeightCm: 150 },
    ],
  },

  // 6. 茶馆/咖啡馆
  {
    id: 'store_teahouse',
    name: '茶馆咖啡馆',
    dimensions: { width: 1000, height: 1000 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '水吧操作台', type: 'kitchen', x: 0, y: 0, width: 420, height: 240 },
      { id: 'r2', name: '收银区', type: 'cashier', x: 420, y: 0, width: 220, height: 240 },
      { id: 'r3', name: '雅座包厢A', type: 'booth', x: 640, y: 0, width: 360, height: 240 },
      { id: 'r4', name: '散座大厅', type: 'hall', x: 0, y: 240, width: 500, height: 760 },
      { id: 'r5', name: '仓库', type: 'warehouse', x: 500, y: 240, width: 240, height: 760 },
      { id: 'r6', name: '雅座包厢B', type: 'booth', x: 740, y: 240, width: 260, height: 340 },
      { id: 'r7', name: '卫生间', type: 'bathroom', x: 740, y: 580, width: 260, height: 420 },
    ],
    doors: [
      { x: 300, y: 990, width: 140, height: 10, direction: 'south', isMain: true },
      { x: 420, y: 100, width: 10, height: 60, direction: 'west' },
      { x: 200, y: 240, width: 70, height: 10, direction: 'south' },
      { x: 640, y: 100, width: 10, height: 60, direction: 'west' },
      { x: 740, y: 380, width: 10, height: 60, direction: 'west' },
      { x: 500, y: 380, width: 10, height: 60, direction: 'west' },
      { x: 780, y: 580, width: 70, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 60, y: 0, width: 240, height: 10 },
      { id: 'w2', x: 780, y: 0, width: 180, height: 10 },
      { id: 'w3', x: 1000, y: 60, width: 10, height: 120 },
      { id: 'w4', x: 1000, y: 360, width: 10, height: 120 },
      { id: 'w5', x: 0, y: 400, width: 10, height: 180 },
      { id: 'w6', x: 80, y: 990, width: 160, height: 10 },
      { id: 'w7', x: 460, y: 990, width: 140, height: 10 },
      { id: 'w8', x: 1000, y: 720, width: 10, height: 160 },
    ],
    walls: [
      { id: 'wl1', x1: 500, y1: 240, x2: 500, y2: 1000, thickness: 12 },
      { id: 'wl2', x1: 740, y1: 240, x2: 740, y2: 1000, thickness: 12 },
      { id: 'wl3', x1: 0, y1: 240, x2: 1000, y2: 240, thickness: 12 },
      { id: 'wl4', x1: 740, y1: 580, x2: 1000, y2: 580, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 510, y: 100, width: 120, height: 60, realHeightCm: 110 },
      { id: 'f2', kind: 'counter', x: 80, y: 100, width: 240, height: 60, label: '水吧台', realHeightCm: 110 },
      { id: 'f3', kind: 'aquarium', x: 300, y: 320, width: 90, height: 45, realHeightCm: 130 },
      { id: 'f4', kind: 'god_of_wealth', x: 80, y: 700, width: 55, height: 50, realHeightCm: 150 },
      { id: 'f5', kind: 'counter', x: 140, y: 400, width: 120, height: 60, label: '茶台', realHeightCm: 75 },
      { id: 'f6', kind: 'counter', x: 380, y: 400, width: 120, height: 60, label: '茶台', realHeightCm: 75 },
      { id: 'f7', kind: 'counter', x: 140, y: 600, width: 120, height: 60, label: '茶台', realHeightCm: 75 },
      { id: 'f8', kind: 'counter', x: 380, y: 600, width: 120, height: 60, label: '茶台', realHeightCm: 75 },
    ],
  },

  // 7. 便利超市
  {
    id: 'store_supermarket',
    name: '便利超市',
    dimensions: { width: 1100, height: 1000 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '卖场大厅', type: 'hall', x: 0, y: 0, width: 820, height: 760 },
      { id: 'r2', name: '生鲜冷藏区', type: 'booth', x: 820, y: 0, width: 280, height: 460 },
      { id: 'r3', name: '员工休息', type: 'rest', x: 820, y: 460, width: 280, height: 300 },
      { id: 'r4', name: '收银区', type: 'cashier', x: 0, y: 760, width: 440, height: 240 },
      { id: 'r5', name: '仓库', type: 'warehouse', x: 440, y: 760, width: 660, height: 240 },
    ],
    doors: [
      { x: 180, y: 990, width: 160, height: 10, direction: 'south', isMain: true },
      { x: 820, y: 200, width: 10, height: 60, direction: 'west' },
      { x: 820, y: 600, width: 10, height: 60, direction: 'west' },
      { x: 200, y: 760, width: 70, height: 10, direction: 'north' },
      { x: 500, y: 760, width: 80, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 280, height: 10 },
      { id: 'w2', x: 460, y: 0, width: 280, height: 10 },
      { id: 'w3', x: 880, y: 0, width: 180, height: 10 },
      { id: 'w4', x: 1100, y: 160, width: 10, height: 140 },
      { id: 'w5', x: 0, y: 500, width: 10, height: 180 },
      { id: 'w6', x: 60, y: 990, width: 100, height: 10 },
      { id: 'w7', x: 470, y: 990, width: 120, height: 10 },
      { id: 'w8', x: 560, y: 990, width: 200, height: 10 },
      { id: 'w9', x: 900, y: 990, width: 160, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 820, y1: 0, x2: 820, y2: 760, thickness: 12 },
      { id: 'wl2', x1: 0, y1: 760, x2: 1100, y2: 760, thickness: 12 },
      { id: 'wl3', x1: 820, y1: 460, x2: 1100, y2: 460, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 100, y: 830, width: 130, height: 60, realHeightCm: 105 },
      { id: 'f2', kind: 'cashier_desk', x: 260, y: 830, width: 120, height: 60, realHeightCm: 105 },
      { id: 'f3', kind: 'god_of_wealth', x: 60, y: 60, width: 55, height: 50, realHeightCm: 150 },
      { id: 'f4', kind: 'shelf', x: 160, y: 140, width: 200, height: 40, label: '货架', realHeightCm: 190 },
      { id: 'f5', kind: 'shelf', x: 480, y: 140, width: 200, height: 40, label: '货架', realHeightCm: 190 },
      { id: 'f6', kind: 'shelf', x: 160, y: 340, width: 200, height: 40, label: '货架', realHeightCm: 190 },
      { id: 'f7', kind: 'shelf', x: 480, y: 340, width: 200, height: 40, label: '货架', realHeightCm: 190 },
      { id: 'f8', kind: 'shelf', x: 160, y: 540, width: 200, height: 40, label: '货架', realHeightCm: 190 },
      { id: 'f9', kind: 'shelf', x: 480, y: 540, width: 200, height: 40, label: '货架', realHeightCm: 190 },
      { id: 'f10', kind: 'counter', x: 880, y: 80, width: 160, height: 50, label: '冷藏柜', realHeightCm: 180 },
      { id: 'f11', kind: 'counter', x: 880, y: 220, width: 160, height: 50, label: '冷藏柜', realHeightCm: 180 },
    ],
  },

  // 8. 火锅店
  {
    id: 'store_hotpot',
    name: '火锅店',
    dimensions: { width: 1300, height: 1000 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '散座大厅', type: 'hall', x: 0, y: 0, width: 820, height: 700 },
      { id: 'r2', name: '包厢A', type: 'booth', x: 820, y: 0, width: 480, height: 260 },
      { id: 'r3', name: '包厢B', type: 'booth', x: 820, y: 260, width: 480, height: 260 },
      { id: 'r4', name: '后厨', type: 'kitchen', x: 820, y: 520, width: 480, height: 280 },
      { id: 'r5', name: '收银区', type: 'cashier', x: 0, y: 700, width: 280, height: 300 },
      { id: 'r6', name: '卫生间', type: 'bathroom', x: 280, y: 700, width: 240, height: 300 },
      { id: 'r7', name: '仓库', type: 'warehouse', x: 520, y: 700, width: 300, height: 300 },
      { id: 'r8', name: '员工休息', type: 'rest', x: 820, y: 800, width: 480, height: 200 },
    ],
    doors: [
      { x: 240, y: 990, width: 160, height: 10, direction: 'south', isMain: true },
      { x: 820, y: 100, width: 10, height: 60, direction: 'west' },
      { x: 820, y: 360, width: 10, height: 60, direction: 'west' },
      { x: 820, y: 640, width: 10, height: 60, direction: 'west' },
      { x: 140, y: 700, width: 70, height: 10, direction: 'north' },
      { x: 380, y: 700, width: 70, height: 10, direction: 'north' },
      { x: 600, y: 700, width: 70, height: 10, direction: 'north' },
      { x: 880, y: 800, width: 70, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 300, height: 10 },
      { id: 'w2', x: 440, y: 0, width: 300, height: 10 },
      { id: 'w3', x: 880, y: 0, width: 280, height: 10 },
      { id: 'w4', x: 1300, y: 80, width: 10, height: 120 },
      { id: 'w5', x: 1300, y: 320, width: 10, height: 120 },
      { id: 'w6', x: 0, y: 400, width: 10, height: 180 },
      { id: 'w7', x: 1300, y: 880, width: 10, height: 100 },
      { id: 'w8', x: 60, y: 990, width: 140, height: 10 },
      { id: 'w9', x: 300, y: 990, width: 80, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 820, y1: 0, x2: 820, y2: 800, thickness: 12 },
      { id: 'wl2', x1: 0, y1: 700, x2: 820, y2: 700, thickness: 12 },
      { id: 'wl3', x1: 820, y1: 800, x2: 1300, y2: 800, thickness: 12 },
      { id: 'wl4', x1: 820, y1: 520, x2: 1300, y2: 520, thickness: 12 },
      { id: 'wl5', x1: 280, y1: 700, x2: 280, y2: 1000, thickness: 12 },
      { id: 'wl6', x1: 520, y1: 700, x2: 520, y2: 1000, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 80, y: 780, width: 140, height: 60, realHeightCm: 110 },
      { id: 'f2', kind: 'god_of_wealth', x: 60, y: 60, width: 60, height: 50, realHeightCm: 150 },
      { id: 'f3', kind: 'stove', x: 900, y: 620, width: 140, height: 60, realHeightCm: 85 },
      { id: 'f4', kind: 'counter', x: 160, y: 140, width: 160, height: 80, label: '火锅桌', realHeightCm: 75 },
      { id: 'f5', kind: 'counter', x: 460, y: 140, width: 160, height: 80, label: '火锅桌', realHeightCm: 75 },
      { id: 'f6', kind: 'counter', x: 160, y: 340, width: 160, height: 80, label: '火锅桌', realHeightCm: 75 },
      { id: 'f7', kind: 'counter', x: 460, y: 340, width: 160, height: 80, label: '火锅桌', realHeightCm: 75 },
      { id: 'f8', kind: 'counter', x: 160, y: 540, width: 160, height: 80, label: '火锅桌', realHeightCm: 75 },
      { id: 'f9', kind: 'counter', x: 460, y: 540, width: 160, height: 80, label: '火锅桌', realHeightCm: 75 },
    ],
  },

  // 9. 奶茶档口（小型外带）
  {
    id: 'store_milktea',
    name: '奶茶档口',
    dimensions: { width: 600, height: 500 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '制作操作区', type: 'kitchen', x: 0, y: 0, width: 400, height: 240 },
      { id: 'r2', name: '收银区', type: 'cashier', x: 400, y: 0, width: 200, height: 240 },
      { id: 'r3', name: '点单取餐区', type: 'hall', x: 0, y: 240, width: 600, height: 260 },
    ],
    doors: [
      { x: 200, y: 490, width: 160, height: 10, direction: 'south', isMain: true },
      { x: 150, y: 240, width: 70, height: 10, direction: 'south' },
      { x: 460, y: 240, width: 60, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 60, y: 0, width: 200, height: 10 },
      { id: 'w2', x: 440, y: 0, width: 120, height: 10 },
      { id: 'w3', x: 0, y: 320, width: 10, height: 100 },
      { id: 'w4', x: 600, y: 320, width: 10, height: 100 },
      { id: 'w5', x: 60, y: 490, width: 120, height: 10 },
      { id: 'w6', x: 420, y: 490, width: 140, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 0, y1: 240, x2: 600, y2: 240, thickness: 12 },
      { id: 'wl2', x1: 400, y1: 0, x2: 400, y2: 240, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 460, y: 100, width: 80, height: 55, realHeightCm: 110 },
      { id: 'f2', kind: 'counter', x: 80, y: 90, width: 260, height: 55, label: '操作台', realHeightCm: 90 },
      { id: 'f3', kind: 'counter', x: 120, y: 300, width: 200, height: 45, label: '取餐台', realHeightCm: 105 },
      { id: 'f4', kind: 'god_of_wealth', x: 60, y: 400, width: 50, height: 45, realHeightCm: 150 },
    ],
  },

  // 10. 书店文创
  {
    id: 'store_bookstore',
    name: '书店文创',
    dimensions: { width: 1000, height: 1100 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '图书展售区', type: 'hall', x: 0, y: 0, width: 700, height: 720 },
      { id: 'r2', name: '文创展示区', type: 'booth', x: 700, y: 0, width: 300, height: 440 },
      { id: 'r3', name: '阅读休息区', type: 'rest', x: 700, y: 440, width: 300, height: 320 },
      { id: 'r4', name: '收银区', type: 'cashier', x: 0, y: 720, width: 320, height: 380 },
      { id: 'r5', name: '仓库', type: 'warehouse', x: 320, y: 720, width: 380, height: 380 },
      { id: 'r6', name: '卫生间', type: 'bathroom', x: 700, y: 760, width: 300, height: 340 },
    ],
    doors: [
      { x: 100, y: 1090, width: 140, height: 10, direction: 'south', isMain: true },
      { x: 700, y: 180, width: 10, height: 60, direction: 'west' },
      { x: 700, y: 560, width: 10, height: 60, direction: 'west' },
      { x: 150, y: 720, width: 70, height: 10, direction: 'north' },
      { x: 480, y: 720, width: 80, height: 10, direction: 'north' },
      { x: 800, y: 760, width: 70, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 300, height: 10 },
      { id: 'w2', x: 440, y: 0, width: 220, height: 10 },
      { id: 'w3', x: 760, y: 0, width: 180, height: 10 },
      { id: 'w4', x: 1000, y: 160, width: 10, height: 140 },
      { id: 'w5', x: 0, y: 500, width: 10, height: 180 },
      { id: 'w6', x: 260, y: 1090, width: 60, height: 10 },
      { id: 'w7', x: 1000, y: 880, width: 10, height: 120 },
    ],
    walls: [
      { id: 'wl1', x1: 700, y1: 0, x2: 700, y2: 760, thickness: 12 },
      { id: 'wl2', x1: 0, y1: 720, x2: 700, y2: 720, thickness: 12 },
      { id: 'wl3', x1: 700, y1: 440, x2: 1000, y2: 440, thickness: 12 },
      { id: 'wl4', x1: 700, y1: 760, x2: 1000, y2: 760, thickness: 12 },
      { id: 'wl5', x1: 320, y1: 720, x2: 320, y2: 1100, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 80, y: 790, width: 130, height: 60, realHeightCm: 105 },
      { id: 'f2', kind: 'god_of_wealth', x: 60, y: 60, width: 55, height: 50, realHeightCm: 150 },
      { id: 'f3', kind: 'shelf', x: 140, y: 140, width: 200, height: 40, label: '书架', realHeightCm: 200 },
      { id: 'f4', kind: 'shelf', x: 420, y: 140, width: 200, height: 40, label: '书架', realHeightCm: 200 },
      { id: 'f5', kind: 'shelf', x: 140, y: 340, width: 200, height: 40, label: '书架', realHeightCm: 200 },
      { id: 'f6', kind: 'shelf', x: 420, y: 340, width: 200, height: 40, label: '书架', realHeightCm: 200 },
      { id: 'f7', kind: 'shelf', x: 140, y: 540, width: 200, height: 40, label: '书架', realHeightCm: 200 },
      { id: 'f8', kind: 'counter', x: 760, y: 100, width: 160, height: 50, label: '文创展台', realHeightCm: 95 },
      { id: 'f9', kind: 'sofa', x: 760, y: 540, width: 160, height: 60, label: '阅读沙发', realHeightCm: 85 },
    ],
  },

  // 11. 健身房
  {
    id: 'store_gym',
    name: '健身房',
    dimensions: { width: 1400, height: 1000 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '器械训练区', type: 'hall', x: 0, y: 0, width: 860, height: 680 },
      { id: 'r2', name: '操课房', type: 'booth', x: 860, y: 0, width: 540, height: 380 },
      { id: 'r3', name: '私教区', type: 'booth', x: 860, y: 380, width: 540, height: 300 },
      { id: 'r4', name: '前台接待', type: 'cashier', x: 0, y: 680, width: 360, height: 320 },
      { id: 'r5', name: '更衣淋浴', type: 'rest', x: 360, y: 680, width: 400, height: 320 },
      { id: 'r6', name: '卫生间', type: 'bathroom', x: 760, y: 680, width: 300, height: 320 },
      { id: 'r7', name: '器材库', type: 'warehouse', x: 1060, y: 680, width: 340, height: 320 },
    ],
    doors: [
      { x: 150, y: 990, width: 160, height: 10, direction: 'south', isMain: true },
      { x: 860, y: 160, width: 10, height: 60, direction: 'west' },
      { x: 860, y: 500, width: 10, height: 60, direction: 'west' },
      { x: 180, y: 680, width: 70, height: 10, direction: 'north' },
      { x: 520, y: 680, width: 70, height: 10, direction: 'north' },
      { x: 760, y: 800, width: 10, height: 60, direction: 'east' },
      { x: 1100, y: 680, width: 80, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 320, height: 10 },
      { id: 'w2', x: 460, y: 0, width: 320, height: 10 },
      { id: 'w3', x: 920, y: 0, width: 320, height: 10 },
      { id: 'w4', x: 1400, y: 140, width: 10, height: 140 },
      { id: 'w5', x: 1400, y: 440, width: 10, height: 120 },
      { id: 'w6', x: 0, y: 400, width: 10, height: 180 },
      { id: 'w7', x: 1160, y: 990, width: 180, height: 10 },
      { id: 'w8', x: 440, y: 990, width: 140, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 860, y1: 0, x2: 860, y2: 680, thickness: 12 },
      { id: 'wl2', x1: 0, y1: 680, x2: 1400, y2: 680, thickness: 12 },
      { id: 'wl3', x1: 860, y1: 380, x2: 1400, y2: 380, thickness: 12 },
      { id: 'wl4', x1: 360, y1: 680, x2: 360, y2: 1000, thickness: 12 },
      { id: 'wl5', x1: 760, y1: 680, x2: 760, y2: 1000, thickness: 12 },
      { id: 'wl6', x1: 1060, y1: 680, x2: 1060, y2: 1000, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'counter', x: 100, y: 760, width: 170, height: 60, label: '前台', realHeightCm: 110 },
      { id: 'f2', kind: 'god_of_wealth', x: 60, y: 60, width: 55, height: 50, realHeightCm: 150 },
      { id: 'f3', kind: 'mirror', x: 900, y: 60, width: 12, height: 280, label: '操课镜墙', realHeightCm: 220 },
      { id: 'f4', kind: 'counter', x: 160, y: 140, width: 180, height: 70, label: '跑步机组', realHeightCm: 150 },
      { id: 'f5', kind: 'counter', x: 480, y: 140, width: 180, height: 70, label: '跑步机组', realHeightCm: 150 },
      { id: 'f6', kind: 'counter', x: 160, y: 380, width: 180, height: 70, label: '力量器械', realHeightCm: 180 },
      { id: 'f7', kind: 'counter', x: 480, y: 380, width: 180, height: 70, label: '力量器械', realHeightCm: 180 },
    ],
  },

  // 12. 药店诊所
  {
    id: 'store_pharmacy',
    name: '药店诊所',
    dimensions: { width: 900, height: 900 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '药品展售区', type: 'hall', x: 0, y: 0, width: 600, height: 600 },
      { id: 'r2', name: '诊室', type: 'booth', x: 600, y: 0, width: 300, height: 300 },
      { id: 'r3', name: '输液观察区', type: 'rest', x: 600, y: 300, width: 300, height: 300 },
      { id: 'r4', name: '收银取药区', type: 'cashier', x: 0, y: 600, width: 320, height: 300 },
      { id: 'r5', name: '药品库房', type: 'warehouse', x: 320, y: 600, width: 280, height: 300 },
      { id: 'r6', name: '卫生间', type: 'bathroom', x: 600, y: 600, width: 300, height: 300 },
    ],
    doors: [
      { x: 150, y: 890, width: 140, height: 10, direction: 'south', isMain: true },
      { x: 600, y: 100, width: 10, height: 60, direction: 'west' },
      { x: 600, y: 420, width: 10, height: 60, direction: 'west' },
      { x: 120, y: 600, width: 70, height: 10, direction: 'north' },
      { x: 480, y: 600, width: 70, height: 10, direction: 'north' },
      { x: 700, y: 600, width: 70, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 280, height: 10 },
      { id: 'w2', x: 420, y: 0, width: 140, height: 10 },
      { id: 'w3', x: 660, y: 0, width: 180, height: 10 },
      { id: 'w4', x: 900, y: 100, width: 10, height: 140 },
      { id: 'w5', x: 0, y: 400, width: 10, height: 180 },
      { id: 'w6', x: 40, y: 890, width: 90, height: 10 },
      { id: 'w7', x: 360, y: 890, width: 100, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 600, y1: 0, x2: 600, y2: 600, thickness: 12 },
      { id: 'wl2', x1: 0, y1: 600, x2: 900, y2: 600, thickness: 12 },
      { id: 'wl3', x1: 600, y1: 300, x2: 900, y2: 300, thickness: 12 },
      { id: 'wl4', x1: 320, y1: 600, x2: 320, y2: 900, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'cashier_desk', x: 90, y: 680, width: 130, height: 60, realHeightCm: 110 },
      { id: 'f2', kind: 'god_of_wealth', x: 60, y: 60, width: 55, height: 50, realHeightCm: 150 },
      { id: 'f3', kind: 'shelf', x: 140, y: 140, width: 180, height: 40, label: '药架', realHeightCm: 180 },
      { id: 'f4', kind: 'shelf', x: 380, y: 140, width: 160, height: 40, label: '药架', realHeightCm: 180 },
      { id: 'f5', kind: 'shelf', x: 140, y: 340, width: 180, height: 40, label: '药架', realHeightCm: 180 },
      { id: 'f6', kind: 'shelf', x: 380, y: 340, width: 160, height: 40, label: '药架', realHeightCm: 180 },
      { id: 'f7', kind: 'desk', x: 660, y: 100, width: 130, height: 60, label: '问诊桌', realHeightCm: 76 },
      { id: 'f8', kind: 'sofa', x: 660, y: 400, width: 160, height: 60, label: '输液椅', realHeightCm: 85 },
    ],
  },

  // 13. 小型办公室（开间工位 + 经理室 + 会议室）
  {
    id: 'office_small',
    name: '小型办公室',
    dimensions: { width: 900, height: 700 },
    orientation: 0,
    floorLevel: 8,
    totalFloors: 20,
    buildingEntryDirection: 'south',
    rooms: [
      { id: 'r1', name: '开放工位区', type: 'office', x: 0, y: 0, width: 560, height: 480 },
      { id: 'r2', name: '经理室', type: 'office', x: 560, y: 0, width: 340, height: 240 },
      { id: 'r3', name: '会议室', type: 'meeting', x: 560, y: 240, width: 340, height: 240 },
      { id: 'r4', name: '茶水间', type: 'rest', x: 300, y: 480, width: 260, height: 220 },
      { id: 'r5', name: '卫生间', type: 'toilet', x: 560, y: 480, width: 340, height: 220 },
      { id: 'r6', name: '前台接待', type: 'reception', x: 0, y: 480, width: 300, height: 220 },
    ],
    doors: [
      { x: 150, y: 690, width: 100, height: 10, direction: 'south', isMain: true },
      { x: 560, y: 100, width: 10, height: 60, direction: 'west' },
      { x: 560, y: 340, width: 10, height: 60, direction: 'west' },
      { x: 150, y: 480, width: 70, height: 10, direction: 'north' },
      { x: 400, y: 480, width: 70, height: 10, direction: 'north' },
      { x: 700, y: 480, width: 70, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 280, height: 10 },
      { id: 'w2', x: 400, y: 0, width: 140, height: 10 },
      { id: 'w3', x: 620, y: 0, width: 200, height: 10 },
      { id: 'w4', x: 900, y: 100, width: 10, height: 100 },
      { id: 'w5', x: 0, y: 300, width: 10, height: 150 },
      { id: 'w6', x: 900, y: 600, width: 10, height: 80 },
    ],
    walls: [
      { id: 'wl1', x1: 560, y1: 0, x2: 560, y2: 480, thickness: 12 },
      { id: 'wl2', x1: 0, y1: 480, x2: 900, y2: 480, thickness: 12 },
      { id: 'wl3', x1: 560, y1: 240, x2: 900, y2: 240, thickness: 12 },
      { id: 'wl4', x1: 300, y1: 480, x2: 300, y2: 700, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'counter', x: 80, y: 530, width: 150, height: 55, label: '前台', realHeightCm: 110 },
      { id: 'f2', kind: 'desk', x: 660, y: 100, width: 150, height: 70, label: '经理桌', realHeightCm: 76 },
      { id: 'f3', kind: 'desk', x: 100, y: 100, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f4', kind: 'desk', x: 320, y: 100, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f5', kind: 'desk', x: 100, y: 280, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f6', kind: 'desk', x: 320, y: 280, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f7', kind: 'god_of_wealth', x: 60, y: 60, width: 50, height: 45, realHeightCm: 150 },
    ],
  },

  // 14. 中型办公层（中部走廊 corridor 贯通）
  {
    id: 'office_mid',
    name: '中型办公层',
    dimensions: { width: 1400, height: 900 },
    orientation: 0,
    floorLevel: 12,
    totalFloors: 28,
    buildingEntryDirection: 'north',
    rooms: [
      { id: 'r1', name: '会议室A', type: 'meeting', x: 0, y: 0, width: 360, height: 380 },
      { id: 'r2', name: '会议室B', type: 'meeting', x: 360, y: 0, width: 320, height: 380 },
      { id: 'r3', name: '开放工位北区', type: 'office', x: 680, y: 0, width: 720, height: 380 },
      { id: 'r4', name: '中部走廊', type: 'corridor', x: 0, y: 380, width: 1400, height: 120 },
      { id: 'r5', name: '前台接待', type: 'reception', x: 0, y: 500, width: 320, height: 400 },
      { id: 'r6', name: '开放工位南区', type: 'office', x: 320, y: 500, width: 600, height: 400 },
      { id: 'r7', name: '总监室', type: 'office', x: 920, y: 500, width: 240, height: 400 },
      { id: 'r8', name: '卫生间', type: 'toilet', x: 1160, y: 500, width: 240, height: 180 },
      { id: 'r9', name: '茶水间', type: 'rest', x: 1160, y: 680, width: 240, height: 220 },
    ],
    doors: [
      { x: 100, y: 890, width: 120, height: 10, direction: 'south', isMain: true },
      { x: 160, y: 380, width: 80, height: 10, direction: 'north' },
      { x: 460, y: 380, width: 80, height: 10, direction: 'north' },
      { x: 900, y: 380, width: 100, height: 10, direction: 'north' },
      { x: 150, y: 500, width: 70, height: 10, direction: 'north' },
      { x: 600, y: 500, width: 80, height: 10, direction: 'north' },
      { x: 920, y: 680, width: 10, height: 60, direction: 'west' },
      { x: 1220, y: 500, width: 70, height: 10, direction: 'north' },
      { x: 1160, y: 740, width: 10, height: 60, direction: 'west' },
    ],
    windows: [
      { id: 'w1', x: 40, y: 0, width: 280, height: 10 },
      { id: 'w2', x: 400, y: 0, width: 240, height: 10 },
      { id: 'w3', x: 740, y: 0, width: 600, height: 10 },
      { id: 'w4', x: 1400, y: 540, width: 10, height: 100 },
      { id: 'w5', x: 1400, y: 720, width: 10, height: 100 },
      { id: 'w6', x: 0, y: 600, width: 10, height: 160 },
      { id: 'w7', x: 400, y: 890, width: 300, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 0, y1: 380, x2: 1400, y2: 380, thickness: 12 },
      { id: 'wl2', x1: 0, y1: 500, x2: 1400, y2: 500, thickness: 12 },
      { id: 'wl3', x1: 360, y1: 0, x2: 360, y2: 380, thickness: 12 },
      { id: 'wl4', x1: 680, y1: 0, x2: 680, y2: 380, thickness: 12 },
      { id: 'wl5', x1: 320, y1: 500, x2: 320, y2: 900, thickness: 12 },
      { id: 'wl6', x1: 920, y1: 500, x2: 920, y2: 900, thickness: 12 },
      { id: 'wl7', x1: 1160, y1: 500, x2: 1160, y2: 900, thickness: 12 },
      { id: 'wl8', x1: 1160, y1: 680, x2: 1400, y2: 680, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'counter', x: 80, y: 640, width: 160, height: 55, label: '前台', realHeightCm: 110 },
      { id: 'f2', kind: 'desk', x: 800, y: 120, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f3', kind: 'desk', x: 1050, y: 120, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f4', kind: 'desk', x: 800, y: 260, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f5', kind: 'desk', x: 440, y: 660, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f6', kind: 'desk', x: 660, y: 660, width: 130, height: 60, label: '工位', realHeightCm: 76 },
      { id: 'f7', kind: 'desk', x: 1000, y: 660, width: 140, height: 70, label: '总监桌', realHeightCm: 76 },
      { id: 'f8', kind: 'aquarium', x: 210, y: 600, width: 90, height: 45, realHeightCm: 130 },
    ],
  },

  // 15. 联合办公空间（共享工位 + 独立小间 + 专注舱）
  {
    id: 'office_coworking',
    name: '联合办公空间',
    dimensions: { width: 1200, height: 1000 },
    orientation: 0,
    floorLevel: 5,
    totalFloors: 15,
    buildingEntryDirection: 'south',
    rooms: [
      { id: 'r1', name: '会议室', type: 'meeting', x: 0, y: 0, width: 400, height: 220 },
      { id: 'r2', name: '前台接待', type: 'reception', x: 400, y: 0, width: 360, height: 220 },
      { id: 'r3', name: '专注舱', type: 'booth', x: 760, y: 0, width: 440, height: 220 },
      { id: 'r4', name: '共享工位区', type: 'office', x: 0, y: 220, width: 760, height: 520 },
      { id: 'r5', name: '独立小间A', type: 'office', x: 760, y: 220, width: 440, height: 240 },
      { id: 'r6', name: '独立小间B', type: 'office', x: 760, y: 460, width: 440, height: 280 },
      { id: 'r7', name: '走廊', type: 'corridor', x: 0, y: 740, width: 1200, height: 100 },
      { id: 'r8', name: '茶水休闲', type: 'rest', x: 0, y: 840, width: 420, height: 160 },
      { id: 'r9', name: '打印储物', type: 'storage', x: 420, y: 840, width: 300, height: 160 },
      { id: 'r10', name: '卫生间', type: 'toilet', x: 720, y: 840, width: 480, height: 160 },
    ],
    doors: [
      { x: 200, y: 990, width: 120, height: 10, direction: 'south', isMain: true },
      { x: 150, y: 220, width: 80, height: 10, direction: 'south' },
      { x: 500, y: 220, width: 80, height: 10, direction: 'south' },
      { x: 900, y: 220, width: 80, height: 10, direction: 'south' },
      { x: 760, y: 300, width: 10, height: 60, direction: 'west' },
      { x: 900, y: 740, width: 80, height: 10, direction: 'north' },
      { x: 300, y: 740, width: 100, height: 10, direction: 'north' },
      { x: 150, y: 840, width: 80, height: 10, direction: 'north' },
      { x: 560, y: 840, width: 80, height: 10, direction: 'north' },
      { x: 900, y: 840, width: 80, height: 10, direction: 'north' },
    ],
    windows: [
      { id: 'w1', x: 40, y: 0, width: 280, height: 10 },
      { id: 'w2', x: 460, y: 0, width: 220, height: 10 },
      { id: 'w3', x: 820, y: 0, width: 280, height: 10 },
      { id: 'w4', x: 1200, y: 80, width: 10, height: 120 },
      { id: 'w5', x: 0, y: 300, width: 10, height: 180 },
      { id: 'w6', x: 1200, y: 520, width: 10, height: 140 },
      { id: 'w7', x: 1200, y: 900, width: 10, height: 80 },
      { id: 'w8', x: 40, y: 990, width: 140, height: 10 },
      { id: 'w9', x: 240, y: 990, width: 140, height: 10 },
    ],
    walls: [
      { id: 'wl1', x1: 0, y1: 220, x2: 1200, y2: 220, thickness: 12 },
      { id: 'wl2', x1: 760, y1: 460, x2: 1200, y2: 460, thickness: 12 },
      { id: 'wl3', x1: 0, y1: 740, x2: 1200, y2: 740, thickness: 12 },
      { id: 'wl4', x1: 0, y1: 840, x2: 1200, y2: 840, thickness: 12 },
      { id: 'wl5', x1: 400, y1: 0, x2: 400, y2: 220, thickness: 12 },
      { id: 'wl6', x1: 760, y1: 0, x2: 760, y2: 740, thickness: 12 },
      { id: 'wl7', x1: 420, y1: 840, x2: 420, y2: 1000, thickness: 12 },
      { id: 'wl8', x1: 720, y1: 840, x2: 720, y2: 1000, thickness: 12 },
    ],
    furniture: [
      { id: 'f1', kind: 'counter', x: 500, y: 100, width: 160, height: 55, label: '前台', realHeightCm: 110 },
      { id: 'f2', kind: 'desk', x: 120, y: 340, width: 130, height: 60, label: '共享工位', realHeightCm: 76 },
      { id: 'f3', kind: 'desk', x: 340, y: 340, width: 130, height: 60, label: '共享工位', realHeightCm: 76 },
      { id: 'f4', kind: 'desk', x: 120, y: 520, width: 130, height: 60, label: '共享工位', realHeightCm: 76 },
      { id: 'f5', kind: 'desk', x: 340, y: 520, width: 130, height: 60, label: '共享工位', realHeightCm: 76 },
      { id: 'f6', kind: 'desk', x: 860, y: 340, width: 130, height: 60, realHeightCm: 76 },
      { id: 'f7', kind: 'desk', x: 860, y: 560, width: 130, height: 60, realHeightCm: 76 },
      { id: 'f8', kind: 'god_of_wealth', x: 700, y: 60, width: 50, height: 45, realHeightCm: 150 },
      { id: 'f9', kind: 'sofa', x: 120, y: 900, width: 160, height: 60, label: '休闲沙发', realHeightCm: 85 },
    ],
  },
];

/** 按业态关键词推荐模板 */
export function recommendStoreLayout(businessType: string): FloorPlan | undefined {
  const map: Array<[RegExp, string]> = [
    [/火锅/, 'store_hotpot'],
    [/奶茶|饮品|果汁|档口/, 'store_milktea'],
    [/书|文创|文具/, 'store_bookstore'],
    [/健身|瑜伽|拳馆|运动/, 'store_gym'],
    [/药|诊所|医/, 'store_pharmacy'],
    [/超市/, 'store_supermarket'],
    [/餐|饮|食|饭|厨/, 'store_restaurant'],
    [/服装|服饰|鞋|包/, 'store_clothing'],
    [/美容|美发|理发|美甲|spa/i, 'store_beauty'],
    [/联合办公|共享办公|众创/, 'office_coworking'],
    [/公司|企业|办公层|写字楼/, 'office_mid'],
    [/办公|工作室|设计|咨询|中介/, 'office_small'],
    [/茶|咖啡|吧/, 'store_teahouse'],
    [/零售|便利|杂货/, 'store_retail_s'],
  ];
  for (const [re, id] of map) {
    if (re.test(businessType)) return PRESET_STORE_LAYOUTS.find(p => p.id === id);
  }
  return undefined;
}

/**
 * B525：财神位坐向自适应对齐；B528 泛化输入以兼容两种标记形状：
 *  - ShopPositionMark（门店 shop_position_calc：kind='wealth' + auspicious）
 *  - MarkerData（居家 auspicious_positions：type='wealth'，无 auspicious 字段即视为吉位）
 * 模板内 god_of_wealth 家具坐标为固定预设，未随坐向变化；本函数将户型内
 * 财神位家具对齐到八宅财位（生气方）标记。
 * 坐标系一致：标记坐标与模板家具同为户型 dimensions 像素系（100px≈1m）。
 * 规则：
 *  - 仅当存在财位标记时移动（无标记原样返回，不臆造方位）；
 *  - 移动后家具中心对准财位标记点，并钳制在户型边界内（留 8px 边距）；
 *  - 不修改其它家具（收银台等由 design/编辑器负责）。
 */
export function alignGodOfWealth(
  plan: FloorPlan,
  shopPositions: { marks: Array<{ kind?: string; type?: string; auspicious?: boolean; worldX: number; worldY: number }> } | null | undefined,
): FloorPlan {
  const wealth = shopPositions?.marks?.find(m =>
    (m.kind === 'wealth' || m.type === 'wealth') && (m.auspicious ?? true));
  if (!wealth || !plan.furniture?.length) return plan;
  const margin = 8;
  const maxX = Math.max(margin, plan.dimensions.width - margin);
  const maxY = Math.max(margin, plan.dimensions.height - margin);
  const furniture = plan.furniture.map(f => {
    if (f.kind !== 'god_of_wealth') return f;
    const cx = Math.min(maxX, Math.max(margin, wealth.worldX));
    const cy = Math.min(maxY, Math.max(margin, wealth.worldY));
    return { ...f, x: Math.round(cx - f.width / 2), y: Math.round(cy - f.height / 2) };
  });
  return { ...plan, furniture };
}
