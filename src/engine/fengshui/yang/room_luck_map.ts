/**
 * 房间级吉凶映射（E2.5）
 *
 * 将玄空九宫飞星盘 + 八宅游年盘按宅心+朝向对齐到户型多边形，
 * 逐房间（含跨宫房间按面积加权）计算综合吉凶分与主导星曜。
 *
 * 对齐算法与 floorplan_models.calculateRoomDirection 完全一致
 * （Canvas y 向下 → 地理角 0=北顺时针 → 减 orientation），
 * 另增中宫判定：距宅心小于 min(宽,高)/6 的采样点归中宫。
 *
 * 输出供 2D 户型着色（FloorPlanEditor/门店面板）与
 * House3DScene 3D 地板着色共用。
 */

import type { FloorPlan, FloorPlanRoom, FloorPlanRoomType } from './floorplan_models';
import { ROOM_TYPE_LABELS } from './floorplan_models';
import { calculateBazhai } from './bazhai_residential';
import type { BazhaiResult, Direction8, StarName } from './bazhai_residential';
import type { FlyingStarChart, FlyingStarPalace } from '../types';
import { NINE_STARS } from '../constants';
import { xuankongPlugin } from './xuankong';

// ===== 类型定义 =====

/** 宫位方向（八方 + 中宫） */
export type PalaceDirection = Direction8 | '中';

/** 单宫综合吉凶（九宫飞星叠加层用） */
export interface DirectionLuck {
  direction: PalaceDirection;
  /** 综合吉凶分 0-100 */
  score: number;
  mountainStar: number;
  facingStar: number;
  periodStar: number;
  /** 八宅游年星（中宫无） */
  bazhaiStar?: StarName;
  notes: string[];
}

/** 单房间吉凶映射 */
export interface RoomLuckEntry {
  roomId: string;
  roomName: string;
  roomType: FloorPlanRoomType;
  /** 主导宫位（面积占比最大） */
  direction: PalaceDirection;
  /** 面积加权综合分 0-100 */
  score: number;
  /** 主导宫位星曜 */
  dominantStars: { mountain: number; facing: number; period: number };
  /** 主导宫位八宅星（中宫无） */
  bazhaiStar?: StarName;
  advice: string;
  /** 各宫位面积权重（跨宫房间>1项，权重和=1） */
  directionWeights: Partial<Record<PalaceDirection, number>>;
}

export interface RoomLuckOptions {
  /** 坐山（二十四山） */
  sitting: string;
  /** 朝向（二十四山） */
  facing: string;
  moveInYear?: number;
  /** 宅主出生年（八宅命卦用，缺省1990仅影响宅命相配结论，不影响游年盘） */
  birthYear?: number;
  gender?: 'male' | 'female';
  /** 已排好的飞星盘（缺省时内部按坐向+入住年排盘） */
  chart?: FlyingStarChart;
}

export interface RoomLuckMapResult {
  rooms: RoomLuckEntry[];
  /** 九宫吉凶（含中宫，供九宫飞星半透明叠加层着色） */
  directionLuck: DirectionLuck[];
  chart: FlyingStarChart;
  bazhai: BazhaiResult;
}

// ===== 内部常量 =====

/** 八方位顺序（正北起顺时针），与 EIGHT_DIRECTIONS 扇区索引对齐 */
const DIR8_ORDER: Direction8[] = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

// ===== 星曜吉凶评分 =====

function normalizeStar(n: number): number {
  return ((n - 1) % 9 + 9) % 9 + 1;
}

/**
 * 单星相对当运的吉凶增减分
 * 旺星+18 / 生气+10 / 次生+6 / 五黄-16 / 二黑-12 / 三碧七赤-8 / 其余吉星+4
 */
function starLuckDelta(star: number, period: number): number {
  if (star === period) return 18;                       // 当运旺星
  if (star === normalizeStar(period + 1)) return 10;    // 生气星
  if (star === normalizeStar(period + 2)) return 6;     // 次生气
  if (star === 5) return -16;                           // 五黄廉贞
  if (star === 2) return -12;                           // 二黑巨门
  if (star === 3 || star === 7) return -8;              // 三碧禄存/七赤破军
  if (NINE_STARS[star]?.auspicious) return 4;           // 一四六八九退而不凶
  return 0;
}

