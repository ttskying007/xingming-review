/**
 * 阳宅六事三要标注器（E2.3）
 *
 * 输入户型（FloorPlan 数据结构）中门/灶/主卧/厕/井（水景）等元素位置，
 * 结合八宅游年星盘（bazhai_residential.ts）逐项产出吉凶评价：
 * - 三要（门/主/灶）：卦位相配（东四西四同组）+ 五行生克 + 灶压凶方
 * - 六事（门/路/灶/井/坑厕/床）：各自落宫的游年星吉凶
 *
 * 输出 MapAnnotation[]（户型局部坐标系：LatLng 元组复用为 [y像素, x像素]，
 * 与 FloorPlan.dimensions 同坐标系，由户型 2D 叠加层直接消费）+ 文字结论。
 */

import type { FloorPlan, FloorPlanRoom } from './floorplan_models';
import { calculateBazhai } from './bazhai_residential';
import type { BazhaiResult, Direction8, StarName } from './bazhai_residential';
import type { MapAnnotation } from '../annotation_schema';

// ===== 内部常量 =====

/** 八方位（正北起顺时针）→ 八宅 Direction8 */
const DIR8_ORDER: Direction8[] = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

/** 八方位 → 八卦 */
const DIR_TO_GUA: Record<Direction8, string> = {
  '北': '坎', '东北': '艮', '东': '震', '东南': '巽',
  '南': '离', '西南': '坤', '西': '兑', '西北': '乾',
};

/** 八卦五行 */
const GUA_WUXING: Record<string, string> = {
  '乾': '金', '兑': '金', '离': '火', '震': '木',
  '巽': '木', '坎': '水', '艮': '土', '坤': '土',
};

/** 东四卦 */
const EAST4 = ['坎', '离', '震', '巽'];

const WUXING_SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const WUXING_KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

/** 四吉星 */
const AUSPICIOUS_STARS: StarName[] = ['生气', '天医', '延年', '伏位'];

// ===== 类型定义 =====

/** 六事条目类别 */
export type LiushiKey = 'door' | 'road' | 'stove' | 'well' | 'toilet' | 'bed';

/** 六事条目中文名 */
export const LIUSHI_LABELS: Record<LiushiKey, string> = {
  door: '门', road: '路', stove: '灶', well: '井', toilet: '厕', bed: '床（主卧）',
};

/** 六事单项评价 */
export interface LiushiItem {
  key: LiushiKey;
  label: string;
  /** 户型局部像素坐标（元素中心） */
  position: { x: number; y: number };
  /** 所在八方位 */
  direction: Direction8;
  /** 落宫游年星 */
  star: StarName;
  starScore: number;
  /** 该六事在此宫位是否得宜 */
  auspicious: boolean;
  verdict: string;
}

/** 三要（门主灶）配合评价 */
export interface SanyaoEvaluation {
  doorGua: string;
  masterGua: string;
  stoveGua: string;
  /** 门主是否同组（东四/西四） */
  doorMasterSameGroup: boolean;
  /** 灶是否压凶方 */
  stoveOnBadStar: boolean;
  score: number;
  notes: string[];
}

/** 六事三要标注结果 */
export interface LiushiAnnotationResult {
  items: LiushiItem[];
  sanyao: SanyaoEvaluation | null;
  bazhai: BazhaiResult;
  /** 户型局部坐标系标注（position 元组为 [y px, x px]） */
  annotations: MapAnnotation[];
  conclusions: string[];
}

/** 分析选项 */
export interface LiushiOptions {
  /** 坐山（二十四山），决定宅卦与游年盘 */
  sitting: string;
  /** 命主出生年（可选，影响宅命相配判断） */
  birthYear?: number;
  gender?: 'male' | 'female';
}

// ===== 辅助函数 =====

/** 任意点（户型局部像素坐标）→ 八方位（考虑户型朝向偏移） */
function pointToDirection(x: number, y: number, plan: FloorPlan): Direction8 {
  const cx = plan.dimensions.width / 2;
  const cy = plan.dimensions.height / 2;
  // Canvas 坐标 y 向下 → 地理角度（0=北，顺时针）
  let angle = Math.atan2(y - cy, x - cx) * (180 / Math.PI);
  angle = (90 - angle + 360) % 360;
  angle = (angle - plan.orientation + 360) % 360;
  return DIR8_ORDER[Math.round(angle / 45) % 8];
}

/** 房间中心点 */
function roomCenter(room: FloorPlanRoom): { x: number; y: number } {
  return { x: room.x + room.width / 2, y: room.y + room.height / 2 };
}

/** 查游年星 */
function starAt(bazhai: BazhaiResult, dir: Direction8): { star: StarName; score: number } {
  const pos = bazhai.positions.find(p => p.direction === dir);
  return pos ? { star: pos.starName, score: pos.score } : { star: '伏位', score: 15 };
}

/** 构造六事点标注 */
function makeAnnotation(item: LiushiItem, termId: string): MapAnnotation {
  return {
    id: `liushi-${item.key}`,
    category: 'liushi',
    tone: item.auspicious ? 'auspicious' : 'inauspicious',
    geometry: { kind: 'point', position: [item.position.y, item.position.x] },
    label: `${item.label}·${item.star}`,
    detail: item.verdict,
    priority: item.key === 'door' ? 9 : 7,
    termId,
    value: item.starScore,
    linkId: `liushi-${item.key}`,
  };
}

