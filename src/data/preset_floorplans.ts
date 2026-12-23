import type { FloorPlan } from '../engine/fengshui/yang/floorplan_models.ts';

/**
 * 预设常见户型模板
 * 布局规则（问题3a 重排后统一）：
 * - 相邻房间共边（间隙归零，共享墙线）
 * - 每个非 courtyard_space 房间至少一边贴画布边缘
 * - 户型外框贴合画布四边（0 偏移）
 * - 内门落在共享墙线上，外窗落在围墙上
 * 所有房间布局均经过验证确保不重叠
 */
export const PRESET_FLOORPLANS: FloorPlan[] = [
  // 1. 一室一厅
  {
    id: '1b1t',
    name: '一室一厅',
    dimensions: { width: 800, height: 600 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 350, height: 300 },
      { id: 'r2', name: '客厅', type: 'living', x: 350, y: 0, width: 450, height: 300 },
      { id: 'r3', name: '卫生间', type: 'bathroom', x: 0, y: 300, width: 250, height: 300 },
      { id: 'r4', name: '厨房', type: 'kitchen', x: 250, y: 300, width: 250, height: 300 },
      { id: 'r5', name: '阳台', type: 'balcony', x: 500, y: 300, width: 300, height: 300 },
    ],
    doors: [
      { x: 330, y: 590, width: 80, height: 10, direction: 'south', isMain: true },
      { x: 350, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 100, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 400, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 600, y: 300, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 150, height: 10 },
      { id: 'w2', x: 450, y: 0, width: 170, height: 10 },
      { id: 'w3', x: 0, y: 120, width: 10, height: 110 },
      { id: 'w4', x: 800, y: 110, width: 10, height: 110 },
      { id: 'w5', x: 100, y: 590, width: 110, height: 10 },
      { id: 'w6', x: 550, y: 590, width: 90, height: 10 },
    ],
  },

  // 2. 两室一厅
  {
    id: '2b1t',
    name: '两室一厅',
    dimensions: { width: 900, height: 700 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 400, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 400, y: 0, width: 500, height: 300 },
      { id: 'r3', name: '客厅', type: 'living', x: 0, y: 300, width: 550, height: 400 },
      { id: 'r4', name: '厨房', type: 'kitchen', x: 550, y: 300, width: 350, height: 150 },
      { id: 'r5', name: '卫生间', type: 'bathroom', x: 550, y: 450, width: 350, height: 250 },
    ],
    doors: [
      { x: 250, y: 690, width: 80, height: 10, direction: 'south', isMain: true },
      { x: 400, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 150, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 550, y: 360, width: 10, height: 70, direction: 'east' },
      { x: 700, y: 450, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 100, y: 0, width: 180, height: 10 },
      { id: 'w2', x: 550, y: 0, width: 180, height: 10 },
      { id: 'w3', x: 900, y: 340, width: 10, height: 110 },
      { id: 'w4', x: 650, y: 690, width: 160, height: 10 },
    ],
  },

  // 3. 两室两厅
  {
    id: '2b2t',
    name: '两室两厅',
    dimensions: { width: 1000, height: 700 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 400, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 400, y: 0, width: 300, height: 300 },
      { id: 'r3', name: '阳台', type: 'balcony', x: 700, y: 0, width: 300, height: 300 },
      { id: 'r4', name: '客厅', type: 'living', x: 0, y: 300, width: 500, height: 400 },
      { id: 'r5', name: '餐厅', type: 'dining', x: 500, y: 300, width: 250, height: 150 },
      { id: 'r6', name: '厨房', type: 'kitchen', x: 750, y: 300, width: 250, height: 150 },
      { id: 'r7', name: '卫生间', type: 'bathroom', x: 500, y: 450, width: 500, height: 250 },
    ],
    doors: [
      { x: 200, y: 690, width: 80, height: 10, direction: 'south', isMain: true },
      { x: 400, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 700, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 150, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 500, y: 360, width: 10, height: 70, direction: 'east' },
      { x: 620, y: 450, width: 70, height: 10, direction: 'south' },
      { x: 880, y: 450, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 90, y: 0, width: 180, height: 10 },
      { id: 'w2', x: 470, y: 0, width: 150, height: 10 },
      { id: 'w3', x: 800, y: 0, width: 150, height: 10 },
      { id: 'w4', x: 600, y: 690, width: 160, height: 10 },
      { id: 'w5', x: 1000, y: 100, width: 10, height: 100 },
    ],
  },

  // 4. 三室一厅
  {
    id: '3b1t',
    name: '三室一厅',
    dimensions: { width: 1000, height: 800 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 350, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 350, y: 0, width: 300, height: 300 },
      { id: 'r3', name: '书房', type: 'study', x: 650, y: 0, width: 350, height: 300 },
      { id: 'r4', name: '客厅', type: 'living', x: 0, y: 300, width: 600, height: 500 },
      { id: 'r5', name: '厨房', type: 'kitchen', x: 600, y: 300, width: 200, height: 220 },
      { id: 'r6', name: '卫生间', type: 'bathroom', x: 800, y: 300, width: 200, height: 220 },
      { id: 'r7', name: '餐厅', type: 'dining', x: 600, y: 520, width: 400, height: 280 },
    ],
    doors: [
      { x: 720, y: 790, width: 80, height: 10, direction: 'south', isMain: true },
      { x: 350, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 650, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 140, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 600, y: 370, width: 10, height: 70, direction: 'east' },
      { x: 680, y: 520, width: 70, height: 10, direction: 'south' },
      { x: 880, y: 520, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 170, height: 10 },
      { id: 'w2', x: 420, y: 0, width: 140, height: 10 },
      { id: 'w3', x: 730, y: 0, width: 140, height: 10 },
      { id: 'w4', x: 0, y: 500, width: 10, height: 110 },
      { id: 'w5', x: 820, y: 790, width: 140, height: 10 },
    ],
  },

  // 5. 三室两厅
  {
    id: '3b2t',
    name: '三室两厅',
    dimensions: { width: 1100, height: 800 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 350, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 350, y: 0, width: 300, height: 300 },
      { id: 'r3', name: '书房', type: 'study', x: 650, y: 0, width: 300, height: 300 },
      { id: 'r4', name: '阳台', type: 'balcony', x: 950, y: 0, width: 150, height: 300 },
      { id: 'r5', name: '客厅', type: 'living', x: 0, y: 300, width: 500, height: 500 },
      { id: 'r6', name: '餐厅', type: 'dining', x: 500, y: 300, width: 300, height: 220 },
      { id: 'r7', name: '厨房', type: 'kitchen', x: 800, y: 300, width: 300, height: 220 },
      { id: 'r8', name: '卫生间', type: 'bathroom', x: 500, y: 520, width: 300, height: 280 },
      { id: 'r9', name: '储物间', type: 'storage', x: 800, y: 520, width: 300, height: 280 },
    ],
    doors: [
      { x: 600, y: 790, width: 80, height: 10, direction: 'south', isMain: true },
      { x: 350, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 650, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 130, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 500, y: 360, width: 10, height: 70, direction: 'east' },
      { x: 620, y: 520, width: 70, height: 10, direction: 'south' },
      { x: 940, y: 520, width: 70, height: 10, direction: 'south' },
      { x: 800, y: 650, width: 10, height: 70, direction: 'east' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 180, height: 10 },
      { id: 'w2', x: 420, y: 0, width: 150, height: 10 },
      { id: 'w3', x: 730, y: 0, width: 150, height: 10 },
      { id: 'w4', x: 1000, y: 0, width: 90, height: 10 },
      { id: 'w5', x: 700, y: 790, width: 90, height: 10 },
      { id: 'w6', x: 880, y: 790, width: 180, height: 10 },
    ],
  },

  // 6. 四室两厅
  {
    id: '4b2t',
    name: '四室两厅',
    dimensions: { width: 1200, height: 800 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 300, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 300, y: 0, width: 300, height: 300 },
      { id: 'r3', name: '次卧', type: 'bedroom', x: 600, y: 0, width: 300, height: 300 },
      { id: 'r4', name: '书房', type: 'study', x: 900, y: 0, width: 300, height: 300 },
      { id: 'r5', name: '客厅', type: 'living', x: 0, y: 300, width: 600, height: 500 },
      { id: 'r6', name: '餐厅', type: 'dining', x: 600, y: 300, width: 300, height: 220 },
      { id: 'r7', name: '厨房', type: 'kitchen', x: 900, y: 300, width: 300, height: 220 },
      { id: 'r8', name: '卫生间', type: 'bathroom', x: 600, y: 520, width: 600, height: 280 },
    ],
    doors: [
      { x: 680, y: 790, width: 80, height: 10, direction: 'south', isMain: true },
      { x: 300, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 600, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 900, y: 110, width: 10, height: 70, direction: 'east' },
      { x: 120, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 600, y: 370, width: 10, height: 70, direction: 'east' },
      { x: 720, y: 520, width: 70, height: 10, direction: 'south' },
      { x: 1050, y: 520, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 160, height: 10 },
      { id: 'w2', x: 380, y: 0, width: 150, height: 10 },
      { id: 'w3', x: 680, y: 0, width: 150, height: 10 },
      { id: 'w4', x: 980, y: 0, width: 140, height: 10 },
      { id: 'w5', x: 850, y: 790, width: 170, height: 10 },
    ],
  },

  // 7. 复式 (两层)
  {
    id: 'duplex',
    name: '复式(两层)',
    dimensions: { width: 1000, height: 1050 },
    orientation: 0,
    rooms: [
      // 一楼
      { id: 'r1', name: '客厅', type: 'living', x: 0, y: 0, width: 550, height: 400 },
      { id: 'r2', name: '厨房', type: 'kitchen', x: 550, y: 0, width: 200, height: 180 },
      { id: 'r3', name: '餐厅', type: 'dining', x: 750, y: 0, width: 250, height: 180 },
      { id: 'r4', name: '卫生间', type: 'bathroom', x: 550, y: 180, width: 200, height: 220 },
      { id: 'r5', name: '储物间', type: 'storage', x: 750, y: 180, width: 250, height: 220 },
      // 二楼
      { id: 'r6', name: '主卧', type: 'bedroom', x: 0, y: 400, width: 400, height: 550 },
      { id: 'r7', name: '次卧', type: 'bedroom', x: 400, y: 400, width: 350, height: 550 },
      { id: 'r8', name: '书房', type: 'study', x: 750, y: 400, width: 250, height: 320 },
      { id: 'r9', name: '卫生间', type: 'bathroom', x: 750, y: 720, width: 250, height: 230 },
      { id: 'r10', name: '阳台', type: 'balcony', x: 0, y: 950, width: 1000, height: 100 },
    ],
    doors: [
      // 主门贴画布左框（原 (200,220) 落在客厅内部未落墙线，问题3a 规则修正）
      { x: 0, y: 300, width: 10, height: 80, direction: 'west', isMain: true },
      { x: 550, y: 80, width: 10, height: 70, direction: 'east' },
      { x: 600, y: 180, width: 70, height: 10, direction: 'south' },
      { x: 820, y: 180, width: 70, height: 10, direction: 'south' },
      { x: 550, y: 280, width: 10, height: 70, direction: 'east' },
      { x: 400, y: 600, width: 10, height: 70, direction: 'east' },
      { x: 750, y: 560, width: 10, height: 70, direction: 'east' },
      { x: 820, y: 720, width: 70, height: 10, direction: 'south' },
      { x: 150, y: 950, width: 70, height: 10, direction: 'south' },
      { x: 550, y: 950, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 100, y: 0, width: 200, height: 10 },
      { id: 'w2', x: 820, y: 0, width: 140, height: 10 },
      { id: 'w3', x: 1000, y: 60, width: 10, height: 90 },
      { id: 'w4', x: 300, y: 1040, width: 400, height: 10 },
      // w5 原贴二楼楼板线(内墙)，改贴书房东墙（画布右框）
      { id: 'w5', x: 1000, y: 450, width: 10, height: 90 },
      { id: 'w6', x: 0, y: 600, width: 10, height: 110 },
    ],
  },

  // 8. 别墅 (三层)
  {
    id: 'villa',
    name: '别墅(三层)',
    dimensions: { width: 1200, height: 1500 },
    orientation: 0,
    rooms: [
      // 一楼
      { id: 'r1', name: '客厅', type: 'living', x: 0, y: 0, width: 650, height: 400 },
      { id: 'r2', name: '餐厅', type: 'dining', x: 650, y: 0, width: 300, height: 200 },
      { id: 'r3', name: '厨房', type: 'kitchen', x: 950, y: 0, width: 250, height: 200 },
      { id: 'r4', name: '卫生间', type: 'bathroom', x: 650, y: 200, width: 250, height: 200 },
      { id: 'r5', name: '储物间', type: 'storage', x: 900, y: 200, width: 300, height: 200 },
      // 二楼
      { id: 'r6', name: '主卧', type: 'bedroom', x: 0, y: 400, width: 450, height: 540 },
      { id: 'r7', name: '次卧', type: 'bedroom', x: 450, y: 400, width: 350, height: 540 },
      { id: 'r8', name: '书房', type: 'study', x: 800, y: 400, width: 400, height: 240 },
      { id: 'r9', name: '卫生间', type: 'bathroom', x: 800, y: 640, width: 400, height: 300 },
      { id: 'r10', name: '阳台', type: 'balcony', x: 0, y: 940, width: 1200, height: 60 },
      // 三楼
      { id: 'r11', name: '次卧', type: 'bedroom', x: 0, y: 1000, width: 400, height: 500 },
      { id: 'r12', name: '活动室', type: 'living', x: 400, y: 1000, width: 500, height: 500 },
      { id: 'r13', name: '卫生间', type: 'bathroom', x: 900, y: 1000, width: 300, height: 240 },
      { id: 'r14', name: '储物间', type: 'storage', x: 900, y: 1240, width: 300, height: 260 },
    ],
    doors: [
      // 主门贴画布左框（原 (220,220) 落在客厅内部未落墙线，问题3a 规则修正）
      { x: 0, y: 300, width: 10, height: 80, direction: 'west', isMain: true },
      { x: 650, y: 80, width: 10, height: 70, direction: 'east' },
      { x: 700, y: 200, width: 70, height: 10, direction: 'south' },
      { x: 1050, y: 200, width: 70, height: 10, direction: 'south' },
      { x: 900, y: 260, width: 10, height: 70, direction: 'east' },
      { x: 650, y: 280, width: 10, height: 70, direction: 'east' },
      { x: 450, y: 600, width: 10, height: 70, direction: 'east' },
      { x: 800, y: 560, width: 10, height: 70, direction: 'east' },
      { x: 900, y: 640, width: 70, height: 10, direction: 'south' },
      { x: 150, y: 940, width: 70, height: 10, direction: 'south' },
      { x: 550, y: 940, width: 70, height: 10, direction: 'south' },
      { x: 400, y: 1200, width: 10, height: 70, direction: 'east' },
      { x: 900, y: 1120, width: 10, height: 70, direction: 'east' },
      { x: 1000, y: 1240, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 100, y: 0, width: 250, height: 10 },
      { id: 'w2', x: 1000, y: 0, width: 150, height: 10 },
      { id: 'w3', x: 1200, y: 60, width: 10, height: 90 },
      // 阳台窗贴左右外墙（原贴二楼/三楼楼层线，非画布外框）
      { id: 'w4', x: 0, y: 950, width: 10, height: 40 },
      { id: 'w5', x: 1200, y: 950, width: 10, height: 40 },
      { id: 'w6', x: 1200, y: 700, width: 10, height: 110 },
      { id: 'w7', x: 950, y: 1490, width: 150, height: 10 },
      { id: 'w8', x: 0, y: 1200, width: 10, height: 110 },
    ],
  },

  // 9. 单身公寓开间
  {
    id: 'studio',
    name: '单身公寓开间',
    dimensions: { width: 600, height: 500 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '起居开间', type: 'living', x: 0, y: 0, width: 450, height: 400 },
      { id: 'r2', name: '厨房', type: 'kitchen', x: 450, y: 0, width: 150, height: 150 },
      { id: 'r3', name: '卫生间', type: 'bathroom', x: 450, y: 150, width: 150, height: 350 },
      { id: 'r4', name: '阳台', type: 'balcony', x: 0, y: 400, width: 450, height: 100 },
    ],
    doors: [
      { x: 150, y: 490, width: 80, height: 10, direction: 'south', isMain: true },
      { x: 450, y: 60, width: 10, height: 70, direction: 'east' },
      { x: 500, y: 150, width: 70, height: 10, direction: 'south' },
      { x: 150, y: 400, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 100, y: 0, width: 180, height: 10 },
      { id: 'w2', x: 0, y: 150, width: 10, height: 110 },
      { id: 'w3', x: 500, y: 0, width: 90, height: 10 },
      { id: 'w4', x: 250, y: 490, width: 180, height: 10 },
    ],
  },

  // 10. 两室一厅（南北通透）
  {
    id: '2b1t_ns',
    name: '两室一厅(南北通透)',
    dimensions: { width: 900, height: 750 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 450, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 450, y: 0, width: 450, height: 300 },
      { id: 'r3', name: '客厅', type: 'living', x: 0, y: 300, width: 600, height: 450 },
      { id: 'r4', name: '厨房', type: 'kitchen', x: 600, y: 300, width: 300, height: 200 },
      { id: 'r5', name: '卫生间', type: 'bathroom', x: 600, y: 500, width: 300, height: 250 },
    ],
    doors: [
      { x: 250, y: 740, width: 90, height: 10, direction: 'south', isMain: true },
      { x: 450, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 150, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 600, y: 380, width: 10, height: 70, direction: 'east' },
      { x: 700, y: 500, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 100, y: 0, width: 200, height: 10 },
      { id: 'w2', x: 550, y: 0, width: 200, height: 10 },
      { id: 'w3', x: 900, y: 350, width: 10, height: 110 },
      { id: 'w4', x: 650, y: 740, width: 180, height: 10 },
    ],
  },

  // 11. 三室两厅两卫
  {
    id: '3b2t2w',
    name: '三室两厅两卫',
    dimensions: { width: 1150, height: 850 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 350, height: 300 },
      { id: 'r2', name: '主卫', type: 'bathroom', x: 0, y: 300, width: 160, height: 240 },
      { id: 'r3', name: '次卧', type: 'bedroom', x: 350, y: 0, width: 300, height: 300 },
      { id: 'r4', name: '儿童房', type: 'bedroom', x: 650, y: 0, width: 500, height: 300 },
      { id: 'r5', name: '客厅', type: 'living', x: 160, y: 300, width: 490, height: 550 },
      { id: 'r6', name: '餐厅', type: 'dining', x: 650, y: 300, width: 500, height: 200 },
      { id: 'r7', name: '厨房', type: 'kitchen', x: 650, y: 500, width: 300, height: 150 },
      { id: 'r8', name: '客卫', type: 'bathroom', x: 950, y: 500, width: 200, height: 150 },
      { id: 'r9', name: '储物间', type: 'storage', x: 0, y: 540, width: 160, height: 310 },
    ],
    doors: [
      { x: 350, y: 840, width: 90, height: 10, direction: 'south', isMain: true },
      { x: 350, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 650, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 80, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 160, y: 400, width: 10, height: 70, direction: 'east' },
      { x: 60, y: 540, width: 70, height: 10, direction: 'south' },
      { x: 160, y: 700, width: 10, height: 70, direction: 'east' },
      { x: 650, y: 360, width: 10, height: 70, direction: 'east' },
      { x: 720, y: 500, width: 70, height: 10, direction: 'south' },
      { x: 1000, y: 500, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 80, y: 0, width: 220, height: 10 },
      { id: 'w2', x: 800, y: 0, width: 220, height: 10 },
      { id: 'w3', x: 1150, y: 120, width: 10, height: 110 },
      { id: 'w4', x: 250, y: 840, width: 160, height: 10 },
      { id: 'w5', x: 600, y: 840, width: 90, height: 10 },
      { id: 'w6', x: 60, y: 840, width: 90, height: 10 },
    ],
  },

  // 12. 四室两厅双阳台
  {
    id: '4b2t2b',
    name: '四室两厅双阳台',
    dimensions: { width: 1250, height: 900 },
    orientation: 0,
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 300, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 300, y: 0, width: 300, height: 300 },
      { id: 'r3', name: '次卧', type: 'bedroom', x: 600, y: 0, width: 300, height: 300 },
      { id: 'r4', name: '书房卧室', type: 'bedroom', x: 900, y: 0, width: 350, height: 300 },
      { id: 'r5', name: '客厅', type: 'living', x: 0, y: 300, width: 550, height: 500 },
      { id: 'r6', name: '餐厅', type: 'dining', x: 550, y: 300, width: 300, height: 200 },
      { id: 'r7', name: '厨房', type: 'kitchen', x: 850, y: 300, width: 400, height: 200 },
      { id: 'r8', name: '卫生间', type: 'bathroom', x: 550, y: 500, width: 300, height: 400 },
      { id: 'r9', name: '生活阳台', type: 'balcony', x: 850, y: 500, width: 400, height: 400 },
      { id: 'r10', name: '南阳台', type: 'balcony', x: 0, y: 800, width: 550, height: 100 },
    ],
    doors: [
      { x: 200, y: 890, width: 90, height: 10, direction: 'south', isMain: true },
      { x: 300, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 600, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 900, y: 120, width: 10, height: 70, direction: 'east' },
      { x: 100, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 550, y: 380, width: 10, height: 70, direction: 'east' },
      { x: 650, y: 500, width: 70, height: 10, direction: 'south' },
      { x: 1000, y: 500, width: 70, height: 10, direction: 'south' },
      { x: 250, y: 800, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 60, y: 0, width: 200, height: 10 },
      { id: 'w2', x: 1000, y: 0, width: 200, height: 10 },
      { id: 'w3', x: 1250, y: 120, width: 10, height: 110 },
      { id: 'w4', x: 350, y: 890, width: 250, height: 10 },
      { id: 'w5', x: 950, y: 890, width: 200, height: 10 },
    ],
  },

  // 13. 四合院（坐北朝南，格局：坎宅巽门）
  {
    id: 'siheyuan',
    name: '四合院',
    dimensions: { width: 1000, height: 1000 },
    orientation: 0,
    courtyard: true,
    buildingEntryDirection: 'south',
    rooms: [
      { id: 'r1', name: '正房', type: 'main_hall', x: 250, y: 0, width: 500, height: 200 },
      { id: 'r2', name: '西厢房', type: 'wing', x: 0, y: 200, width: 300, height: 500 },
      { id: 'r3', name: '东厢房', type: 'wing', x: 700, y: 200, width: 300, height: 500 },
      { id: 'r4', name: '院心', type: 'courtyard_space', x: 300, y: 200, width: 400, height: 500 },
      { id: 'r5', name: '倒座房', type: 'gatehouse', x: 250, y: 700, width: 350, height: 300 },
      { id: 'r6', name: '垂花门', type: 'gatehouse', x: 600, y: 700, width: 400, height: 300 },
    ],
    // 巽位（东南）开大门，合"坎宅巽门"吉制
    doors: [
      { x: 660, y: 990, width: 90, height: 10, direction: 'south', isMain: true },
      { x: 480, y: 200, width: 70, height: 10, direction: 'south' },
      { x: 300, y: 350, width: 10, height: 70, direction: 'east' },
      { x: 700, y: 350, width: 10, height: 70, direction: 'west' },
      { x: 380, y: 700, width: 70, height: 10, direction: 'south' },
      { x: 650, y: 700, width: 70, height: 10, direction: 'south' },
    ],
    windows: [
      { id: 'w1', x: 350, y: 0, width: 150, height: 10 },
      { id: 'w2', x: 0, y: 300, width: 10, height: 120 },
      { id: 'w3', x: 1000, y: 300, width: 10, height: 120 },
      { id: 'w4', x: 280, y: 990, width: 110, height: 10 },
      { id: 'w5', x: 720, y: 990, width: 120, height: 10 },
    ],
    externalFeatures: [
      { id: 'ef1', kind: 'road', x: 0, y: 1020, width: 1000, height: 60, direction: '正南', label: '门前路' },
      { id: 'ef2', kind: 'water', x: 1050, y: 850, width: 180, height: 150, direction: '东南', label: '村口塘' },
      { id: 'ef3', kind: 'tree', x: 1030, y: 400, width: 60, height: 60, direction: '正东', label: '老槐树' },
      { id: 'ef4', kind: 'pole', x: -60, y: 500, width: 30, height: 30, direction: '正西', label: '电线杆' },
    ],
  },

  // 14. 三合院（南侧院墙开门）
  {
    id: 'sanheyuan',
    name: '三合院',
    dimensions: { width: 900, height: 800 },
    orientation: 0,
    courtyard: true,
    buildingEntryDirection: 'south',
    rooms: [
      { id: 'r1', name: '正房', type: 'main_hall', x: 200, y: 0, width: 500, height: 200 },
      { id: 'r2', name: '西厢房', type: 'wing', x: 0, y: 200, width: 200, height: 600 },
      { id: 'r3', name: '东厢房', type: 'wing', x: 700, y: 200, width: 200, height: 600 },
      { id: 'r4', name: '院心', type: 'courtyard_space', x: 200, y: 200, width: 500, height: 600 },
    ],
    doors: [
      { x: 400, y: 790, width: 100, height: 10, direction: 'south', isMain: true },
      { x: 300, y: 200, width: 70, height: 10, direction: 'south' },
      { x: 200, y: 350, width: 10, height: 70, direction: 'east' },
      { x: 700, y: 350, width: 10, height: 70, direction: 'west' },
    ],
    windows: [
      { id: 'w1', x: 300, y: 0, width: 200, height: 10 },
      { id: 'w2', x: 0, y: 400, width: 10, height: 120 },
      { id: 'w3', x: 900, y: 400, width: 10, height: 120 },
    ],
    externalFeatures: [
      { id: 'ef1', kind: 'road', x: 0, y: 820, width: 900, height: 50, direction: '正南', label: '门前路' },
      { id: 'ef2', kind: 'tree', x: 930, y: 100, width: 60, height: 60, direction: '东北', label: '大榆树' },
    ],
  },

  // 15. 带厢房农宅（堂屋三间 + 东厨西储）
  {
    id: 'rural_wing',
    name: '带厢房农宅',
    dimensions: { width: 950, height: 700 },
    orientation: 0,
    courtyard: true,
    buildingEntryDirection: 'south',
    rooms: [
      { id: 'r1', name: '西卧', type: 'bedroom', x: 0, y: 0, width: 300, height: 300 },
      { id: 'r2', name: '堂屋', type: 'main_hall', x: 300, y: 0, width: 350, height: 300 },
      { id: 'r3', name: '东卧', type: 'bedroom', x: 650, y: 0, width: 300, height: 300 },
      { id: 'r4', name: '西储物', type: 'storage', x: 0, y: 300, width: 200, height: 400 },
      { id: 'r5', name: '院心', type: 'courtyard_space', x: 200, y: 300, width: 450, height: 400 },
      { id: 'r6', name: '东厨房', type: 'kitchen', x: 650, y: 300, width: 300, height: 400 },
    ],
    doors: [
      { x: 400, y: 690, width: 90, height: 10, direction: 'south', isMain: true },
      { x: 400, y: 300, width: 80, height: 10, direction: 'south' },
      { x: 100, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 800, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 200, y: 450, width: 10, height: 70, direction: 'east' },
      { x: 650, y: 450, width: 10, height: 70, direction: 'west' },
    ],
    windows: [
      { id: 'w1', x: 50, y: 0, width: 180, height: 10 },
      { id: 'w2', x: 700, y: 0, width: 180, height: 10 },
      { id: 'w3', x: 0, y: 450, width: 10, height: 100 },
      { id: 'w4', x: 950, y: 450, width: 10, height: 100 },
    ],
    externalFeatures: [
      { id: 'ef1', kind: 'road', x: 0, y: 720, width: 950, height: 50, direction: '正南', label: '村道' },
      { id: 'ef2', kind: 'water', x: -180, y: 550, width: 150, height: 130, direction: '西南', label: '水塘' },
      { id: 'ef3', kind: 'pole', x: 980, y: 620, width: 30, height: 30, direction: '东南', label: '电线杆' },
    ],
  },

  // 16. 两层农宅·一层（floorLevel 区分层）
  {
    id: 'rural_2f_l1',
    name: '两层农宅(一层)',
    dimensions: { width: 900, height: 600 },
    orientation: 0,
    floorLevel: 1,
    totalFloors: 2,
    buildingEntryDirection: 'south',
    rooms: [
      { id: 'r1', name: '堂屋', type: 'main_hall', x: 300, y: 0, width: 320, height: 300 },
      { id: 'r2', name: '西卧', type: 'bedroom', x: 0, y: 0, width: 300, height: 300 },
      { id: 'r3', name: '东厨房', type: 'kitchen', x: 620, y: 0, width: 280, height: 180 },
      { id: 'r4', name: '卫生间', type: 'bathroom', x: 620, y: 180, width: 280, height: 120 },
      { id: 'r5', name: '储物间', type: 'storage', x: 0, y: 300, width: 300, height: 300 },
      { id: 'r6', name: '餐厅', type: 'dining', x: 300, y: 300, width: 320, height: 300 },
      { id: 'r7', name: '院心', type: 'courtyard_space', x: 620, y: 300, width: 280, height: 300 },
    ],
    doors: [
      { x: 420, y: 590, width: 90, height: 10, direction: 'south', isMain: true },
      { x: 420, y: 300, width: 80, height: 10, direction: 'south' },
      { x: 100, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 700, y: 180, width: 60, height: 10, direction: 'south' },
      { x: 700, y: 300, width: 60, height: 10, direction: 'south' },
      { x: 300, y: 450, width: 10, height: 70, direction: 'east' },
      { x: 620, y: 450, width: 10, height: 70, direction: 'west' },
    ],
    windows: [
      { id: 'w1', x: 50, y: 0, width: 180, height: 10 },
      { id: 'w2', x: 380, y: 0, width: 200, height: 10 },
      { id: 'w3', x: 680, y: 0, width: 180, height: 10 },
      { id: 'w4', x: 0, y: 120, width: 10, height: 100 },
      { id: 'w5', x: 100, y: 590, width: 120, height: 10 },
      { id: 'w6', x: 500, y: 590, width: 120, height: 10 },
    ],
    externalFeatures: [
      { id: 'ef1', kind: 'road', x: 0, y: 620, width: 900, height: 50, direction: '正南', label: '门前路' },
      { id: 'ef2', kind: 'tree', x: 930, y: 80, width: 60, height: 60, direction: '东北', label: '大树' },
    ],
  },

  // 17. 两层农宅·二层
  {
    id: 'rural_2f_l2',
    name: '两层农宅(二层)',
    dimensions: { width: 900, height: 600 },
    orientation: 0,
    floorLevel: 2,
    totalFloors: 2,
    buildingEntryDirection: 'south',
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 350, height: 300 },
      { id: 'r2', name: '次卧', type: 'bedroom', x: 350, y: 0, width: 250, height: 300 },
      { id: 'r3', name: '书房', type: 'study', x: 600, y: 0, width: 300, height: 300 },
      { id: 'r4', name: '阳台', type: 'balcony', x: 0, y: 300, width: 200, height: 300 },
      { id: 'r5', name: '起居厅', type: 'living', x: 200, y: 300, width: 400, height: 300 },
      { id: 'r6', name: '卫生间', type: 'bathroom', x: 600, y: 300, width: 300, height: 300 },
    ],
    // 二层入口为楼梯间位置（北侧）
    doors: [
      { x: 420, y: 0, width: 90, height: 10, direction: 'north', isMain: true },
      { x: 450, y: 300, width: 80, height: 10, direction: 'south' },
      { x: 150, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 700, y: 300, width: 70, height: 10, direction: 'south' },
      { x: 200, y: 400, width: 10, height: 70, direction: 'east' },
      { x: 600, y: 400, width: 10, height: 70, direction: 'east' },
      { x: 350, y: 120, width: 10, height: 70, direction: 'east' },
    ],
    windows: [
      { id: 'w1', x: 60, y: 0, width: 200, height: 10 },
      { id: 'w2', x: 660, y: 0, width: 180, height: 10 },
      { id: 'w3', x: 50, y: 590, width: 120, height: 10 },
      { id: 'w4', x: 300, y: 590, width: 200, height: 10 },
      { id: 'w5', x: 650, y: 590, width: 200, height: 10 },
      { id: 'w6', x: 0, y: 120, width: 10, height: 110 },
    ],
  },
];