/** 单宫综合吉凶：向星（财）权重0.9 + 山星（丁）权重0.6 + 八宅分×0.5 */
function computeDirectionLuck(
  palace: FlyingStarPalace,
  bazhaiPos: { starName: StarName; score: number } | undefined,
  period: number,
): DirectionLuck {
  const facingDelta = starLuckDelta(palace.facingStar, period);
  const mountainDelta = starLuckDelta(palace.mountainStar, period);
  const bazhaiScore = bazhaiPos ? bazhaiPos.score : 0;

  const raw = 50 + facingDelta * 0.9 + mountainDelta * 0.6 + bazhaiScore * 0.5;
  const score = Math.round(Math.max(5, Math.min(95, raw)));

  const notes: string[] = [];
  const fsName = NINE_STARS[palace.facingStar]?.name || `${palace.facingStar}`;
  const msName = NINE_STARS[palace.mountainStar]?.name || `${palace.mountainStar}`;
  if (palace.facingStar === period) notes.push(`向星${fsName}当运，旺财`);
  else if (facingDelta >= 6) notes.push(`向星${fsName}为生气，财运渐旺`);
  else if (facingDelta <= -8) notes.push(`向星${fsName}为衰死凶星，不利财`);
  if (palace.mountainStar === period) notes.push(`山星${msName}当运，旺丁`);
  else if (mountainDelta <= -8) notes.push(`山星${msName}衰死，不利人丁健康`);
  if (bazhaiPos) {
    notes.push(`八宅${bazhaiPos.starName}${bazhaiPos.score > 0 ? '吉' : '凶'}星所临`);
  }

  return {
    direction: (palace.direction === '中' ? '中' : palace.direction as Direction8),
    score,
    mountainStar: palace.mountainStar,
    facingStar: palace.facingStar,
    periodStar: palace.periodStar,
    bazhaiStar: bazhaiPos?.starName,
    notes,
  };
}

// ===== 户型对齐（宅心+朝向） =====

/**
 * 采样点 → 宫位方向
 * 与 calculateRoomDirection 同算法（B504 同步：上=北全库约定，geo=angle+90），另增中宫半径判定
 */
function pointToPalaceDirection(
  x: number,
  y: number,
  plan: FloorPlan,
  centralRadius: number,
): PalaceDirection {
  const cx = plan.dimensions.width / 2;
  const cy = plan.dimensions.height / 2;
  const dx = x - cx;
  const dy = y - cy;
  if (Math.sqrt(dx * dx + dy * dy) <= centralRadius) return '中';

  // Canvas 坐标 y 向下 → 地理角度（0=北顺时针）：右(0°)→东、下(90°)→南、上(270°)→北（B504）
  let angle = Math.atan2(dy, dx) * (180 / Math.PI);
  if (angle < 0) angle += 360;
  angle = (angle + 90) % 360;
  angle = (angle - plan.orientation + 720) % 360;
  return DIR8_ORDER[Math.round(angle / 45) % 8];
}

/** 房间矩形网格采样 → 各宫位面积权重（权重和=1） */
function sampleRoomWeights(
  room: FloorPlanRoom,
  plan: FloorPlan,
  centralRadius: number,
): Partial<Record<PalaceDirection, number>> {
  // 采样步长：宅尺寸的 1/12（下限 8px），每边至少 3 个采样点
  const step = Math.max(8, Math.min(plan.dimensions.width, plan.dimensions.height) / 12);
  const nx = Math.max(3, Math.ceil(room.width / step));
  const ny = Math.max(3, Math.ceil(room.height / step));

  const counts = new Map<PalaceDirection, number>();
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const px = room.x + (i + 0.5) * (room.width / nx);
      const py = room.y + (j + 0.5) * (room.height / ny);
      const dir = pointToPalaceDirection(px, py, plan, centralRadius);
      counts.set(dir, (counts.get(dir) || 0) + 1);
    }
  }

  const total = nx * ny;
  const weights: Partial<Record<PalaceDirection, number>> = {};
  for (const [dir, n] of counts) weights[dir] = n / total;
  return weights;
}

// ===== 房间建议 =====