// ===== 元素提取 =====

interface ExtractedElements {
  door?: { x: number; y: number };
  roads: { x: number; y: number }[];
  stove?: { x: number; y: number };
  master?: { x: number; y: number };
  toilets: { x: number; y: number }[];
  well?: { x: number; y: number };
}

/** 从户型中提取六事元素位置 */
function extractElements(plan: FloorPlan): ExtractedElements {
  const out: ExtractedElements = { roads: [], toilets: [] };

  // 门：主门优先，其余门视为"路"（通路口）
  const doors = plan.doors || [];
  const main = doors.find(d => d.isMain) || doors[0];
  if (main) out.door = { x: main.x + main.width / 2, y: main.y + main.height / 2 };
  for (const d of doors) {
    if (d !== main) out.roads.push({ x: d.x + d.width / 2, y: d.y + d.height / 2 });
  }

  // 灶：家具灶台优先，其次厨房中心
  const stoveFurn = plan.furniture?.find(f => f.kind === 'stove');
  if (stoveFurn) {
    out.stove = { x: stoveFurn.x + stoveFurn.width / 2, y: stoveFurn.y + stoveFurn.height / 2 };
  } else {
    const kitchen = plan.rooms.find(r => r.type === 'kitchen');
    if (kitchen) out.stove = roomCenter(kitchen);
  }

  // 主（床）：床家具优先，其次面积最大的卧室
  const bed = plan.furniture?.find(f => f.kind === 'bed');
  if (bed) {
    out.master = { x: bed.x + bed.width / 2, y: bed.y + bed.height / 2 };
  } else {
    const bedrooms = plan.rooms.filter(r => r.type === 'bedroom')
      .sort((a, b) => b.width * b.height - a.width * a.height);
    if (bedrooms[0]) out.master = roomCenter(bedrooms[0]);
  }

  // 厕（坑）：全部卫生间
  for (const r of plan.rooms.filter(r => r.type === 'bathroom')) {
    out.toilets.push(roomCenter(r));
  }

  // 井：水景/鱼缸
  const aqua = plan.furniture?.find(f => f.kind === 'aquarium');
  if (aqua) out.well = { x: aqua.x + aqua.width / 2, y: aqua.y + aqua.height / 2 };

  return out;
}

// ===== 六事逐项吉凶 =====

/**
 * 六事各落宫吉凶规则（阳宅三要/八宅通行断法）：
 * - 门/床/路：宜落四吉星宫，忌四凶星宫
 * - 灶/厕：宜压凶方（座凶），落吉星宫反为压吉（凶）
 * - 井（水景）：宜吉星宫催财，落五鬼宫大忌（五鬼临水是非灾）
 */
function judgeItem(key: LiushiKey, star: StarName): { auspicious: boolean; verdict: string } {
  const isGoodStar = AUSPICIOUS_STARS.includes(star);
  switch (key) {
    case 'stove':
      return isGoodStar
        ? { auspicious: false, verdict: `灶压${star}吉方，火烧吉星，宜移灶于凶方` }
        : { auspicious: true, verdict: `灶压${star}凶方，火烧凶星化煞，得宜` };
    case 'toilet':
      return isGoodStar
        ? { auspicious: false, verdict: `厕占${star}吉方，污秽吉星，主吉气受损` }
        : { auspicious: true, verdict: `厕压${star}凶方，污秽镇凶，得宜` };
    case 'well':
      if (star === '五鬼') return { auspicious: false, verdict: '水井（水景）临五鬼宫，五鬼临水主是非灾祸' };
      return isGoodStar
        ? { auspicious: true, verdict: `水井（水景）在${star}吉方，活水催财` }
        : { auspicious: false, verdict: `水井（水景）在${star}凶方，凶水动而不吉` };
    default:
      // door / bed / road
      return isGoodStar
        ? { auspicious: true, verdict: `${LIUSHI_LABELS[key]}在${star}吉方，纳吉气` }
        : { auspicious: false, verdict: `${LIUSHI_LABELS[key]}在${star}凶方，宜化解或调整` };
  }
}

// ===== 三要配合 =====