function buildAdvice(
  room: FloorPlanRoom,
  luck: DirectionLuck,
  period: number,
): string {
  const label = ROOM_TYPE_LABELS[room.type] || room.name;
  const fs = luck.facingStar;
  const ms = luck.mountainStar;
  const hasShaStar = fs === 5 || fs === 2 || ms === 5 || ms === 2;
  const bazhaiXiong = luck.bazhaiStar
    && ['绝命', '五鬼', '六煞', '祸害'].includes(luck.bazhaiStar);

  switch (room.type) {
    case 'bedroom':
    case 'rest':
      if (hasShaStar) return `${label}临二黑/五黄凶星，宜挂金属铜器泄土煞，床头避开凶方`;
      if (bazhaiXiong) return `${label}落八宅${luck.bazhaiStar}凶位，宜移床至吉方或以静制凶`;
      if (ms === period) return `${label}得当运山星，旺人丁健康，宜安床静养`;
      return luck.score >= 60 ? `${label}吉星到位，宜静宜卧` : `${label}气场平平，保持整洁通风即可`;
    case 'kitchen':
      // 灶宜压凶方（火燃凶星）
      if (bazhaiXiong) return `灶压八宅${luck.bazhaiStar}凶方，火燃凶星，格局得宜`;
      if (luck.bazhaiStar) return `灶落八宅${luck.bazhaiStar}吉方，恐火烧吉星，宜调整灶位压凶方`;
      return `${label}位于中宫，火燥居中不宜，建议灶位外移`;
    case 'bathroom':
      if (bazhaiXiong) return `卫浴压八宅${luck.bazhaiStar}凶方，污秽镇凶，格局得宜`;
      if (fs === period) return `卫浴落当运旺星方，污秽损旺气，宜保持干燥洁净并常闭门`;
      return `${label}宜保持通风干燥，${luck.score < 45 ? '并以绿植化解衰气' : '格局尚可'}`;
    case 'study':
      if (fs === 1 || fs === 4 || ms === 1 || ms === 4) return `${label}得一白/四绿文昌星，利学业文书，宜设书桌`;
      return luck.score >= 60 ? `${label}气场良好，宜专注治学` : `${label}文昌星未到，可于书桌摆文昌塔补益`;
    case 'living':
    case 'hall':
    case 'dining':
      if (fs === period) return `${label}得当运向星，旺气聚财，宜开阔明亮多走动`;
      if (hasShaStar) return `${label}有二黑/五黄飞临，宜金属饰品化解，避免久坐凶方`;
      return luck.score >= 60 ? `${label}气场平顺，宜作日常活动区` : `${label}气弱，宜增强照明提升阳气`;
    case 'cashier':
      if (fs === period) return `收银区得当运向星，财气汇聚，格局大吉`;
      return `收银区未得旺星，宜移向${period}到之宫或以貔貅聚财`;
    default:
      if (hasShaStar) return `${label}有凶星飞临，宜化解后使用`;
      return luck.score >= 60 ? `${label}方位吉利，可正常使用` : `${label}方位平平，注意采光通风`;
  }
}

// ===== 主函数 =====

/**
 * 房间级吉凶映射
 *
 * @param plan 户型（FloorPlanEditor 数据结构）
 * @param options 坐向/入住年/宅主生年
 */
export function computeRoomLuckMap(plan: FloorPlan, options: RoomLuckOptions): RoomLuckMapResult {
  const { sitting, facing, moveInYear = 2024, birthYear = 1990, gender = 'male' } = options;

  // 1. 飞星盘（外部传入优先，否则按坐向+入住年排盘）
  // S5：校验外部 chart 结构（运星 1-9 且九宫齐全），无效时回退内部排盘，避免静默产出空结果
  let chart = options.chart;
  if (chart && !(chart.period >= 1 && chart.period <= 9 && Array.isArray(chart.palaces) && chart.palaces.length === 9)) {
    chart = undefined;
  }
  if (!chart) {
    const res = xuankongPlugin.analyze({ sitting, facing, moveInYear });
    chart = (res.details as { chart: FlyingStarChart }).chart;
  }
  const period = chart.period;

  // 2. 八宅游年盘（positions 仅取决于坐山）
  const bazhai = calculateBazhai(sitting, birthYear, gender);
  const bazhaiByDir = new Map<Direction8, { starName: StarName; score: number }>();
  for (const p of bazhai.positions) bazhaiByDir.set(p.direction, { starName: p.starName, score: p.score });

  // 3. 九宫综合吉凶
  const luckByDir = new Map<PalaceDirection, DirectionLuck>();
  for (const palace of chart.palaces || []) {
    const dir: PalaceDirection = palace.direction === '中' ? '中' : palace.direction as Direction8;
    const bz = dir === '中' ? undefined : bazhaiByDir.get(dir);
    luckByDir.set(dir, computeDirectionLuck(palace, bz, period));
  }
  const directionLuck = Array.from(luckByDir.values());

  // 4. 逐房间面积加权
  const centralRadius = Math.min(plan.dimensions.width, plan.dimensions.height) / 6;
  const rooms: RoomLuckEntry[] = [];

  for (const room of plan.rooms || []) {
    if (room.width <= 0 || room.height <= 0) continue;
    const weights = sampleRoomWeights(room, plan, centralRadius);

    // 加权综合分 + 主导宫位
    let score = 0;
    let dominantDir: PalaceDirection = '中';
    let maxW = -1;
    for (const [dir, w] of Object.entries(weights) as [PalaceDirection, number][]) {
      const luck = luckByDir.get(dir);
      score += (luck ? luck.score : 50) * w;
      if (w > maxW) { maxW = w; dominantDir = dir; }
    }
    const dominantLuck = luckByDir.get(dominantDir);
    if (!dominantLuck) continue;

    rooms.push({
      roomId: room.id,
      roomName: room.name,
      roomType: room.type,
      direction: dominantDir,
      score: Math.round(score),
      dominantStars: {
        mountain: dominantLuck.mountainStar,
        facing: dominantLuck.facingStar,
        period: dominantLuck.periodStar,
      },
      bazhaiStar: dominantLuck.bazhaiStar,
      advice: buildAdvice(room, dominantLuck, period),
      directionWeights: weights,
    });
  }

  return { rooms, directionLuck, chart, bazhai };
}