function evaluateSanyao(
  doorDir: Direction8, masterDir: Direction8, stoveDir: Direction8,
  bazhai: BazhaiResult,
): SanyaoEvaluation {
  const doorGua = DIR_TO_GUA[doorDir];
  const masterGua = DIR_TO_GUA[masterDir];
  const stoveGua = DIR_TO_GUA[stoveDir];
  const notes: string[] = [];
  let score = 50;

  notes.push(`门在${doorDir}（${doorGua}卦）、主在${masterDir}（${masterGua}卦）、灶在${stoveDir}（${stoveGua}卦）`);

  // 门主同组（东四/西四）
  const doorEast = EAST4.includes(doorGua);
  const masterEast = EAST4.includes(masterGua);
  const doorMasterSameGroup = doorEast === masterEast;
  if (doorMasterSameGroup) {
    score += 12;
    notes.push('门主同组（东四/西四相配），《阳宅三要》以此为吉宅之基');
  } else {
    score -= 12;
    notes.push('门主东西混杂，三要不相配，主家宅不宁');
  }

  // 门主五行生克
  const doorWx = GUA_WUXING[doorGua];
  const masterWx = GUA_WUXING[masterGua];
  if (doorWx === masterWx) { score += 6; notes.push(`门主五行比和（${doorWx}），平稳`); }
  else if (WUXING_SHENG[doorWx] === masterWx) { score += 10; notes.push(`门生主（${doorWx}生${masterWx}），气入养主，吉`); }
  else if (WUXING_SHENG[masterWx] === doorWx) { score += 3; notes.push(`主生门（${masterWx}生${doorWx}），泄主之气，小耗`); }
  else if (WUXING_KE[doorWx] === masterWx) { score -= 10; notes.push(`门克主（${doorWx}克${masterWx}），气冲主位，凶`); }
  else { score -= 5; notes.push(`主克门（${masterWx}克${doorWx}），闭门不纳，不吉`); }

  // 灶压凶方
  const stoveStar = starAt(bazhai, stoveDir);
  const stoveOnBadStar = stoveStar.score < 0;
  if (stoveOnBadStar) {
    score += 8;
    notes.push(`灶压${stoveStar.star}凶方，火烧凶星，得三要之法`);
  } else {
    score -= 6;
    notes.push(`灶占${stoveStar.star}吉方，压吉不宜，建议移灶`);
  }

  return {
    doorGua, masterGua, stoveGua, doorMasterSameGroup, stoveOnBadStar,
    score: Math.max(0, Math.min(100, score)),
    notes,
  };
}

// ===== 主函数 =====

/**
 * 六事三要标注分析
 *
 * @param plan 户型数据（FloorPlanEditor 结构）
 * @param options 坐山 + 可选命主信息
 */
export function annotateLiushi(plan: FloorPlan, options: LiushiOptions): LiushiAnnotationResult {
  // 游年星盘（positions 仅取决于宅卦/坐山；命主信息影响宅命相配结论）
  const bazhai = calculateBazhai(options.sitting, options.birthYear ?? 1990, options.gender ?? 'male');

  const elements = extractElements(plan);
  const items: LiushiItem[] = [];

  const pushItem = (key: LiushiKey, pos: { x: number; y: number }, suffix = '') => {
    const dir = pointToDirection(pos.x, pos.y, plan);
    const { star, score } = starAt(bazhai, dir);
    const { auspicious, verdict } = judgeItem(key, star);
    items.push({
      key,
      label: LIUSHI_LABELS[key] + suffix,
      position: pos,
      direction: dir,
      star,
      starScore: score,
      auspicious,
      verdict: `${verdict}（${dir}方·${star}）`,
    });
  };

  if (elements.door) pushItem('door', elements.door);
  elements.roads.forEach((p, i) => pushItem('road', p, elements.roads.length > 1 ? String(i + 1) : ''));
  if (elements.stove) pushItem('stove', elements.stove);
  if (elements.master) pushItem('bed', elements.master);
  elements.toilets.forEach((p, i) => pushItem('toilet', p, elements.toilets.length > 1 ? String(i + 1) : ''));
  if (elements.well) pushItem('well', elements.well);

  // 三要评价（门/主/灶齐备时）
  let sanyao: SanyaoEvaluation | null = null;
  const doorItem = items.find(i => i.key === 'door');
  const bedItem = items.find(i => i.key === 'bed');
  const stoveItem = items.find(i => i.key === 'stove');
  if (doorItem && bedItem && stoveItem) {
    sanyao = evaluateSanyao(doorItem.direction, bedItem.direction, stoveItem.direction, bazhai);
  }

  // 标注（户型局部坐标系）
  const TERM_IDS: Record<LiushiKey, string> = {
    door: 'liushi_door', road: 'liushi_road', stove: 'liushi_stove',
    well: 'liushi_well', toilet: 'liushi_toilet', bed: 'liushi_bed',
  };
  const annotations: MapAnnotation[] = items.map((item, idx) => {
    const ann = makeAnnotation(item, TERM_IDS[item.key]);
    // 同类多项时保证 id 唯一
    ann.id = `liushi-${item.key}-${idx}`;
    return ann;
  });

  // 文字结论
  const conclusions: string[] = [];
  conclusions.push(
    `${bazhai.houseType}（宅卦${bazhai.houseGua}）` +
    (options.birthYear ? `，命卦${bazhai.personalGua}（${bazhai.personalType}），宅命${bazhai.isMatched ? '相配' : '不配'}` : ''),
  );
  if (sanyao) {
    conclusions.push(`三要（门主灶）配合评分 ${sanyao.score}/100`);
    conclusions.push(...sanyao.notes);
  } else {
    conclusions.push('户型中门/主卧/灶未齐备，三要配合未评（请在户型编辑器中补充）');
  }
  for (const item of items) conclusions.push(item.verdict);

  return { items, sanyao, bazhai, annotations, conclusions };
}
