/**
 * 家庭布局设计引擎 v1.0
 *
 * 核心功能：
 * 1. 逐空间设计：主卧、次卧、厨房、客厅、卫生间、书房、阳台
 * 2. 物品详单：茶几/电视/餐桌/衣柜/空调/置物架/绿植 → 方位/朝向/尺寸/风水依据
 * 3. 拖拽后自动重算：recalculateAfterMove(furniture, newPosition)
 * 4. 能量分布输出：风/光/气三场叠加
 *
 * 架构位置：src/engine/fengshui/yang/residential_layout_engine.ts
 */

import { type FloorPlan, type FloorPlanRoom, type ExternalFeature, calculateRoomDirection } from './floorplan_models';
import type { FengshuiReport } from '../types';
import { executePassageRules, calculateYangAdjustment, type PassageEvidence } from '../passage_rule_engine';
// B505：八宅真表兑底（与门店财位同源）
import { calculateBazhai, normalizeSittingToMountain } from './bazhai_residential';
import { calculateMingGua, MOUNTAIN_TO_GUA } from './bazhai';
import { extractPalaceStarsDetailed, DIR_TO_PALACE_ID, getXuankongPalaces, getBazhaiChartStars } from './palace_stars';   // B4862：九宫星/八宅星单一真源

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export type RoomType = 'master_bedroom' | 'secondary_bedroom' | 'kitchen' | 'living' | 'bathroom' | 'study' | 'balcony' | 'dining';

export interface Vec3 { x: number; y: number; z: number }

export interface ResidentialLayoutInput {
  floorPlan: FloorPlan;
  sitting: string;
  facing: string;
  moveInYear: number;
  /** 命主出生年 */
  ownerBirthYear: number;
  ownerGender: 'male' | 'female';
  /** 家庭成员 */
  familyMembers?: FamilyMember[];
  /** 命主喜用五行 */
  favorableElements?: string[];
  /** 楼层 */
  floor?: number;
}

export interface FamilyMember {
  role: string;       // 如"户主"、"配偶"、"长子"
  birthYear: number;
  gender: 'male' | 'female';
  /** 出生月（1-12，可选，精确八字用） */
  birthMonth?: number;
  /** 出生日（1-31，可选） */
  birthDay?: number;
  /** 出生时辰（0-23 小时，可选） */
  birthHour?: number;
  /** 属相（缺省由 birthYear 推导） */
  zodiac?: string;
}

export interface ResidentialLayoutDesign {
  rooms: Record<string, RoomDesign>;
  furnitureList: FurnitureItem[];
  energyDistribution: {
    wind: EnergyMap;
    light: EnergyMap;
    qi: EnergyMap;
  };
  overallScore: number;
  recommendations: string[];
  /** 古籍条文规则触发证据（供面板展示引文） */
  passageEvidence?: PassageEvidence[];
  /** 条文规则对总分的净调整（引擎限幅 ±20，单条 ±10） */
  passageScoreAdjustment?: number;
}

export interface RoomDesign {
  roomId: string;
  roomType: RoomType;
  direction: string;
  furnitureIds: string[];
  /** B3905：未登记房型时为 `null`（旧版会按客厅给出一套配色，读起来像"这就是客厅方案"） */
  colorScheme: { wall: string; floor: string; accent: string; hexValues: string[] } | null;
  score: number;
  analysis: string;
}

export interface FurnitureItem {
  id: string;
  name: string;
  type: string;
  position: Vec3;
  size: { length: number; width: number; height: number };
  direction: number;   // 朝向角度 0=北
  room: string;        // 所属房间ID
  reason: string;
  constraints: string[];
  priority: 'required' | 'recommended' | 'optional';
}

export interface EnergyMap {
  /** 3x3九宫格能量值 */
  grid: number[][];
  /** 最强位 */
  peakPosition: { x: number; y: number };
  /** 最弱位 */
  weakPosition: { x: number; y: number };
  /** 总评 0-100 */
  overallScore: number;
}

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

/** 八宅游年星吉凶权重 */
const BAZHAI_STAR_WEIGHT: Record<string, number> = {
  '生气': 100, '天医': 90, '延年': 80, '伏位': 60,
  '绝命': 10, '五鬼': 15, '六煞': 20, '祸害': 30,
};

/** 五行生克 */
const WUXING_SHENG: Record<string, string> = { '金': '水', '水': '木', '木': '火', '火': '土', '土': '金' };
const WUXING_KE: Record<string, string> = { '金': '木', '木': '土', '土': '水', '水': '火', '火': '金' };

/** 九星五行 */
const STAR_ELEMENT: Record<number, string> = {
  1: '水', 2: '土', 3: '木', 4: '木', 5: '土', 6: '金', 7: '金', 8: '土', 9: '火',
};

/** 五行颜色映射 */
const WUXING_COLORS: Record<string, { wall: string; floor: string; accent: string; hex: string[] }> = {
  '金': { wall: '#F5F5F5', floor: '#E8E8E8', accent: '#FFD700', hex: ['#F5F5F5', '#C0C0C0', '#FFD700'] },
  '木': { wall: '#F0FFF0', floor: '#DEB887', accent: '#228B22', hex: ['#F0FFF0', '#90EE90', '#228B22'] },
  '水': { wall: '#F0F8FF', floor: '#708090', accent: '#000080', hex: ['#F0F8FF', '#4682B4', '#000080'] },
  '火': { wall: '#FFF0F5', floor: '#D2691E', accent: '#DC143C', hex: ['#FFF0F5', '#FF6347', '#DC143C'] },
  '土': { wall: '#FFFFF0', floor: '#D2B48C', accent: '#DAA520', hex: ['#FFFFF0', '#F5DEB3', '#DAA520'] },
};

/** 标准家具尺寸库 (米) */
const FURNITURE_SPECS: Record<string, { length: number; width: number; height: number }> = {
  '双人床': { length: 2.0, width: 1.8, height: 0.45 },
  '单人床': { length: 2.0, width: 1.2, height: 0.45 },
  '床头柜': { length: 0.5, width: 0.4, height: 0.55 },
  '大衣柜': { length: 2.0, width: 0.6, height: 2.2 },
  '小衣柜': { length: 1.2, width: 0.6, height: 2.0 },
  '梳妆台': { length: 1.0, width: 0.45, height: 0.75 },
  '沙发(三人)': { length: 2.4, width: 0.9, height: 0.85 },
  '沙发(双人)': { length: 1.6, width: 0.9, height: 0.85 },
  '茶几': { length: 1.2, width: 0.6, height: 0.45 },
  '电视柜': { length: 1.8, width: 0.4, height: 0.5 },
  '餐桌(四人)': { length: 1.3, width: 0.8, height: 0.75 },
  '餐桌(六人)': { length: 1.6, width: 0.9, height: 0.75 },
  '餐椅': { length: 0.45, width: 0.45, height: 0.9 },
  '书桌': { length: 1.4, width: 0.7, height: 0.75 },
  '书柜': { length: 1.2, width: 0.35, height: 2.0 },
  '书椅': { length: 0.5, width: 0.5, height: 1.1 },
  '橱柜': { length: 2.4, width: 0.6, height: 0.85 },
  '冰箱': { length: 0.7, width: 0.7, height: 1.8 },
  '洗衣机': { length: 0.6, width: 0.6, height: 0.9 },
  '马桶': { length: 0.7, width: 0.4, height: 0.4 },
  '洗手台': { length: 0.8, width: 0.5, height: 0.85 },
  '浴缸': { length: 1.7, width: 0.8, height: 0.6 },
  '空调(挂机)': { length: 0.8, width: 0.2, height: 0.3 },
  '空调(柜机)': { length: 0.5, width: 0.35, height: 1.8 },
  '绿植(大)': { length: 0.5, width: 0.5, height: 1.5 },
  '绿植(小)': { length: 0.3, width: 0.3, height: 0.6 },
  '置物架': { length: 0.8, width: 0.35, height: 1.6 },
  '鞋柜': { length: 1.2, width: 0.35, height: 1.0 },
};

// ═══════════════════════════════════════
// 主函数
// ═══════════════════════════════════════

/**
 * 家庭布局设计主入口
 */
export function designResidentialLayout(
  input: ResidentialLayoutInput,
  report: FengshuiReport,
): ResidentialLayoutDesign {
  const palaceStars = extractPalaceStars(report);
  // B505：接入真八宅契约（report.chart.stars → calculateBazhai 兑底），替换伪默认表
  const bazhaiMap = extractBazhaiStars(report, input.sitting, input.ownerBirthYear, input.ownerGender);
  const favorableElement = input.favorableElements?.[0] || '木';

  const rooms: Record<string, RoomDesign> = {};
  const allFurniture: FurnitureItem[] = [];
  let furnitureIdCounter = 0;
  const nextId = () => `furniture_${++furnitureIdCounter}`;

  // 逐房间设计
  for (const room of input.floorPlan.rooms) {
    const roomType = mapRoomType(room.type);
    // 房间已录入方向则直接使用；否则按房间中心相对户型中心 + 整体朝向回退计算（EIGHT_DIRECTIONS）
    // 用 || 而非 ??：既有语义下空串也视为未录入（calculateRoomDirection 保证返回非空八方位）
    const direction = room.direction || calculateRoomDirection(room, input.floorPlan);
    const bazhaiStar = bazhaiMap[direction] || '未知'; // B505：数据缺失诚实标注（评分落 50 平）
    const auspScore = BAZHAI_STAR_WEIGHT[bazhaiStar] || 50;

    let furnitureItems: FurnitureItem[] = [];

    switch (roomType) {
      case 'master_bedroom':
        furnitureItems = designMasterBedroom(room, input, direction, bazhaiStar, nextId);
        break;
      case 'secondary_bedroom':
        furnitureItems = designSecondaryBedroom(room, input, direction, bazhaiStar, nextId);
        break;
      case 'kitchen':
        furnitureItems = designKitchen(room, input, direction, bazhaiStar, nextId);
        break;
      case 'living':
        furnitureItems = designLivingRoom(room, input, direction, bazhaiStar, nextId);
        break;
      case 'bathroom':
        furnitureItems = designBathroom(room, input, direction, nextId);
        break;
      case 'study':
        furnitureItems = designStudy(room, input, direction, bazhaiStar, nextId);
        break;
      case 'balcony':
        furnitureItems = designBalcony(room, input, direction, nextId);
        break;
      case 'dining':
        furnitureItems = designDining(room, input, direction, bazhaiStar, nextId);
        break;
    }

    allFurniture.push(...furnitureItems);

    // B3905：未登记房型 ⇒ 不做"按房型"的配色与建议（旧版会把儿童房按客厅处理）
    if (roomType === null) {
      rooms[room.id] = {
        roomId: room.id,
        roomType: 'living', // 兼容既有下游类型；**不用于**配色/建议（下面字段为空/未知）
        direction,
        furnitureIds: furnitureItems.map(f => f.id),
        colorScheme: null,
        score: auspScore,
        analysis: `${room.name}位于${direction}方，游年星"${bazhaiStar}"，${auspScore >= 60 ? '吉位' : '凶位'}。房型「${room.type}」未登记，本条不做房型专项建议（不代表客厅）。`,
      };
      continue;
    }

    const colorScheme = getColorSchemeForRoom(roomType, favorableElement, direction);

    rooms[room.id] = {
      roomId: room.id,
      roomType,
      direction,
      furnitureIds: furnitureItems.map(f => f.id),
      colorScheme,
      score: auspScore,
      analysis: `${room.name}位于${direction}方，游年星"${bazhaiStar}"，${auspScore >= 60 ? '吉位' : '凶位'}。${getDirectionAdvice(roomType, bazhaiStar)}`,
    };
  }

  // 计算能量分布
  const energyDistribution = computeEnergyDistribution(input.floorPlan, palaceStars);

  // 综合建议
  const recommendations = generateRecommendations(input, rooms, allFurniture, palaceStars);

  const overallScore = Math.round(
    Object.values(rooms).reduce((sum, r) => sum + r.score, 0) / Math.max(Object.keys(rooms).length, 1)
  );

  // B1389：家具布置 token 接通——genYzFull {kt|ws|cf}_{item}_{方位}（GEN_YZFULL_001-144 144 条，
  // 客厅家具 kt 0沙发/1电视/2茶几/4书架/5绿植、卧室 ws 0床头/1梳妆台/2衣柜/5空调、厨房 cf 0灶台/1冰箱/2水槽）
  // 此前幽灵死规则零产出。接通：遍历 furnitureItems，按家具相对所属房间中心的八方位产 token。
  // 诚实缺省：①多义 type 需结合 roomType 消歧（cabinet：客厅=电视柜/厨房=灶台），语义不明（餐桌/书柜/
  // 床头柜等条文未收录对应物）不产；②电视/鱼缸/挂画/时钟/窗户/镜子/冰箱/排烟口等无对应 type 不产。
  const furnTokens: string[] = [];
  {
    const FURN_MAP: Record<string, Record<string, [string, number]>> = {
      living: { sofa: ['kt', 0], cabinet: ['kt', 1], table: ['kt', 2], plant: ['kt', 5] },
      master_bedroom: { bed: ['ws', 0], dresser: ['ws', 1], wardrobe: ['ws', 2], air_conditioner: ['ws', 5] },
      secondary_bedroom: { bed: ['ws', 0], wardrobe: ['ws', 2] },
      kitchen: { cabinet: ['cf', 0], appliance: ['cf', 1], sink: ['cf', 2] },
    };
    const roomCenter = new Map<string, { x: number; y: number }>();
    for (const r of input.floorPlan.rooms) {
      roomCenter.set(r.id, { x: r.x + r.width / 2, y: r.y + r.height / 2 });
    }
    const roomTypeById = new Map<string, string>(Object.entries(rooms).map(([id, r]) => [id, r.roomType]));
    for (const f of allFurniture) {
      const rt = roomTypeById.get(f.room);
      const c = roomCenter.get(f.room);
      if (!rt || !c) continue;
      const mapping = FURN_MAP[rt]?.[f.type];
      if (!mapping) continue;
      const dx = (f.position.x) - c.x;
      const dy = (f.position.y) - c.y;
      const angle = Math.atan2(dx, -dy); // 0=北，顺时针，东=π/2（屏幕上方=北约定）
      const dirIdx = ((Math.round((angle / Math.PI) * 4) % 8) + 8) % 8;
      furnTokens.push(`${mapping[0]}_${mapping[1]}_${dirIdx}`);
    }
  }
  // B1388：紫白九星飞宫 token 接通——genFlying81 star{星}_palace{宫}（GEN_FLYING81_001-081 81 条，
  // 静态星性论：1白/4绿/6白/9紫+6、8白+8、2黑-6、3碧/7赤-5、5黄-9）此前幽灵死规则零产出。
  // 接通：玄空飞星盘 palaceStars（山星/向星×九宫）→ 每宫两 token；诚实缺省：仅当 report 含真实
  // xuankong flyingStars 时产（extractPalaceStars 的公式 fallback 为伪盘，不产防伪证据）。
  const flyingTokens: string[] = [];
  {
    const hasRealFlyingStars = hasRealFlyingStarsReport(report);   // B4862：原读 schoolResults ⇒ 恒 false
    if (hasRealFlyingStars) {
      for (const [palace, ps] of Object.entries(palaceStars)) {
        flyingTokens.push(`star${ps.mountain}_palace${palace}`);
        flyingTokens.push(`star${ps.facing}_palace${palace}`);
      }
    }
  }
  // 古籍条文规则管道（与 yang/scoring.ts 同构）：住宅语境触发条文，净调整并入总分（引擎限幅 ±20）
  // B1376：天井方位 token 接通——genYzGeju court_0..7（GEN_YZGEJU_089-096 天井八宫，delta4/conf0.8）
  // 此前为幽灵死规则；户型中 type='courtyard_space'（或 courtyard===true）的房间按其八方位 push court_N
  // 映射：0正北/1东北/2正东/3东南/4正南/5西南/6正西/7西北（EIGHT_DIRECTIONS 顺序同构）
  const COURT_IDX: Record<string, number> = {
    正北: 0, 东北: 1, 正东: 2, 东南: 3, 正南: 4, 西南: 5, 正西: 6, 西北: 7,
  };
  const courtTokens = input.floorPlan.rooms
    .filter(r => r.type === 'courtyard_space' || (r as { courtyard?: boolean }).courtyard === true)
    .map(r => {
      const dir = r.direction || calculateRoomDirection(r, input.floorPlan);
      const idx = COURT_IDX[dir];
      return idx !== undefined ? `court_${idx}` : undefined;
    })
    .filter((t): t is string => t !== undefined);
  // B1381：床位配命 token 接通——genBed bed_{命卦索引}_{方位索引}（GEN_BED_001-064 64 条）此前为幽灵死规则零产出。
  // 命卦：宅主出生年+性别经 calculateMingGua（洛书数 1-9 无 5）→ GEN_BED 序 [坎坤震巽乾兑艮离] 索引 0-7；
  // 方位：主卧（宅主床）房间八方位（同 COURT_IDX 序）；非主卧不产（每宅一命主一主床，防多 token 混扣）；
  // 方位未定（idx undefined）不产，诚实缺省。几何简化：以主卧房间方位代床头朝向（reason 同口径「床头朝X向」）。
  const MING_GUA_TO_BED_IDX: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 6: 4, 7: 5, 8: 6, 9: 7 };
  const bedTokens: string[] = [];
  {
    const mIdx = MING_GUA_TO_BED_IDX[calculateMingGua(input.ownerBirthYear, input.ownerGender)];
    // 床位语义：FloorPlanRoomType 无 master_bedroom，布局引擎 mapRoomType 将 bedroom→主卧（storage→次卧）
    const masterRoom = input.floorPlan.rooms.find(r => mapRoomType(r.type) === 'master_bedroom');
    if (mIdx !== undefined && masterRoom) {
      const dir = masterRoom.direction || calculateRoomDirection(masterRoom, input.floorPlan);
      const dIdx = COURT_IDX[dir];
      if (dIdx !== undefined) bedTokens.push(`bed_${mIdx}_${dIdx}`);
    }
  }
  // B1386：房间布局宜忌 token 接通——genRoomLayout room_{类型}_{方位}（GEN_ROOMLAYOUT_001-085 85 条，
  // 含 5 条 _fix 化解条：厨北/厕东南西北凶位时同产）此前幽灵死规则零产出。
  // 类型序：0主卧 1客厅 2厨房 3厕所 4书房 7阳台 9餐厅；儿童房/玄关/储藏室（genRoomLayout 5/6/8）
  // 引擎 RoomType 无对应值，诚实缺省不产。
  const roomLayoutTokens: string[] = [];
  {
    const TYPE_TO_IDX: Record<string, number> = { master_bedroom: 0, living: 1, kitchen: 2, bathroom: 3, study: 4, balcony: 7, dining: 9 };
    const FIX_POS: Record<number, number[]> = { 2: [0], 3: [2, 3, 4, 7] }; // 厨房凶位=北；厕所凶位=东南/东/南/西北
    for (const r of Object.values(rooms)) {
      const tIdx = TYPE_TO_IDX[r.roomType];
      const dIdx = COURT_IDX[r.direction];
      if (tIdx === undefined || dIdx === undefined) continue;
      roomLayoutTokens.push(`room_${tIdx}_dir_${dIdx}`);
      if (FIX_POS[tIdx]?.includes(dIdx)) roomLayoutTokens.push(`room_${tIdx}_dir_${dIdx}_fix`);
    }
  }
  // B1384：命方吉凶 token 接通——genMingDir mingdir_{命卦}_{二十四山序}（GEN_MINGDIR_001-096 96 条）。
  // 数据修正：巽方（idx10）8 条文本内部矛盾（首句「巽方」后半句「在火方」）+ 10 条「生我被误标克我」，
  // 本轮按命卦×山五行关系全量校正 96 条（关系词/五行词/delta 三重对齐）。
  // 接通口径：主卧八方位 → 同宫干维山代位（正北→壬/东北→艮/正东→甲/东南→巽/正南→丙/西南→坤/正西→庚/西北→乾）；
  // genMingDir 体系仅覆盖干维与四隅卦（壬癸艮甲乙巽丙丁坤庚辛乾），支山（子午卯酉）不在域内，代位为 developer_note 简化。
  const mingDirTokens: string[] = [];
  {
    const COURT_TO_SHAN: Record<number, number> = { 0: 0, 1: 4, 2: 6, 3: 10, 4: 12, 5: 16, 6: 18, 7: 22 };
    const mIdx = MING_GUA_TO_BED_IDX[calculateMingGua(input.ownerBirthYear, input.ownerGender)];
    const masterRoomD = input.floorPlan.rooms.find(r => mapRoomType(r.type) === 'master_bedroom');
    if (mIdx !== undefined && masterRoomD) {
      const dirD = masterRoomD.direction || calculateRoomDirection(masterRoomD, input.floorPlan);
      const dIdxD = COURT_IDX[dirD];
      const shan = dIdxD !== undefined ? COURT_TO_SHAN[dIdxD] : undefined;
      if (shan !== undefined) mingDirTokens.push(`mingdir_${mIdx}_${shan}`);
    }
  }
  // B1383：命宅配合 token 接通——genMingZhai ming_{命卦}_{宅卦}（GEN_MINGZHAI_001-064 64 条）。
  // 数据修正：原生成矩阵 32 条吉凶块错误（house_1 坤被误判东四半区，与文本卦名矛盾）本轮修正为
  // 「东四命（坎震巽离）配东四宅吉 / 西四命（乾坤艮兑）配西四宅吉」（八宅明镜原理，文赞 delta aspect 三处对齐）。
  // 宅卦：sitting 首字（兼容「X山Y向」与单山名）→ MOUNTAIN_TO_GUA；未知坐山不产，诚实缺省。
  const mingZhaiTokens: string[] = [];
  {
    const GUA_TO_IDX: Record<string, number> = { 坎: 0, 坤: 1, 震: 2, 巽: 3, 乾: 4, 兑: 5, 艮: 6, 离: 7 };
    const mIdx = MING_GUA_TO_BED_IDX[calculateMingGua(input.ownerBirthYear, input.ownerGender)];
    const sittingFirst = (input.sitting || '').charAt(0);
    // B5619 guarded：`?? ''` 不是兜底卦名——`GUA_TO_IDX['']` 为 undefined，`hIdx !== undefined` 已守卫（未解析不产 token）
    const hIdx = GUA_TO_IDX[MOUNTAIN_TO_GUA[sittingFirst] ?? ''];
    if (mIdx !== undefined && hIdx !== undefined) mingZhaiTokens.push(`ming_${mIdx}_house_${hIdx}`);
  }
  // B1382：灶位配命 token 接通——genStove stove_{命卦索引}_{方位索引}（GEN_STOVE_001-064 64 条）此前为幽灵死规则零产出。
  // 命卦同床位口径（宅主命卦）；灶位取厨房（type='kitchen'）房间八方位，与床位同序（0正北/1东北/2正东/3东南/4正南/5西南/6正西/7西北）。
  // 诚实边界：多厨房取首间（每宅一主灶）；无厨房/方位未定不产。
  const stoveTokens: string[] = [];
  {
    const mIdx = MING_GUA_TO_BED_IDX[calculateMingGua(input.ownerBirthYear, input.ownerGender)];
    const kitchenRoom = input.floorPlan.rooms.find(r => mapRoomType(r.type) === 'kitchen');
    if (mIdx !== undefined && kitchenRoom) {
      const dir = kitchenRoom.direction || calculateRoomDirection(kitchenRoom, input.floorPlan);
      const dIdx = COURT_IDX[dir];
      if (dIdx !== undefined) stoveTokens.push(`stove_${mIdx}_${dIdx}`);
    }
  }
  // B1377：门-房间几何关系 token（layout_{door}_{room}_{rel}）
  // genYzGeju GEN_YZGEJU_001-080（80 条门路相对/相邻/对角/同侧条文）此前为幽灵死规则零产出。
  // 几何简化编码（developer_note 性质）：A 维度仅前门（DoorPosition.isMain，兑底首门）可判定；
  // 后门/侧门/车库门与神位厅（B=4）无输入字段，诚实登记差距。
  // rel：0相对(门正对) 1相邻(贴墙) 2对角(斜对面) 3同侧(同半区)
  const doorRoomTokens = computeDoorRoomLayoutTokens(input.floorPlan);
  // B1393：八宅三大要吉凶方位 token 接通——genYangHouseA sheng_qi/yan_nian/tian_yi/fu_wei/jue_ming/wu_gui/liu_sha/huo_hai_direction
  // （GEN_YANGHOUSEA_016-023 8 条八宅四吉四凶方论）此前幽灵死规则零产出。
  // 语义（阳宅三要门主灶三大要）：大门/主卧/灶落某游星方才产对应 token，同星去重；
  // 星盘源 bazhaiMap（report.bazhaiPlugin 真契约 → calculateBazhai 真表兑底，B505 已正）。
  // 诚实边界：①以门所在墙宫位代门向、房间方位代床坐灶向（同 B1381/1382 口径）；
  // ②宅卦游星口径（非命卦游星派）；③无门主灶可判时不产。
  const bazhaiDirTokens = computeBazhaiDirTokens(input.floorPlan, bazhaiMap);
  // B1395：宅形几何 token（house_square/missing_northwest/missing_southwest/missing_northeast/
  // coffin_shape_house/pocket_shape_house/north_south_house，GEN_YANGHOUSEA_010-014/042 共 7 条）
  // 此前幽灵死规则零产出。从户型矩形几何判定：填充率方正、九宫角块缺角、前后带宽比棺材/口袋形、
  // 坐北朝南（坎宅+午丙丁向）。诚实不产：front_low/high_back、left/right_high_low 四条需地势高程/
  // 邻楼高度输入（FloorPlan schema 无此字段，诚实登记差距不硬凑）。
  const houseShapeTokens = computeHouseShapeTokens(input.floorPlan, input.sitting, input.facing);
  // B1396：门灶关系 token（斗口煞/入门见灶/穿堂煞/门多气散/门窗对泄）
  const doorRelationTokens = computeDoorRelationTokens(input.floorPlan);
  // B1398：空间布局 token（主房居中/太极净/火烧天门/厕中宫/客厅前/主卧后/阳台通透/走廊过长/门宅配）
  const spatialLayoutTokens = computeSpatialLayoutTokens(input.floorPlan);
  // B1399：室内细节 token（门开正东/镜对床/床头靠墙/暗宅）
  const indoorDetailTokens = computeIndoorDetailTokens(input.floorPlan);
  // B1400：形煞大全 token（sha_* 系列，shaType 标注优先 + 几何近似兑底，余诚实差距）
  const sha50Tokens = computeSha50Tokens(input.floorPlan);
  // B1397：环境砂水 token（宅后有山/宅前水/大树挡门/路冲/镰刀/玉带）
  const externalShaTokens = computeExternalShaTokens(input.floorPlan);
  // B1401：阳宅三要 token（门主灶五行生克 + 几何派生，genYangzhaiSanyao 可判子集）
  const sanyaoTokens = computeSanyaoTokens(input.floorPlan, externalShaTokens, sha50Tokens);
  // B1402：三要旺方/命卦 token（门/灶/四吉四凶/命宅配，真八宅游星盘 bazhaiMap 源）
  const sanyaoBazhaiTokens = computeSanyaoBazhaiTokens(input.floorPlan, bazhaiMap, input.ownerBirthYear, input.ownerGender, input.sitting);

  // B1394：玄空到门星 token（同 B1388 红线：仅真飞星盘时产）
  const flyingDoorTokens = computeFlyingDoorTokens(input.floorPlan, report);
  const passageEvidence = executePassageRules({
    type: 'yang',
    sitting: input.sitting,
    facing: input.facing,
    yangFeatures: ['residential', ...courtTokens, ...doorRoomTokens, ...bedTokens, ...stoveTokens, ...mingZhaiTokens, ...mingDirTokens, ...roomLayoutTokens, ...flyingTokens, ...furnTokens, ...bazhaiDirTokens, ...flyingDoorTokens, ...houseShapeTokens, ...doorRelationTokens, ...externalShaTokens, ...spatialLayoutTokens, ...indoorDetailTokens, ...sha50Tokens, ...sanyaoTokens, ...sanyaoBazhaiTokens, ...Object.values(rooms).map(r => `${r.roomType}_${r.direction}`)],
  });
  const passageScoreAdjustment = calculateYangAdjustment(passageEvidence);
  const finalScore = Math.max(0, Math.min(100, overallScore + passageScoreAdjustment));
  // 条文依据并入建议（取影响最大的前 3 条）
  for (const ev of [...passageEvidence].sort((a, b) => Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta)).slice(0, 3)) {
    recommendations.push(ev.reasoning);
  }

  return {
    rooms,
    furnitureList: allFurniture,
    energyDistribution,
    overallScore: finalScore,
    recommendations,
    passageEvidence: passageEvidence.length > 0 ? passageEvidence : undefined,
    passageScoreAdjustment: passageScoreAdjustment !== 0 ? passageScoreAdjustment : undefined,
  };
}

/**
 * B1400：阳宅形煞大全 token（genSha50 50 条中可判子集）：
 * 双路径：①shaType 标注优先（煞气引擎预填，ExternalFeature.shaType → sha_* 映射）；
 * ②几何近似兑底（developer_note）：天斩=同排双塔窄缝、穿心/枪/路冲=road/pole 同轴距门近、
 * 镶刀=bridge 侧贴、天桥=bridge 近宅横向跨度大、割脚=road/water 贴宅基、顶心/电杆=pole/tree 近门、
 * 白虎=右区 pole/tower、缺角=边带/角块覆盖<50%（se/e/s/w/n 五向）。
 * 诚实不产：反弓/火形/尖角/壁刀/蜈蚣/孤峰/噪声气味光偷窥等无数据源（矩形无曲率/尖角/声光场/邻楼信息）。
 */
const SHA_TYPE_TOKEN_MAP: Record<string, string> = {
  '天斩煞': 'sha_sky_cutting', '穿心煞': 'sha_piercing_heart', '反弓煞': 'sha_reverse_bow',
  '镶刀煞': 'sha_sickle', '枪煞': 'sha_gun_sha', '角煞': 'sha_corner_sha',
  '天桥煞': 'sha_bridge_sha', '火形煞': 'sha_fire_shape', '孤峰煞': 'sha_lone_peak',
  '割脚煞': 'sha_foot_cut', '顶心煞': 'sha_top_heart', '壁刀煞': 'sha_wall_knife',
  '路冲煞': 'sha_road_rush', '白虎煞': 'sha_white_tiger', '电塔煞': 'sha_pylon_sha',
  '电线杆煞': 'sha_pole_sha', '天线煞': 'sha_antenna_sha',
};

export function computeSha50Tokens(floorPlan: FloorPlan): string[] {
  const tokens = new Set<string>();
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  const diag = Math.hypot(W, H);
  if (!(W > 0) || !(H > 0)) return [];
  const feats = floorPlan.externalFeatures ?? [];
  const mainDoor = (floorPlan.doors ?? []).find(d => d.isMain) ?? (floorPlan.doors ?? [])[0];
  const doorCx = mainDoor ? mainDoor.x + mainDoor.width / 2 : W / 2;
  const doorCy = mainDoor ? mainDoor.y + mainDoor.height / 2 : H;
  const center = (f: { x: number; y: number; width: number; height: number }) => ({ cx: f.x + f.width / 2, cy: f.y + f.height / 2 });
  const nearDoor = (f: { x: number; y: number; width: number; height: number }, frac: number) => {
    const { cx, cy } = center(f);
    return Math.hypot(cx - doorCx, cy - doorCy) <= diag * frac;
  };
  const edgeDist = (f: { x: number; y: number; width: number; height: number }) => {
    // 矩形外接边到宅矩形边界的最近距离（相交为 0）
    const dx = Math.max(f.x - W, 0, -(f.x + f.width));
    const dy = Math.max(f.y - H, 0, -(f.y + f.height));
    return Math.hypot(dx, dy);
  };
  // ①shaType 标注优先
  for (const f of feats) {
    if (f.shaType && SHA_TYPE_TOKEN_MAP[f.shaType]) tokens.add(SHA_TYPE_TOKEN_MAP[f.shaType]);
  }
  // ②几何兑底
  for (const f of feats) {
    const { cx, cy } = center(f);
    if (f.kind === 'road') {
      if (nearDoor(f, 0.25)) { tokens.add('sha_gun_sha'); tokens.add('sha_road_rush'); tokens.add('sha_piercing_heart'); }
      if (edgeDist(f) <= diag * 0.02) tokens.add('sha_foot_cut');
    }
    if (f.kind === 'water' && edgeDist(f) <= diag * 0.02) tokens.add('sha_foot_cut');
    if (f.kind === 'pole' && nearDoor(f, 0.2)) { tokens.add('sha_pole_sha'); tokens.add('sha_piercing_heart'); }
    if ((f.kind === 'tree' || f.kind === 'pole') && nearDoor(f, f.kind === 'tree' ? 0.12 : 0.2)) tokens.add('sha_top_heart');
    if (f.kind === 'bridge' && edgeDist(f) <= diag * 0.3 && f.width >= W * 0.5) tokens.add('sha_bridge_sha');
    if (f.kind === 'bridge' && edgeDist(f) <= diag * 0.2 && (cx < 0 || cx > W)) tokens.add('sha_sickle');
    if ((f.kind === 'pole' || f.kind === 'tower') && cx > W * 2 / 3 && edgeDist(f) <= diag * 0.3) tokens.add('sha_white_tiger');
  }
  // ③天斩煞：同排双塔窄缝（同 B1399 判定）
  const towers = feats.filter(f => f.kind === 'tower').sort((a, b) => a.x - b.x);
  for (let i = 1; i < towers.length; i++) {
    const a = towers[i - 1], b = towers[i];
    const gap = b.x - (a.x + a.width);
    const yOverlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    const midY = (Math.max(a.y, b.y) + Math.min(a.y + a.height, b.y + b.height)) / 2;
    const dEdge = Math.min(Math.abs(midY), Math.abs(midY - H));
    if (gap > 0 && gap <= Math.min(a.width, b.width) * 0.3 && yOverlap > 0 && dEdge <= diag * 0.35) {
      tokens.add('sha_sky_cutting');
      break;
    }
  }
  // ④缺角（sha_missing_se/e/s/w/n 五向，边带/角块覆盖 <50%）
  const rooms = floorPlan.rooms ?? [];
  if (rooms.length > 0) {
    const bw = W / 3, bh = H / 3;
    const cov = (x0: number, y0: number, x1: number, y1: number) => {
      let s = 0;
      for (const r of rooms) {
        const ox = Math.max(0, Math.min(x1, r.x + r.width) - Math.max(x0, r.x));
        const oy = Math.max(0, Math.min(y1, r.y + r.height) - Math.max(y0, r.y));
        s += ox * oy;
      }
      return s;
    };
    if (cov(2 * bw, 2 * bh, W, H) < bw * bh * 0.5) tokens.add('sha_missing_se');
    if (cov(2 * bw, 0, W, H) < 2 * bw * H * 0.5) tokens.add('sha_missing_e');
    if (cov(0, 2 * bh, W, H) < W * 2 * bh * 0.5) tokens.add('sha_missing_s');
    if (cov(0, 0, bw, H) < bw * H * 0.5) tokens.add('sha_missing_w');
    if (cov(0, 0, W, bh) < W * bh * 0.5) tokens.add('sha_missing_n');
  }
  return [...tokens];
}

/**
 * B1401：阳宅三要 token（yangzhai_sanyao 35 条可判子集，几何/五行派生 developer_note）：
 * 三要五行链：门（主门 wallDir 八方位）→主（主卧 direction）→灶（厨房 direction）逐对相生/相克；
 * 几何：明堂开阔（前 1/3 区覆盖率<30%）、门对冲（双门同轴反向投影重叠）、主房最大（主卧面积最大）、
 * 房形狭长（长宽比≥2.5）、火水相冲（厨厕同层相邻/重叠）、宅形完整（填充≥0.9 且无缺角）、
 * 前宽后窄（frontSpan/backSpan≥1.25 派生自棺材形口径）、门对灶/门对厕（门同轴投影到房）、
 * 客厅居中（客厅中心落中宫）、卧室走廊尽头（卧室短边接走廊长边末端 40% 内）、
 * 贯穿走廊（走廊两对边均贴宅墙且长≥宅深 80%）、窗多（窗面积比>25%）、缺角（任一角块<50%）、
 * 派生映射：road_rush/jade_belt_water/sky_cutting_sha（复用 B1397/B1400 外局判定）。
 * 诚实不产：door_qi_entry（泛论条无条件命中伪激活）、master_room_lower/house_front_higher（无高程）、
 * stairs_in_center（无楼梯）、wind_exposed/yin_qi_nearby/light_reflection_sha（无声光场数据）。
 * 旺方/命卦六条（door_facing_prosperous/stove_in_prosperous/stove_facing_auspicious/
 * four_auspicious_active/four_malicious_active/life_house_match）→ B1402 computeSanyaoBazhaiTokens。
 */
const DIR_WUXING: Record<string, string> = {
  'north': '水', 'south': '火', 'east': '木', 'west': '金',
  '正北': '水', '正南': '火', '正东': '木', '正西': '金',
  '东北': '土', '东南': '木', '西南': '土', '西北': '金',
};
const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

export function computeSanyaoTokens(floorPlan: FloorPlan, externalShaTokens: string[] = [], sha50Tokens: string[] = []): string[] {
  const tokens = new Set<string>();
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  if (!(W > 0) || !(H > 0)) return [];
  const rooms = floorPlan.rooms ?? [];
  const doors = floorPlan.doors ?? [];
  const mainDoor = doors.find(d => d.isMain) ?? doors[0];
  const kitchens = rooms.filter(r => mapRoomType(r.type) === 'kitchen');
  // RoomType 枚举用 bathroom；toilet/corridor 不在 mapRoomType 映射内（落入 living 默认）需按原文直判
  const toilets = rooms.filter(r => r.type === 'toilet' || r.type === 'bathroom');
  const masterRoom = rooms.find(r => mapRoomType(r.type) === 'master_bedroom');
  const living = rooms.find(r => mapRoomType(r.type) === 'living');
  const dirOf = (r?: FloorPlanRoom) => (r ? DIR_WUXING[r.direction ?? ''] : undefined);
  // 三要五行链
  const doorWx = mainDoor ? DIR_WUXING[mainDoor.direction ?? ''] : undefined;
  const masterWx = dirOf(masterRoom);
  const stoveWx = kitchens.length > 0 ? DIR_WUXING[kitchens[0].direction ?? ''] : undefined;
  if (doorWx && masterWx && stoveWx) {
    const dmSheng = SHENG[doorWx] === masterWx;
    const msSheng = SHENG[masterWx] === stoveWx;
    const anyKe = KE[doorWx] === masterWx || KE[masterWx] === stoveWx || KE[doorWx] === stoveWx;
    if (dmSheng && msSheng) tokens.add('door_master_stove_harmony');
    if ((doorWx === masterWx && masterWx === stoveWx) || (dmSheng && msSheng)) tokens.add('chain_generation');
    if (anyKe) tokens.add('five_element_clash');
    if (dmSheng || doorWx === masterWx) tokens.add('master_door_harmony');
  }
  // 外局派生映射（复用 B1397/B1400 判定）
  const all = [...externalShaTokens, ...sha50Tokens];
  if (all.includes('t_junction_house') || all.includes('sha_road_rush')) tokens.add('road_rush');
  if (all.includes('jade_belt_water')) tokens.add('jade_belt_water');
  if (all.includes('sky_cutting_sha') || all.includes('sha_sky_cutting')) tokens.add('sky_cutting_sha');
  if (rooms.length === 0) return [...tokens];
  const fill = rooms.reduce((s, r) => s + r.width * r.height, 0) / (W * H);
  const bw = W / 3, bh = H / 3;
  const blockCov = (x0: number, y0: number, x1: number, y1: number) => {
    let s = 0;
    for (const r of rooms) {
      const ox = Math.max(0, Math.min(x1, r.x + r.width) - Math.max(x0, r.x));
      const oy = Math.max(0, Math.min(y1, r.y + r.height) - Math.max(y0, r.y));
      s += ox * oy;
    }
    return s;
  };
  // 明堂开阔：前 1/3 区（南侧）覆盖率 < 30%
  if (blockCov(0, 2 * bh, W, H) < W * bh * 0.3) tokens.add('bright_hall_spacious');
  // 宅形完整：填充 ≥0.9 且无缺角；前宽后窄与棺材形同口径
  const hasMissing = blockCov(0, 0, bw, bh) < bw * bh * 0.5 || blockCov(2 * bw, 0, W, bh) < bw * bh * 0.5 ||
    blockCov(0, 2 * bh, bw, H) < bw * bh * 0.5 || blockCov(2 * bw, 2 * bh, W, H) < bw * bh * 0.5;
  if (fill >= 0.9 && !hasMissing) tokens.add('house_shape_complete');
  const spanOf = (y0: number, y1: number) => {
    const inBand = rooms.filter(r => { const cy = r.y + r.height / 2; return cy >= y0 && cy < y1; });
    if (inBand.length === 0) return undefined;
    return Math.max(...inBand.map(r => r.x + r.width)) - Math.min(...inBand.map(r => r.x));
  };
  const frontSpan = spanOf(2 * H / 3, H);
  const backSpan = spanOf(0, H / 3);
  if (frontSpan && backSpan && frontSpan / backSpan >= 1.25) tokens.add('house_wider_front');
  // 门对冲：双门同轴投影重叠
  for (let i = 1; i < doors.length; i++) {
    const a = doors[i - 1], b = doors[i];
    const ax = a.x + a.width / 2, ay = a.y + a.height / 2;
    const bx = b.x + b.width / 2, by = b.y + b.height / 2;
    const aligned = Math.abs(ax - bx) < Math.max(a.width, b.width) || Math.abs(ay - by) < Math.max(a.height, b.height);
    if (aligned && a.direction !== b.direction) tokens.add('doors_facing_each_other');
  }
  // 主房最大：主卧面积最大
  if (masterRoom && rooms.length > 1) {
    const mArea = masterRoom.width * masterRoom.height;
    if (mArea >= Math.max(...rooms.map(r => r.width * r.height))) tokens.add('master_room_dominant');
  }
  // 房形狭长：任一房长宽比 ≥ 2.5
  if (rooms.some(r => Math.max(r.width, r.height) / Math.max(1e-9, Math.min(r.width, r.height)) >= 2.5)) tokens.add('room_shape_irregular');
  // 火水相冲：厨厕相邻或重叠（间隔 < 宅对角 3%）
  if (kitchens.length > 0 && toilets.length > 0) {
    const k = kitchens[0], t = toilets[0];
    const dx = Math.max(k.x - (t.x + t.width), t.x - (k.x + k.width), 0);
    const dy = Math.max(k.y - (t.y + t.height), t.y - (k.y + k.height), 0);
    if (Math.hypot(dx, dy) <= Math.hypot(W, H) * 0.03) tokens.add('fire_water_clash');
  }
  // 门同轴投影到房（灶/厕）：门中心法线方向带与房相交
  const doorFacing = (r: FloorPlanRoom) => {
    if (!mainDoor) return false;
    const dcx = mainDoor.x + mainDoor.width / 2, dcy = mainDoor.y + mainDoor.height / 2;
    const tol = Math.max(mainDoor.width, mainDoor.height) * 1.2;
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    if (mainDoor.direction === 'north' || mainDoor.direction === 'south') {
      return Math.abs(cx - dcx) <= tol && (mainDoor.direction === 'north' ? cy > dcy : cy < dcy);
    }
    return Math.abs(cy - dcy) <= tol && (mainDoor.direction === 'west' ? cx < dcx : cx > dcx);
  };
  if (kitchens.some(doorFacing)) tokens.add('door_facing_stove');
  if (toilets.some(doorFacing)) tokens.add('door_facing_toilet');
  // 客厅居中：中心落中宫
  if (living) {
    const cx = living.x + living.width / 2, cy = living.y + living.height / 2;
    if (cx >= bw && cx <= 2 * bw && cy >= bh && cy <= 2 * bh) tokens.add('living_room_centered');
  }
  // 卧室走廊尽头：卧室短边接走廊长边末端 40% 内
  const corridors = rooms.filter(r => r.type === 'corridor');
  const bedrooms = rooms.filter(r => {
    const m = mapRoomType(r.type);
    return (m !== null && ['master_bedroom', 'secondary_bedroom'].includes(m)) || r.type === 'bedroom';
  });
  for (const c of corridors) {
    const cLong = c.width >= c.height;
    for (const b of bedrooms) {
      const touch = cLong
        ? Math.abs(b.y + b.height - c.y) < 0.3 || Math.abs(c.y + c.height - b.y) < 0.3
        : Math.abs(b.x + b.width - c.x) < 0.3 || Math.abs(c.x + c.width - b.x) < 0.3;
      if (!touch) continue;
      if (cLong) {
        const overlap = Math.max(0, Math.min(b.x + b.width, c.x + c.width) - Math.max(b.x, c.x));
        const atEnd = overlap > 0 && (Math.abs(Math.min(b.x + b.width, c.x + c.width) - (c.x + c.width)) < c.width * 0.45 || Math.abs(Math.max(b.x, c.x) - c.x) < c.width * 0.45);
        if (atEnd) { tokens.add('bedroom_corridor_end'); break; }
      } else {
        const overlap = Math.max(0, Math.min(b.y + b.height, c.y + c.height) - Math.max(b.y, c.y));
        const atEnd = overlap > 0 && (Math.abs(Math.min(b.y + b.height, c.y + c.height) - (c.y + c.height)) < c.height * 0.45 || Math.abs(Math.max(b.y, c.y) - c.y) < c.height * 0.45);
        if (atEnd) { tokens.add('bedroom_corridor_end'); break; }
      }
    }
  }
  // 贯穿走廊：长边 ≥ 对应宅深 80% 且两端贴宅墙（横廊跨东西/纵廊跨南北）
  for (const c of corridors) {
    const isHoriz = c.width >= c.height;
    const span = isHoriz
      ? c.width >= W * 0.8 && Math.abs(c.x - 0) < 0.3 && Math.abs(c.x + c.width - W) < 0.3
      : c.height >= H * 0.8 && Math.abs(c.y - 0) < 0.3 && Math.abs(c.y + c.height - H) < 0.3;
    if (span) tokens.add('through_hall_corridor');
  }
  // 窗多：窗面积比 > 25%（反向于 B1399 dark_house 3%）
  const winArea = (floorPlan.windows ?? []).reduce((s, w) => s + w.width * w.height, 0);
  if (winArea / (W * H) > 0.25) tokens.add('excessive_windows');
  return [...tokens];
}

/** 四凶游星（八宅明镜口径） */
const MALICIOUS_STARS = ['绝命', '五鬼', '六煞', '祸害'];
/** 命卦洛书数 → 卦名（无 5：男寄坤 2 女寄艮 8 已在 calculateMingGua 内归一） */
const MING_GUA_NUM_TO_NAME: Record<number, string> = { 1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离' };
/** 东四卦（坎离震巽）；西四为乾坤艮兑 */
const EAST4_GUAS = ['坎', '离', '震', '巽'];

/**
 * B1402：阳宅三要旺方/命卦 token（yangzhaiSanyao 六条，genYangzhaiSanyao 幽灵死规则余量子集）：
 * ①door_facing_prosperous：主门所在墙宫位游星 ∈ 四吉（生气/延年/天医/伏位）；
 * ②stove_in_prosperous：灶位（几何方位，缺省显式 direction）游星 ∈ 四吉；
 * ③stove_facing_auspicious：灶口朝向（显式 direction 字段语义）游星 ∈ 三吉（生气/延年/天医，条文不含伏位）；
 * ④four_auspicious_active：门/主卧/灶三者游星全 ∈ 四吉；
 * ⑤four_malicious_active：门/主/灶任一游星 ∈ 四凶（绝命/五鬼/六煞/祸害）；
 * ⑥life_house_match：宅主命卦（calculateMingGua）与宅卦（MOUNTAIN_TO_GUA[sitting 首字]）同属东四/西四。
 * 诚实边界：①门以所在墙宫位代门向、房间方位代床坐灶位（同 B1381/1382/1393 口径）；
 * ②灶口朝向无独立字段，显式 direction 视为灶口朝向、几何方位视为灶位；
 * ③无 ownerBirthYear/gender 或坐山未知不产命宅配；④bazhaiMap 缺游星不产。
 */
export function computeSanyaoBazhaiTokens(
  floorPlan: FloorPlan,
  bazhaiMap: Record<string, string>,
  ownerBirthYear?: number,
  ownerGender?: 'male' | 'female',
  sitting?: string,
): string[] {
  const tokens = new Set<string>();
  const wallDir: Record<string, string> = { north: '正北', south: '正南', east: '正东', west: '正西' };
  const mainDoor = (floorPlan.doors ?? []).find(d => d.isMain) ?? (floorPlan.doors ?? [])[0];
  const doorStar = mainDoor ? (bazhaiMap[wallDir[mainDoor.direction] ?? ''] ?? '') : '';
  const masterRoom = (floorPlan.rooms ?? []).find(r => mapRoomType(r.type) === 'master_bedroom');
  const masterStar = masterRoom ? (bazhaiMap[masterRoom.direction || calculateRoomDirection(masterRoom, floorPlan)] ?? '') : '';
  const kitchenRoom = (floorPlan.rooms ?? []).find(r => mapRoomType(r.type) === 'kitchen');
  const stoveStar = kitchenRoom ? (bazhaiMap[kitchenRoom.direction || calculateRoomDirection(kitchenRoom, floorPlan)] ?? '') : '';
  const isJi = (s: string) => AUSPICIOUS_STARS.includes(s);
  const isXiong = (s: string) => MALICIOUS_STARS.includes(s);
  if (isJi(doorStar)) tokens.add('door_facing_prosperous');
  if (kitchenRoom && isJi(stoveStar)) tokens.add('stove_in_prosperous');
  // 灶口朝向：显式 direction（八方位中文）三吉（不含伏位，条文「延年、生气、天医方」）
  if (kitchenRoom?.direction) {
    const facingStar = bazhaiMap[kitchenRoom.direction] ?? '';
    if (facingStar === '生气' || facingStar === '延年' || facingStar === '天医') tokens.add('stove_facing_auspicious');
  }
  if (mainDoor && masterRoom && kitchenRoom && isJi(doorStar) && isJi(masterStar) && isJi(stoveStar)) {
    tokens.add('four_auspicious_active');
  }
  if (isXiong(doorStar) || isXiong(masterStar) || isXiong(stoveStar)) tokens.add('four_malicious_active');
  // 命宅相配：东四命配东四宅 / 西四命配西四宅
  if (ownerBirthYear && ownerGender && sitting) {
    const mGua = MING_GUA_NUM_TO_NAME[calculateMingGua(ownerBirthYear, ownerGender)] ?? '';
    // B5619 guarded：空串 ⇒ 下方 `mGua && hGua` 为假，不产 life_house_match（诚实缺省）
    const hGua = MOUNTAIN_TO_GUA[(sitting || '').charAt(0)] ?? '';
    if (mGua && hGua && EAST4_GUAS.includes(mGua) === EAST4_GUAS.includes(hGua)) tokens.add('life_house_match');
  }
  return [...tokens];
}

/**
 * 拖拽后自动重算
 * 当用户在编辑器中移动家具后调用，重新验证风水约束
 *
 * @unwired 已知未接线（B4859）：**编辑器拿不到这里要的入参**。
 * 本函数需要 `ResidentialLayoutDesign`（含 `furnitureList[].constraints`）+ `ResidentialLayoutInput`
 * + `FengshuiReport` 三件套；而 `ResidentialEditor.tsx` 只接收**轻量 props**
 * （`FloorPlan` / `PlacementPlan[]` / `BazhaiResult` / `RoomLuckMapResult`，全部 type-only import），
 * 拖拽时已用**八宅游年 + 摆件 taboos** 做"忌位实时警示"（`handleDragEnd` → 红色提示）。
 * 要接本函数需要把编辑器改成持有完整 `design` 并改走引擎回写 —— 那是重构，不是接线。
 * 若将来做"拖拽后全约束重算"，入口应在 `FengshuiHomeLayoutPanel`（那里有 `design` state）。
 */
export function recalculateAfterMove(
  design: ResidentialLayoutDesign,
  input: ResidentialLayoutInput,
  report: FengshuiReport,
  furnitureId: string,
  newPosition: Vec3,
): { updatedDesign: ResidentialLayoutDesign; warnings: string[] } {
  const warnings: string[] = [];
  const furniture = design.furnitureList.find(f => f.id === furnitureId);
  if (!furniture) {
    return { updatedDesign: design, warnings: ['未找到指定家具'] };
  }

  // 更新位置
  furniture.position = newPosition;

  // 验证约束
  for (const constraint of furniture.constraints) {
    const violated = checkConstraintViolation(constraint, furniture, design, input);
    if (violated) {
      warnings.push(`⚠️ ${furniture.name}: ${constraint}（当前位置违反此规则）`);
    }
  }

  // 检查是否与其他家具重叠
  for (const other of design.furnitureList) {
    if (other.id === furnitureId) continue;
    if (other.room !== furniture.room) continue;
    if (isOverlapping(furniture, other)) {
      warnings.push(`⚠️ ${furniture.name}与${other.name}发生重叠`);
    }
  }

  // 检查是否出界
  const room = input.floorPlan.rooms.find(r => r.id === furniture.room);
  if (room) {
    if (newPosition.x < room.x || newPosition.x + furniture.size.length > room.x + room.width ||
        newPosition.y < room.y || newPosition.y + furniture.size.width > room.y + room.height) {
      warnings.push(`⚠️ ${furniture.name}超出${room.name}边界`);
    }
  }

  // 重算能量分布
  const palaceStars = extractPalaceStars(report);
  design.energyDistribution = computeEnergyDistribution(input.floorPlan, palaceStars);

  // 重算评分
  if (warnings.length > 0) {
    const roomDesign = Object.values(design.rooms).find(r => r.furnitureIds.includes(furnitureId));
    if (roomDesign) {
      roomDesign.score = Math.max(0, roomDesign.score - warnings.length * 10);
    }
  }

  return { updatedDesign: design, warnings };
}

// ═══════════════════════════════════════
// 房间设计函数
// ═══════════════════════════════════════

function designMasterBedroom(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, bazhaiStar: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;
  const rw = room.width / 100, rh = room.height / 100; // 转为米

  // 双人床：靠北墙（玄武方），床头不对门窗
  const bed = FURNITURE_SPECS['双人床'];
  items.push({
    id: nextId(), name: '双人床', type: 'bed',
    position: { x: rx + room.width / 2 - 90, y: ry + 20, z: 0 },
    size: bed, direction: 180, room: room.id,
    reason: `床长${bed.length}米，宽${bed.width}米，靠墙放置形成"玄武有靠"。床头朝${direction}向，利于主人休息`,
    constraints: ['床头不可对正门', '床头不可对窗', '空调出风口不可对床头', '床底不宜堆积杂物', '镜子不可对床'],
    priority: 'required',
  });

  // 床头柜 x2
  const nightstand = FURNITURE_SPECS['床头柜'];
  items.push({
    id: nextId(), name: '左床头柜', type: 'nightstand',
    position: { x: rx + room.width / 2 - 90 - 55, y: ry + 20, z: 0 },
    size: nightstand, direction: 0, room: room.id,
    reason: `床头柜成对摆放，左右对称，象征夫妻和合`,
    constraints: ['不宜放置带刺植物'], priority: 'required',
  });
  items.push({
    id: nextId(), name: '右床头柜', type: 'nightstand',
    position: { x: rx + room.width / 2 + 90 + 5, y: ry + 20, z: 0 },
    size: nightstand, direction: 0, room: room.id,
    reason: `右侧床头柜与左侧对称，保持平衡之气`,
    constraints: ['不宜放置带刺植物'], priority: 'required',
  });

  // 大衣柜：靠侧墙
  const wardrobe = FURNITURE_SPECS['大衣柜'];
  items.push({
    id: nextId(), name: '大衣柜', type: 'wardrobe',
    position: { x: rx + 10, y: ry + room.height - 70, z: 0 },
    size: wardrobe, direction: 0, room: room.id,
    reason: `衣柜长${wardrobe.length}米，靠墙放置不占用活动空间，柜门朝房内便于开合`,
    constraints: ['衣柜不宜正对床脚', '镜面衣柜门不可对床'], priority: 'required',
  });

  // 梳妆台
  const dresser = FURNITURE_SPECS['梳妆台'];
  items.push({
    id: nextId(), name: '梳妆台', type: 'dresser',
    position: { x: rx + room.width - 110, y: ry + room.height / 2, z: 0 },
    size: dresser, direction: 270, room: room.id,
    reason: `梳妆台靠东墙，镜面不对床。自然光照射利于化妆`,
    constraints: ['镜子不可正对床', '不宜放在暗角'], priority: 'recommended',
  });

  // 空调挂机
  const ac = FURNITURE_SPECS['空调(挂机)'];
  items.push({
    id: nextId(), name: '空调挂机', type: 'air_conditioner',
    position: { x: rx + room.width - 90, y: ry + 30, z: 2.3 },
    size: ac, direction: 180, room: room.id,
    reason: `空调安装于远离床头一侧，出风不直吹睡眠区域`,
    constraints: ['出风口不可直对床头', '不宜安装在床头正上方'], priority: 'recommended',
  });

  return items;
}

function designSecondaryBedroom(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, bazhaiStar: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;

  const bed = FURNITURE_SPECS['单人床'];
  items.push({
    id: nextId(), name: '单人床', type: 'bed',
    position: { x: rx + room.width / 2 - 60, y: ry + 20, z: 0 },
    size: bed, direction: 180, room: room.id,
    reason: `单人床长${bed.length}米宽${bed.width}米，靠墙放置有靠山，利于安睡`,
    constraints: ['床头不可对门', '床头不可对窗', '不宜横梁压床'],
    priority: 'required',
  });

  items.push({
    id: nextId(), name: '床头柜', type: 'nightstand',
    position: { x: rx + room.width / 2 + 65, y: ry + 20, z: 0 },
    size: FURNITURE_SPECS['床头柜'], direction: 0, room: room.id,
    reason: '床侧放置床头柜方便使用',
    constraints: [], priority: 'required',
  });

  const wardrobe = FURNITURE_SPECS['小衣柜'];
  items.push({
    id: nextId(), name: '衣柜', type: 'wardrobe',
    position: { x: rx + 10, y: ry + room.height - 70, z: 0 },
    size: wardrobe, direction: 0, room: room.id,
    reason: `衣柜长${wardrobe.length}米，靠墙不遮光线`,
    constraints: ['不宜对床脚'], priority: 'required',
  });

  items.push({
    id: nextId(), name: '书桌', type: 'desk',
    position: { x: rx + room.width - 150, y: ry + room.height - 80, z: 0 },
    size: FURNITURE_SPECS['书桌'], direction: 0, room: room.id,
    reason: '书桌靠窗自然采光充足，利于学习，桌面朝向文昌位',
    constraints: ['不宜背对门'], priority: 'recommended',
  });

  return items;
}

function designKitchen(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, bazhaiStar: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;

  // 橱柜（含灶台）：灶位是核心
  const cabinet = FURNITURE_SPECS['橱柜'];
  items.push({
    id: nextId(), name: '橱柜(含灶台)', type: 'cabinet',
    position: { x: rx + 10, y: ry + 10, z: 0 },
    size: cabinet, direction: 180, room: room.id,
    reason: `橱柜长${cabinet.length}米沿墙布置，灶台位于吉方。灶口不对门避免"开门见灶，钱财多耗"`,
    constraints: ['灶台不可正对厨房门', '灶台不可与水槽相邻(水火相克)', '灶台上方不宜有横梁', '灶台背后须靠实墙'],
    priority: 'required',
  });

  // 冰箱
  const fridge = FURNITURE_SPECS['冰箱'];
  items.push({
    id: nextId(), name: '冰箱', type: 'appliance',
    position: { x: rx + room.width - 80, y: ry + 10, z: 0 },
    size: fridge, direction: 180, room: room.id,
    reason: `冰箱属金/水，与灶台(火)分开放置避免水火冲突。靠墙稳固`,
    constraints: ['不宜紧贴灶台(水火相冲)', '不宜对门口'], priority: 'required',
  });

  // 注意：厨房五行为火，水槽(水)与灶(火)不可紧邻
  items.push({
    id: nextId(), name: '水槽区', type: 'sink',
    position: { x: rx + 10 + 160, y: ry + 10, z: 0 },
    size: { length: 0.8, width: 0.6, height: 0.85 }, direction: 180, room: room.id,
    reason: `水槽与灶台间隔至少60cm，中间以切菜台分隔，化解水火直冲`,
    constraints: ['水槽与灶台间距≥60cm', '水槽不宜在灶台正对面'], priority: 'required',
  });

  return items;
}

function designLivingRoom(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, bazhaiStar: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;

  // 沙发：靠实墙，形成"背有靠山"
  const sofa = FURNITURE_SPECS['沙发(三人)'];
  items.push({
    id: nextId(), name: '三人沙发', type: 'sofa',
    position: { x: rx + room.width / 2 - 120, y: ry + room.height - 100, z: 0 },
    size: sofa, direction: 0, room: room.id,
    reason: `沙发长${sofa.length}米，靠墙放置形成"玄武有靠"格局，坐下可观全室，利于聚气`,
    constraints: ['沙发背后须靠实墙', '不宜背对大门', '沙发上方不宜有横梁', '沙发不宜正对厕所门'],
    priority: 'required',
  });

  // 茶几
  const coffeeTable = FURNITURE_SPECS['茶几'];
  items.push({
    id: nextId(), name: '茶几', type: 'table',
    position: { x: rx + room.width / 2 - 60, y: ry + room.height - 200, z: 0 },
    size: coffeeTable, direction: 0, room: room.id,
    reason: `茶几长${coffeeTable.length}米，置于沙发前方，高度低于沙发形成"案山"格局`,
    constraints: ['茶几不宜高于沙发座面', '通道宽度≥60cm'], priority: 'required',
  });

  // 电视柜
  const tvCabinet = FURNITURE_SPECS['电视柜'];
  items.push({
    id: nextId(), name: '电视柜', type: 'cabinet',
    position: { x: rx + room.width / 2 - 90, y: ry + 20, z: 0 },
    size: tvCabinet, direction: 180, room: room.id,
    reason: `电视柜靠对面墙，与沙发形成"朝案"格局，观看距离适宜`,
    constraints: ['电视不宜正对窗户(反光)', '电视墙不宜为入户门墙'], priority: 'required',
  });

  // 绿植：财位催旺
  items.push({
    id: nextId(), name: '发财树', type: 'plant',
    position: { x: rx + room.width - 60, y: ry + room.height - 60, z: 0 },
    size: FURNITURE_SPECS['绿植(大)'], direction: 0, room: room.id,
    reason: `大型绿植置于客厅财位角落，常绿阔叶植物催旺财运生气`,
    constraints: ['不宜放置带刺植物(仙人掌等)', '枯萎须及时更换'], priority: 'recommended',
  });

  // 空调柜机
  items.push({
    id: nextId(), name: '空调柜机', type: 'air_conditioner',
    position: { x: rx + 20, y: ry + room.height / 2, z: 0 },
    size: FURNITURE_SPECS['空调(柜机)'], direction: 90, room: room.id,
    reason: `柜式空调靠侧墙，出风不直吹沙发区域，气流环绕利于气场流通`,
    constraints: ['出风不宜直吹沙发/餐桌', '不宜正对大门'], priority: 'recommended',
  });

  return items;
}

function designBathroom(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;

  items.push({
    id: nextId(), name: '马桶', type: 'toilet',
    position: { x: rx + 20, y: ry + room.height - 80, z: 0 },
    size: FURNITURE_SPECS['马桶'], direction: 0, room: room.id,
    reason: `马桶靠墙放置，不正对卫生间门，避免秽气外泄`,
    constraints: ['马桶不可正对卫生间门', '马桶不可与灶台共墙', '马桶方向不可朝向住宅中心'],
    priority: 'required',
  });

  items.push({
    id: nextId(), name: '洗手台', type: 'sink',
    position: { x: rx + room.width - 90, y: ry + 20, z: 0 },
    size: FURNITURE_SPECS['洗手台'], direction: 180, room: room.id,
    reason: `洗手台近门便于日常使用，镜面不对马桶`,
    constraints: ['镜子不宜正对马桶', '镜子不宜正对卫生间门'], priority: 'required',
  });

  if (room.width > 200 && room.height > 250) {
    items.push({
      id: nextId(), name: '淋浴区/浴缸', type: 'bathtub',
      position: { x: rx + room.width / 2, y: ry + 20, z: 0 },
      size: FURNITURE_SPECS['浴缸'], direction: 0, room: room.id,
      reason: `浴缸/淋浴位于卫生间内侧，干湿分离利于保持清洁干燥`,
      constraints: ['须做好防水和干湿分离'], priority: 'recommended',
    });
  }

  return items;
}

function designStudy(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, bazhaiStar: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;

  // 书桌：面向门或窗，背靠实墙（文昌位最佳）
  const desk = FURNITURE_SPECS['书桌'];
  items.push({
    id: nextId(), name: '书桌', type: 'desk',
    position: { x: rx + room.width / 2 - 70, y: ry + 20, z: 0 },
    size: desk, direction: 180, room: room.id,
    reason: `书桌长${desk.length}米，背靠实墙面向房门，坐实朝空有利于思考。此位属文昌方位利读书事业`,
    constraints: ['书桌背后须靠实墙', '不宜正对厕所门', '不宜背对房门', '书桌上方不宜有横梁'],
    priority: 'required',
  });

  items.push({
    id: nextId(), name: '书椅', type: 'chair',
    position: { x: rx + room.width / 2 - 25, y: ry + 90, z: 0 },
    size: FURNITURE_SPECS['书椅'], direction: 180, room: room.id,
    reason: '配套椅子，高度适合桌面操作',
    constraints: [], priority: 'required',
  });

  // 书柜：靠侧墙
  const bookcase = FURNITURE_SPECS['书柜'];
  items.push({
    id: nextId(), name: '书柜', type: 'bookcase',
    position: { x: rx + 10, y: ry + 10, z: 0 },
    size: bookcase, direction: 90, room: room.id,
    reason: `书柜长${bookcase.length}米靠墙放置，书为木代表生气，放置于东方或东南方最佳`,
    constraints: ['书柜不宜过高压迫书桌'], priority: 'required',
  });

  // 绿植
  items.push({
    id: nextId(), name: '文竹', type: 'plant',
    position: { x: rx + room.width - 40, y: ry + room.height - 40, z: 0 },
    size: FURNITURE_SPECS['绿植(小)'], direction: 0, room: room.id,
    reason: '文竹为文昌植物，置于书房助学业运',
    constraints: ['须定期养护'], priority: 'optional',
  });

  return items;
}

function designBalcony(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;

  items.push({
    id: nextId(), name: '绿植架', type: 'shelf',
    position: { x: rx + 10, y: ry + 10, z: 0 },
    size: FURNITURE_SPECS['置物架'], direction: 0, room: room.id,
    reason: '阳台放置绿植增加生气，挡煞化解对面建筑形煞',
    constraints: ['不宜放置过重物品', '注意排水'], priority: 'recommended',
  });

  items.push({
    id: nextId(), name: '洗衣机', type: 'appliance',
    position: { x: rx + room.width - 70, y: ry + 10, z: 0 },
    size: FURNITURE_SPECS['洗衣机'], direction: 180, room: room.id,
    reason: '洗衣机置于阳台通风处，水流方向宜外排',
    constraints: ['排水方向宜向外', '不宜放在正财位'], priority: 'recommended',
  });

  return items;
}

function designDining(
  room: FloorPlanRoom, input: ResidentialLayoutInput,
  direction: string, bazhaiStar: string, nextId: () => string
): FurnitureItem[] {
  const items: FurnitureItem[] = [];
  const rx = room.x, ry = room.y;
  const familySize = (input.familyMembers?.length || 4);
  const tableKey = familySize > 4 ? '餐桌(六人)' : '餐桌(四人)';
  const table = FURNITURE_SPECS[tableKey];

  items.push({
    id: nextId(), name: `${familySize > 4 ? '六' : '四'}人餐桌`, type: 'table',
    position: { x: rx + room.width / 2 - 65, y: ry + room.height / 2 - 40, z: 0 },
    size: table, direction: 0, room: room.id,
    reason: `餐桌长${table.length}米宽${table.width}米，居中放置四面通达，"食禄"充盈`,
    constraints: ['餐桌不宜正对厕所门', '餐桌上方不宜有横梁', '餐桌不宜对大门直冲'],
    priority: 'required',
  });

  // 餐椅
  for (let i = 0; i < Math.min(familySize, 6); i++) {
    const angle = (i / familySize) * 360;
    const offsetX = Math.sin(angle * Math.PI / 180) * 60;
    const offsetY = Math.cos(angle * Math.PI / 180) * 50;
    items.push({
      id: nextId(), name: `餐椅${i + 1}`, type: 'chair',
      position: { x: rx + room.width / 2 + offsetX - 22, y: ry + room.height / 2 + offsetY - 22, z: 0 },
      size: FURNITURE_SPECS['餐椅'], direction: angle, room: room.id,
      reason: '餐椅围桌而坐，团聚之象',
      constraints: [], priority: 'required',
    });
  }

  return items;
}

// ═══════════════════════════════════════
// 能量分布计算
// ═══════════════════════════════════════

function computeEnergyDistribution(
  floorPlan: FloorPlan,
  palaceStars: Record<number, { mountain: number; facing: number; period: number }>
): { wind: EnergyMap; light: EnergyMap; qi: EnergyMap } {
  const createGrid = (): number[][] => Array.from({ length: 3 }, () => Array(3).fill(50));

  // 气场能量：基于飞星旺衰
  const qiGrid = createGrid();
  const luoshuOrder = [[4, 9, 2], [3, 5, 7], [8, 1, 6]];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const palaceId = luoshuOrder[row][col];
      const stars = palaceStars[palaceId];
      if (stars) {
        let energy = 50;
        // 旺星加分
        if (stars.facing === 8 || stars.facing === 9) energy += 30;
        if (stars.facing === 1 || stars.facing === 6) energy += 20;
        // 衰星减分
        if (stars.facing === 5 || stars.facing === 2) energy -= 25;
        if (stars.facing === 3 || stars.facing === 7) energy -= 10;
        qiGrid[row][col] = Math.max(0, Math.min(100, energy));
      }
    }
  }

  // 风场能量：门窗通风路径
  const windGrid = createGrid();
  const doors = floorPlan.doors || [];
  if (doors.length > 0) {
    // 门所在方位加强通风
    for (const door of doors) {
      const col = Math.min(2, Math.floor((door.x / floorPlan.dimensions.width) * 3));
      const row = Math.min(2, Math.floor((door.y / floorPlan.dimensions.height) * 3));
      windGrid[row][col] = Math.min(100, windGrid[row][col] + 30);
      // 对面方位也有通风（穿堂效应）
      windGrid[2 - row][2 - col] = Math.min(100, windGrid[2 - row][2 - col] + 15);
    }
  }

  // 光场能量：假设南面采光最好
  const lightGrid = createGrid();
  lightGrid[2][0] = 80; lightGrid[2][1] = 90; lightGrid[2][2] = 80; // 南面
  lightGrid[1][0] = 60; lightGrid[1][1] = 50; lightGrid[1][2] = 60; // 中间
  lightGrid[0][0] = 40; lightGrid[0][1] = 35; lightGrid[0][2] = 40; // 北面

  return {
    wind: buildEnergyMap(windGrid),
    light: buildEnergyMap(lightGrid),
    qi: buildEnergyMap(qiGrid),
  };
}

function buildEnergyMap(grid: number[][]): EnergyMap {
  let peakVal = -1, weakVal = 101;
  let peakPos = { x: 1, y: 1 }, weakPos = { x: 1, y: 1 };

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (grid[r][c] > peakVal) { peakVal = grid[r][c]; peakPos = { x: c, y: r }; }
      if (grid[r][c] < weakVal) { weakVal = grid[r][c]; weakPos = { x: c, y: r }; }
    }
  }

  const total = grid.flat().reduce((s, v) => s + v, 0);
  return {
    grid,
    peakPosition: peakPos,
    weakPosition: weakPos,
    overallScore: Math.round(total / 9),
  };
}

// ═══════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════

/**
 * B4862 —— 收敛到 `palace_stars.ts` 的**单一真源**。
 *
 * 原实现（B1394 修过一半）按 `direction` 映射宫号，是对的；
 * 但它**仍读 `report.schoolResults`**（真实字段是 `report.results`）
 * ⇒ 真实报告里永远拿不到飞星盘、永远走伪默认盘。
 * 门店侧同一时刻也有一份同样错的实现（连 `direction` 映射都没有）——
 * 两家门店/居家因此**共用同一套伪盘**，表现为"不同坐向得到同一批建议"。
 */
function extractPalaceStars(report: FengshuiReport): Record<number, { mountain: number; facing: number; period: number }> {
  return extractPalaceStarsDetailed(report).stars;
}

/**
 * B4862 —— **兜底必须可见**：`true` 表示用的是伪默认八运盘（不是真飞星）。
 * 调用方把它写进返回值的 `palaceStarsFallback` 字段，面板/导出据此提示。
 */
function hasRealFlyingStarsReport(report: FengshuiReport): boolean {
  return !extractPalaceStarsDetailed(report).fallback;
}


/**
 * B1394：玄空到门星 token（one_white/two_black/three_jade/four_green/five_yellow/six_white/
 * seven_red/eight_white/nine_purple_at_door，GEN_YANGHOUSEA_024-041 中 9 条到门星论）。
 * 语义（玄空水法）：向星（facingStar）落大门所在宫 → 产 {星}_at_door；
 * 仅真飞星盘（report xuankong flyingStars.palaces）时产（同 B1388 防伪证据红线，
 * 公式 fallback 伪盘不产）；门宫以门所在墙方位代（developer_note 简化，同 B1393 口径）。
 */
const STAR_NUM_TOKEN: Record<number, string> = {
  1: 'one_white', 2: 'two_black', 3: 'three_jade', 4: 'four_green', 5: 'five_yellow',
  6: 'six_white', 7: 'seven_red', 8: 'eight_white', 9: 'nine_purple',
};

function computeFlyingDoorTokens(floorPlan: FloorPlan, report: FengshuiReport): string[] {
  /**
   * B4862 —— 原读 `report.schoolResults`（真实字段是 `results`）⇒ **恒 []** ⇒
   * 「到门星」token（B1394 的 9 条玄空水法判据）**从未产出过**；
   * 且原读 `details.flyingStars.palaces`（真实是 `details.chart.palaces`）。
   */
  const { palaces, fallback } = getXuankongPalaces(report);
  if (fallback || palaces.length === 0) return [];
  const mainDoor = (floorPlan.doors ?? []).find(d => d.isMain) ?? (floorPlan.doors ?? [])[0];
  if (!mainDoor) return [];
  const WALL_TO_DIR: Record<string, string> = { north: '北', south: '南', east: '东', west: '西' };
  const dirName = WALL_TO_DIR[mainDoor.direction as string];
  if (!dirName) return [];
  const palaceId = DIR_TO_PALACE_ID[dirName];
  if (!palaceId) return [];
  const p = palaces.find((x: any) => {
    const pid = typeof x.id === 'number' ? x.id : typeof x.palaceId === 'number' ? x.palaceId : DIR_TO_PALACE_ID[x.direction as string];
    return pid === palaceId;
  });
  if (!p) return [];
  const facing = typeof p.facingStar === 'number' ? p.facingStar : undefined;
  const token = facing && facing >= 1 && facing <= 9 ? STAR_NUM_TOKEN[facing] : undefined;
  return token ? [`${token}_at_door`] : [];
}

function extractBazhaiStars(
  report: FengshuiReport,
  sitting: string,
  ownerBirthYear: number,
  ownerGender: 'male' | 'female',
): Record<string, string> {
  const result: Record<string, string> = {};
  /**
   * B4862 —— 原读 `report.schoolResults`（真实字段是 `results`）⇒ **永远 miss**，
   * 一直走 `calculateBazhai` 兜底（兜底是真表，结果没错，但**白白多算一次**，
   * 且报告里已有的 `bazhai` 结果没人用）。B505 修的是「字段名错」，B4862 修的是「更上一层错了」。
   */
  const chartStars = getBazhaiChartStars(report);
  // B505：真契约为 bazhaiPlugin 输出 details.chart.stars（Record<方向,星名>，B502 已修复其表）；
  // 旧代码查 details.palaceResults[].star —— 字段不存在，永远 miss，导致全宅落入伪默认表
  if (chartStars && typeof chartStars === 'object') {
    for (const [dir, star] of Object.entries(chartStars as Record<string, unknown>)) {
      if (dir && typeof star === 'string') result[normDirLong(dir)] = star;
    }
  }
  // B505：伪默认表（按方向序固定排八星，与坐向无关）已删；无 report 数据时以
  // calculateBazhai 真表兜底（与门店财位/贵人位同源，B502 后表已正）
  if (Object.keys(result).length === 0) {
    try {
      const calc = calculateBazhai(normalizeSittingToMountain(sitting), ownerBirthYear, ownerGender);
      for (const pos of calc.positions) result[normDirLong(pos.direction)] = pos.starName;
    } catch {
      // sitting 无效时诚实留空，调用侧以「未知」标注
    }
  }
  return result;
}

/** 方向名归一：八宅源用短名（北/南/东/西），布局引擎用 EIGHT_DIRECTIONS 长名（正北…）（B505）。 */
function normDirLong(dir: string): string {
  if (dir === '北') return '正北';
  if (dir === '南') return '正南';
  if (dir === '东') return '正东';
  if (dir === '西') return '正西';
  return dir;
}

/**
 * B1398：空间布局 token（GEN_YANGHOUSEA_002/044/045/046/049/059/060/061/064/069 共 10 条）。
 * 九宫格划分（developer_note 简化）：房间中心落格判定。①最大房间落中宫 = 主房居中；②中宫无厨厕
 * = 太极净；③厨房落西北角块 = 火烧天门；④厕/浴落中宫 = 秽气攻心；⑤客厅中心在前半区 = 客厅在前；
 * ⑥客厅前部且面积 ≥ 宅 15% = 明亮宽敞；⑦主卧中心在后半区 = 主卧居后；⑧存在阳台房且其上无家具
 * = 阳台通透；⑨走廊房长宽比 ≥3 且长边 ≥ 对角 35% = 走廊过长；⑩主门宽/宅宽 ∈ [0.1,0.3] = 门宅相配。
 */
export function computeSpatialLayoutTokens(floorPlan: FloorPlan): string[] {
  const tokens: string[] = [];
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  const rooms = floorPlan.rooms ?? [];
  // ⑩门宅相配：主门宽/宅宽比例适中（不依赖房间存在，先判）
  const mainDoor0 = (floorPlan.doors ?? []).find(d => d.isMain) ?? (floorPlan.doors ?? [])[0];
  if (mainDoor0) {
    const ratio = mainDoor0.width / W;
    if (ratio >= 0.1 && ratio <= 0.3) tokens.push('door_house_proportion');
  }
  if (rooms.length === 0) return tokens;
  const cell = (cx: number, cy: number): [number, number] =>
    [Math.min(2, Math.max(0, Math.floor((cx / W) * 3))), Math.min(2, Math.max(0, Math.floor((cy / H) * 3)))];
  const centerCell = (r: FloorPlanRoom): [number, number] => cell(r.x + r.width / 2, r.y + r.height / 2);
  const area = (r: FloorPlanRoom): number => r.width * r.height;
  // ①②④：中宫判定
  const centerRooms = rooms.filter(r => {
    const [c, r2] = centerCell(r);
    return c === 1 && r2 === 1;
  });
  const biggest = [...rooms].sort((a, b) => area(b) - area(a))[0];
  if (biggest) {
    const [c, r2] = centerCell(biggest);
    if (c === 1 && r2 === 1) tokens.push('main_room_central');
  }
  if (centerRooms.some(r => ['kitchen', 'bathroom', 'toilet'].includes(r.type))) {
    // 中宫被厨厕污 → 044 不产（不可污）；无厨厕但中宫被普通房覆盖 → 太极有护宜通透产 044；
    // 中宫完全空置 = 缺（不可缺）→ 也不产
  } else if (centerRooms.length > 0) tokens.push('center_clear');
  if (centerRooms.some(r => ['bathroom', 'toilet'].includes(r.type))) tokens.push('toilet_center');
  // ③厨房西北角块
  for (const r of rooms) {
    if (r.type !== 'kitchen') continue;
    const [c, r2] = centerCell(r);
    if (c === 0 && r2 === 0) { tokens.push('kitchen_northwest'); break; }
  }
  // ⑤⑥客厅前部；⑦主卧居后
  const frontHalf = (r: FloorPlanRoom): boolean => r.y + r.height / 2 < H / 2;
  const livings = rooms.filter(r => r.type === 'living');
  if (livings.some(frontHalf)) {
    tokens.push('living_room_front');
    const totalA = W * H;
    if (livings.some(r => frontHalf(r) && area(r) >= totalA * 0.15)) tokens.push('living_room_bright');
  }
  const masterBedrooms = rooms.filter(r => mapRoomType(r.type) === 'master_bedroom');
  if (masterBedrooms.some(r => r.y + r.height / 2 > H / 2)) tokens.push('master_bedroom_rear');
  // ⑧阳台通透：存在 balcony 且无家具落在其矩形内
  const balconies = rooms.filter(r => r.type === 'balcony');
  if (balconies.length > 0) {
    const furn = floorPlan.furniture ?? [];
    const occupied = balconies.some(b => furn.some(f =>
      f.x + f.width / 2 > b.x && f.x + f.width / 2 < b.x + b.width &&
      f.y + f.height / 2 > b.y && f.y + f.height / 2 < b.y + b.height));
    if (!occupied) tokens.push('balcony_clear');
  }
  // ⑨走廊过长
  for (const r of rooms) {
    if (r.type !== 'corridor') continue;
    const long = Math.max(r.width, r.height);
    const short = Math.min(r.width, r.height);
    if (short > 0 && long / short >= 3 && long >= Math.hypot(W, H) * 0.35) { tokens.push('long_corridor'); break; }
  }
  return tokens;
}

/**
 * B1397：环境砂水 token（外六事 ExternalFeature 几何判定，GEN_YANGHOUSEA_033/034/035/038/039/040 共 6 条）：
 * 宅后有山（tower 代理，阳宅「高一寸兮为山」通行口径 developer_note）、宅前水明堂（water 在主门前区）、
 * 大树挡门（tree 距门 ≤ 对角 8% 或投影重叠）、丁字路冲（road 与主门同轴紧邻）、镰刀煞（shaType 标注
 * 优先，否则 bridge 侧贴近似）、玉带环腰（shaType 标注优先，否则前/左/右三区皆有水环抱近似）。
 * 诚实不产：sharp_corner_sha（036 矩形数据无尖角形状表达）、dead_end_house（037 矩形无法判巷道拓扑），
 * 登记差距不硬凑。
 */
export function computeExternalShaTokens(floorPlan: FloorPlan): string[] {
  const tokens: string[] = [];
  const feats = floorPlan.externalFeatures ?? [];
  if (feats.length === 0) return tokens;
  const doors = floorPlan.doors ?? [];
  const mainDoor = doors.find(d => d.isMain) ?? doors[0];
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  const diag = Math.hypot(W, H);
  // 前后分区：主门 direction 为宅前侧（north→前区 y<H/2），无门默认北为前
  const frontIsNorth = (mainDoor?.direction ?? 'north') === 'north' || mainDoor?.direction === 'south'
    ? mainDoor?.direction !== 'south'
    : true;
  const zone = (cx: number, cy: number): 'front' | 'back' | 'left' | 'right' => {
    if (frontIsNorth) {
      if (cy < H / 2) return 'front';
      if (cy > H / 2) return 'back';
      return cx < W / 2 ? 'left' : 'right';
    }
    // 门朝东/西：前区沿门向
    if (mainDoor?.direction === 'east') return cx > W / 2 ? 'front' : cy < H / 2 ? 'left' : 'right';
    return cx < W / 2 ? 'front' : cy < H / 2 ? 'left' : 'right';
  };
  const zones: Record<string, string[]> = { front: [], back: [], left: [], right: [] };
  const dcx = mainDoor ? mainDoor.x + mainDoor.width / 2 : W / 2;
  const dcy = mainDoor ? mainDoor.y + mainDoor.height / 2 : 0;
  const nearDoor = (f: ExternalFeature, scale: number): boolean => {
    const fcx = f.x + f.width / 2, fcy = f.y + f.height / 2;
    // 投影重叠或中心距近（scale 为对角比例：tree 0.12 / road 0.25，路冲允许更远贴近）
    const ox = Math.min(dcx + (mainDoor?.width ?? 0) / 2, f.x + f.width) - Math.max(dcx - (mainDoor?.width ?? 0) / 2, f.x);
    const oy = Math.min(dcy + (mainDoor?.height ?? 0) / 2, f.y + f.height) - Math.max(dcy - (mainDoor?.height ?? 0) / 2, f.y);
    if (ox > 0 && oy > 0) return true;
    return Math.hypot(dcx - fcx, dcy - fcy) <= diag * scale;
  };
  const hasShaType = (f: ExternalFeature, ...keys: string[]): boolean =>
    !!f.shaType && keys.some(k => f.shaType!.includes(k));
  for (const f of feats) {
    const z = zone(f.x + f.width / 2, f.y + f.height / 2);
    zones[z].push(f.kind);
    if (f.kind === 'water' && z === 'front') tokens.push('house_front_water');
    if (f.kind === 'tree' && nearDoor(f, 0.12)) tokens.push('tree_blocking_door');
    if (f.kind === 'road' && z === 'front' && nearDoor(f, 0.25)) {
      tokens.push('t_junction_house');
      tokens.push('road_rush'); // B1399：004 门前直路冲射（同一路冲几何双条文）
    }
    if (hasShaType(f, '镰刀', '反弓') || (f.kind === 'bridge' && (z === 'left' || z === 'right')))
      tokens.push('sickle_sha');
    if (hasShaType(f, '玉带', '环抱')) tokens.push('jade_belt_water');
  }
  if (zones.back.includes('tower')) tokens.push('house_back_mountain');
  if (!tokens.includes('jade_belt_water') &&
      zones.front.includes('water') && zones.left.includes('water') && zones.right.includes('water'))
    tokens.push('jade_belt_water');
  // B1399：环境砂水扩展（006/057/067/070）
  // 006 天斩煞：同排两高塔（y 区间重叠）间隙 ≤ 窄塔宽 30% 且距宅边近
  const towers = feats.filter(f => f.kind === 'tower').sort((a, b) => a.x - b.x);
  for (let i = 1; i < towers.length; i++) {
    const a = towers[i - 1], b = towers[i];
    const gap = b.x - (a.x + a.width);
    const yOverlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    const midY = (Math.max(a.y, b.y) + Math.min(a.y + a.height, b.y + b.height)) / 2;
    const edgeDist = Math.min(Math.abs(midY), Math.abs(midY - H));
    if (gap > 0 && gap <= Math.min(a.width, b.width) * 0.3 && yOverlap > 0 && edgeDist <= diag * 0.35) {
      tokens.push('sky_cutting_sha');
      break;
    }
  }
  // 057 四面屏障：前后左右四区都有 tower（如城墙合抱）
  if (zones.front.includes('tower') && zones.back.includes('tower') &&
      zones.left.includes('tower') && zones.right.includes('tower'))
    tokens.push('enclosed_feeling');
  // 067 宅前半月池：前区宽横水（宽 ≥ 宅宽 60%，矩形近似弧形 developer_note）
  const frontWater = feats.find(f => f.kind === 'water' && zone(f.x + f.width / 2, f.y + f.height / 2) === 'front');
  if (frontWater && frontWater.width >= W * 0.6) tokens.push('half_moon_pool');
  // 070 宅后竹林：back 区 tree ≥ 2
  const backTrees = feats.filter(f => f.kind === 'tree' && zone(f.x + f.width / 2, f.y + f.height / 2) === 'back').length;
  if (backTrees >= 2) tokens.push('bamboo_back');
  return [...new Set(tokens)];
}

/**
 * B1399：室内细节 token（GEN_YANGHOUSEA_042/051/052/065 共 4 条）：
 * ①门开正东迎紫气；②镜对床（镜与床矩形同轴投影重叠且中心距近）；③床头靠实墙
 * （床缘贴宅外墙 ≤ 床短边 20%）；④暗宅（窗户面积比 < 3%，无窗数据不产）。
 */
export function computeIndoorDetailTokens(floorPlan: FloorPlan): string[] {
  const tokens: string[] = [];
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  const diag = Math.hypot(W, H);
  const mainDoor = (floorPlan.doors ?? []).find(d => d.isMain) ?? (floorPlan.doors ?? [])[0];
  if (mainDoor?.direction === 'east') tokens.push('east_door_purple');
  const furn = floorPlan.furniture ?? [];
  const beds = furn.filter(f => f.kind === 'bed');
  const mirrors = furn.filter(f => f.kind === 'mirror');
  for (const bed of beds) {
    for (const m of mirrors) {
      const ox = Math.min(bed.x + bed.width, m.x + m.width) - Math.max(bed.x, m.x);
      const oy = Math.min(bed.y + bed.height, m.y + m.height) - Math.max(bed.y, m.y);
      const overlap = Math.max(ox, oy) > 0 && Math.max(ox, oy) >= 0.5 * Math.min(bed.width, bed.height);
      const dist = Math.hypot(bed.x + bed.width / 2 - (m.x + m.width / 2), bed.y + bed.height / 2 - (m.y + m.height / 2));
      if (overlap && dist <= diag * 0.25) { tokens.push('mirror_facing_bed'); break; }
    }
    if (tokens.includes('mirror_facing_bed')) break;
  }
  for (const bed of beds) {
    const short = Math.min(bed.width, bed.height);
    const wallDist = Math.min(bed.x, bed.y, W - (bed.x + bed.width), H - (bed.y + bed.height));
    if (wallDist >= 0 && wallDist <= short * 0.2) { tokens.push('bed_solid_wall'); break; }
  }
  const wins = floorPlan.windows ?? [];
  if (wins.length > 0) {
    const winArea = wins.reduce((s, w) => s + w.width * w.height, 0);
    if (winArea / (W * H) < 0.03) tokens.push('dark_house');
  }
  return tokens;
}

/**
 * B1396：门灶关系 token（facing_doors/door_sees_stove/through_hall_sha/too_many_doors/door_window_aligned，
 * GEN_YANGHOUSEA_005/008/009/062/063 共 5 条）此前幽灵死规则零产出。矩形洞口同轴相对几何判定
 * （developer_note 简化：不穿墙光栅化，直线同轴近似）：①两门反向同轴投影重叠 ≥50% = 斗口煞；
 * ②主门贴邻厨房（最近距离 ≤ 对角 6%）或灶家具距门 ≤ 对角 8% = 入门见灶；③门-窗同轴相对：
 * 贯通距离 ≥ 半边长 = 穿堂煞（产 through_hall_sha 且不再产 door_window_aligned，避免双触发），
 * 否则同轴即门窗对泄；④门数 ≥5 = 门多气散。诚实不产：stairs_facing_door（GEN_YANGHOUSEA_043）
 * 需楼梯数据输入（FurnitureKind/FloorPlanRoomType 均无楼梯类型），登记差距不硬凑。
 */
type _HoleRect = { x: number; y: number; width: number; height: number };
function _alignedPair(a: _HoleRect, b: _HoleRect, W: number, H: number): 'through' | 'aligned' | null {
  const acx = a.x + a.width / 2, acy = a.y + a.height / 2;
  const bcx = b.x + b.width / 2, bcy = b.y + b.height / 2;
  const ox = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const oy = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  // 南北同轴：x 投影重叠 ≥50% 窄边，且 y 中心分离超过洞口短边（非同墙）
  if (ox >= 0.5 * Math.min(a.width, b.width) && Math.abs(acy - bcy) > Math.max(a.height, b.height)) {
    return Math.abs(acy - bcy) >= H * 0.5 ? 'through' : 'aligned';
  }
  if (oy >= 0.5 * Math.min(a.height, b.height) && Math.abs(acx - bcx) > Math.max(a.width, b.width)) {
    return Math.abs(acx - bcx) >= W * 0.5 ? 'through' : 'aligned';
  }
  return null;
}
function computeDoorRelationTokens(floorPlan: FloorPlan): string[] {
  const tokens: string[] = [];
  const doors = floorPlan.doors ?? [];
  const windows = floorPlan.windows ?? [];
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  const diag = Math.hypot(W, H);
  // ①斗口煞：两门反向同轴
  outer: for (let i = 0; i < doors.length; i++) {
    for (let j = i + 1; j < doors.length; j++) {
      const a = doors[i], b = doors[j];
      const opp =
        (a.direction === 'north' && b.direction === 'south') ||
        (a.direction === 'south' && b.direction === 'north') ||
        (a.direction === 'east' && b.direction === 'west') ||
        (a.direction === 'west' && b.direction === 'east');
      if (!opp) continue;
      const horiz = a.direction === 'east' || a.direction === 'west';
      const overlap = horiz
        ? Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
        : Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const len = horiz ? Math.min(a.height, b.height) : Math.min(a.width, b.width);
      if (overlap >= len * 0.5) { tokens.push('facing_doors'); break outer; }
    }
  }
  // ④门多气散
  if (doors.length >= 5) tokens.push('too_many_doors');
  // ②③需主门
  const mainDoor = doors.find(d => d.isMain) ?? doors[0];
  if (!mainDoor) return tokens;
  const dcx = mainDoor.x + mainDoor.width / 2;
  const dcy = mainDoor.y + mainDoor.height / 2;
  // ②入门见灶：厨房贴邻或灶家具近门
  const kitchen = floorPlan.rooms.find(r => r.type === 'kitchen');
  if (kitchen) {
    const qx = Math.max(kitchen.x, Math.min(dcx, kitchen.x + kitchen.width));
    const qy = Math.max(kitchen.y, Math.min(dcy, kitchen.y + kitchen.height));
    if (Math.hypot(dcx - qx, dcy - qy) <= diag * 0.06) tokens.push('door_sees_stove');
  }
  if (!tokens.includes('door_sees_stove')) {
    for (const f of floorPlan.furniture ?? []) {
      if (f.kind !== 'stove') continue;
      if (Math.hypot(dcx - (f.x + f.width / 2), dcy - (f.y + f.height / 2)) <= diag * 0.08) {
        tokens.push('door_sees_stove');
        break;
      }
    }
  }
  // ③门-窗同轴：贯通=穿堂煞（互斥优先），否则门窗对泄
  for (const w of windows) {
    const rel = _alignedPair(mainDoor, w, W, H);
    if (rel === 'through') { tokens.push('through_hall_sha'); break; }
  }
  if (!tokens.includes('through_hall_sha')) {
    for (const w of windows) {
      if (_alignedPair(mainDoor, w, W, H) === 'aligned') { tokens.push('door_window_aligned'); break; }
    }
  }
  return tokens;
}

/**
 * B1395：宅形几何 token（从户型矩形判定，developer_note 几何简化）。
 * 坐标约定：屏幕上方=北（B504/B1377 全库约定）→ 前=南=屏幕下方，后=北=上方。
 * ①方正 house_square：房间总面积/外接矩形 ≥0.9；②缺角：九宫角块覆盖率 <50%
 * （西北=左上/东北=右上/西南=左下，重复交叠面积求和不扣除重叠——保守下界）；
 * ③棺材/口袋形：前带宽/后带宽比 ≥1.25 棺材（前宽后窄）、≤0.8 口袋（前窄后宽）；
 * ④坐北朝南：坎宅（MOUNTAIN_TO_GUA）且 facing 午/丙/丁/南。
 */
function computeHouseShapeTokens(floorPlan: FloorPlan, sitting: string, facing: string): string[] {
  const tokens: string[] = [];
  const rooms = floorPlan.rooms ?? [];
  if (rooms.length === 0) return tokens;
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  if (!(W > 0) || !(H > 0)) return tokens;
  const totalArea = rooms.reduce((s, r) => s + r.width * r.height, 0);
  if (totalArea / (W * H) >= 0.9) tokens.push('house_square');
  const bw = W / 3;
  const bh = H / 3;
  const overlapArea = (bx: number, by: number, r: FloorPlanRoom): number => {
    const ox = Math.max(0, Math.min(bx + bw, r.x + r.width) - Math.max(bx, r.x));
    const oy = Math.max(0, Math.min(by + bh, r.y + r.height) - Math.max(by, r.y));
    return ox * oy;
  };
  const corners: Array<[string, number, number]> = [
    ['northwest', 0, 0], ['northeast', 2 * bw, 0], ['southwest', 0, 2 * bh],
  ];
  for (const [name, bx, by] of corners) {
    const blockArea = bw * bh;
    const cov = rooms.reduce((s, r) => s + overlapArea(bx, by, r), 0);
    if (cov < blockArea * 0.5) tokens.push(`missing_${name}`);
  }
  const bandSpan = (y0: number, y1: number): number | undefined => {
    const inBand = rooms.filter(r => { const cy = r.y + r.height / 2; return cy >= y0 && cy < y1; });
    if (inBand.length === 0) return undefined;
    return Math.max(...inBand.map(r => r.x + r.width)) - Math.min(...inBand.map(r => r.x));
  };
  const backSpan = bandSpan(0, H / 3);
  const frontSpan = bandSpan(2 * H / 3, H);
  if (backSpan && frontSpan && backSpan > 0 && frontSpan > 0) {
    const ratio = frontSpan / backSpan;
    if (ratio >= 1.25) tokens.push('coffin_shape_house');
    else if (ratio <= 0.8) tokens.push('pocket_shape_house');
  }
  // B5619 guarded：空串 ⇒ `gua === '坎'` 为假，不产 north_south_house（诚实缺省）
  const gua = MOUNTAIN_TO_GUA[(sitting || '').charAt(0)] ?? '';
  if (gua === '坎' && ['午', '丙', '丁', '南'].includes(facing || '')) tokens.push('north_south_house');
  return tokens;
}

/**
 * B1393：八宅三大要吉凶方位 token（sheng_qi/yan_nian/tian_yi/fu_wei/jue_ming/wu_gui/liu_sha/huo_hai_direction）。
 * 星盘源：bazhaiMap（方向→游星名，真契约）。门落宫以门所在墙方位代（developer_note 简化，
 * 同 B1377 门墙约定），主卧/灶以房间八方位代（同 B1381/1382 口径）；同星多要项去重。
 */
/** 八宅四吉星（门/灶吉方聚合条 B1399） */
const AUSPICIOUS_STARS = ['生气', '延年', '天医', '伏位'];
const BAZHAI_STAR_TOKEN: Record<string, string> = {
  '生气': 'sheng_qi_direction', '延年': 'yan_nian_direction',
  '天医': 'tian_yi_direction', '伏位': 'fu_wei_direction',
  '绝命': 'jue_ming_direction', '五鬼': 'wu_gui_direction',
  '六煞': 'liu_sha_direction', '祸害': 'huo_hai_direction',
};

function computeBazhaiDirTokens(floorPlan: FloorPlan, bazhaiMap: Record<string, string>): string[] {
  const tokens = new Set<string>();
  const mainDoor = (floorPlan.doors ?? []).find(d => d.isMain) ?? (floorPlan.doors ?? [])[0];
  if (mainDoor) {
    const wallDir: Record<string, string> = { north: '正北', south: '正南', east: '正东', west: '正西' };
    const t = BAZHAI_STAR_TOKEN[bazhaiMap[wallDir[mainDoor.direction] ?? ''] ?? ''];
    if (t) tokens.add(t);
  }
  for (const room of floorPlan.rooms) {
    const rt = mapRoomType(room.type);
    if (rt !== 'master_bedroom' && rt !== 'kitchen') continue;
    const dir = room.direction || calculateRoomDirection(room, floorPlan);
    const star = bazhaiMap[dir] ?? '';
    const t = BAZHAI_STAR_TOKEN[star];
    if (t) tokens.add(t);
  }
  // B1399：001 门开吉方（主门落四吉星）、003 灶位吉方（灶落四吉星）
  const doorStar = mainDoor ? (bazhaiMap[{ north: '正北', south: '正南', east: '正东', west: '正西' }[mainDoor.direction] ?? ''] ?? '') : '';
  if (AUSPICIOUS_STARS.includes(doorStar)) tokens.add('door_auspicious_direction');
  for (const room of floorPlan.rooms) {
    if (mapRoomType(room.type) !== 'kitchen') continue;
    const dir = room.direction || calculateRoomDirection(room, floorPlan);
    if (AUSPICIOUS_STARS.includes(bazhaiMap[dir] ?? '')) { tokens.add('stove_auspicious'); break; }
  }
  return [...tokens];
}

/**
 * B1377：门-房间几何关系 token 产出（layout_0_{roomIdx}_{rel}）
 * 屏幕上方=北（全库约定 B504）。门 direction 指所在墙：north=北墙（y≈0）。
 * 判定：矩形距 ≤ tol → 相邻(1)；否则按房间中心是否在门的对面半区：
 * 对面且沿墙向重叠 → 相对(0)；对面不重叠 → 对角(2)；同半区 → 同侧(3)。
 */
function computeDoorRoomLayoutTokens(floorPlan: FloorPlan): string[] {
  const tokens: string[] = [];
  const mainDoor = (floorPlan.doors ?? []).find(d => d.isMain) ?? (floorPlan.doors ?? [])[0];
  if (!mainDoor) return tokens;
  const roomIdx: Record<string, number> = { living: 0, master_bedroom: 1, kitchen: 2, study: 3 };
  const cx = floorPlan.dimensions.width / 2;
  const cy = floorPlan.dimensions.height / 2;
  const dcx = mainDoor.x + mainDoor.width / 2;
  const dcy = mainDoor.y + mainDoor.height / 2;
  const tol = Math.hypot(floorPlan.dimensions.width, floorPlan.dimensions.height) * 0.04;
  for (const room of floorPlan.rooms) {
    const b = roomIdx[room.type];
    if (b === undefined) continue;
    const rx = room.x + room.width / 2;
    const ry = room.y + room.height / 2;
    // 门中心点到房间矩形的最近距离（贴墙判定）
    const qx = Math.max(room.x, Math.min(dcx, room.x + room.width));
    const qy = Math.max(room.y, Math.min(dcy, room.y + room.height));
    const dist = Math.hypot(dcx - qx, dcy - qy);
    let rel: number;
    if (dist <= tol) {
      rel = 1;
    } else {
      // 对面半区：north→ry>cy；south→ry<cy；west→rx>cx；east→rx<cx
      const across =
        mainDoor.direction === 'north' ? ry > cy :
        mainDoor.direction === 'south' ? ry < cy :
        mainDoor.direction === 'west' ? rx > cx : rx < cx;
      const horiz = mainDoor.direction === 'east' || mainDoor.direction === 'west';
      const lateral = horiz ? Math.abs(ry - dcy) : Math.abs(rx - dcx);
      const overlap = horiz ? (room.height / 2 + mainDoor.height / 2) : (room.width / 2 + mainDoor.width / 2);
      rel = across ? (lateral <= overlap ? 0 : 2) : 3;
    }
    tokens.push(`layout_0_${b}_${rel}`);
  }
  return tokens;
}

/**
 * B3905：**不认识的房型不许当客厅**。
 * 旧写法是"查表不到就兜底成 living"：户型识别给出「儿童房 / 衣帽间 / 主卧（中文）」等未登记标签时，
 * 会被当成 `living` —— 于是 `rooms.find(r => mapRoomType(r.type) === 'living')` 可能选中儿童房，
 * 整套"客厅财位/沙发朝向"建议就落在错房间上；同时家具按客厅模板生成。
 * 现在：未登记 ⇒ `null`（调用方按"未知房型"处理并登记到 `unmappedRoomTypes`）。
 */
export const unmappedRoomTypes: string[] = [];

function mapRoomType(type: string): RoomType | null {
  const mapping: Record<string, RoomType> = {
    'bedroom': 'master_bedroom', 'master_bedroom': 'master_bedroom', 'kitchen': 'kitchen', 'bathroom': 'bathroom',
    'living': 'living', 'study': 'study', 'balcony': 'balcony',
    'storage': 'secondary_bedroom', 'dining': 'dining',
  };
  const mapped = mapping[type];
  if (mapped) return mapped;
  if (!unmappedRoomTypes.includes(type)) unmappedRoomTypes.push(type);
  return null;
}

/** B3905：房型是否已登记（供地方面板"未知房型"提示用，纯函数无副作用） */
export function isKnownRoomType(type: string): boolean {
  return ['bedroom', 'master_bedroom', 'kitchen', 'bathroom', 'living', 'study', 'balcony', 'storage', 'dining'].includes(type);
}

function getColorSchemeForRoom(
  roomType: RoomType, favorableElement: string, direction: string
): { wall: string; floor: string; accent: string; hexValues: string[] } {
  // 根据房间功能和命主喜用五行决定配色
  const elementForRoom: Record<RoomType, string> = {
    'master_bedroom': '木',  // 卧室宜温和木气
    'secondary_bedroom': '木',
    'kitchen': '火',         // 厨房属火
    'living': favorableElement,
    'bathroom': '水',        // 卫生间属水
    'study': '水',           // 书房宜静
    'balcony': '木',
    'dining': '土',          // 餐厅属土
  };

  const element = elementForRoom[roomType] || favorableElement;
  const scheme = WUXING_COLORS[element] || WUXING_COLORS['木'];
  return { wall: scheme.wall, floor: scheme.floor, accent: scheme.accent, hexValues: scheme.hex };
}

function getDirectionAdvice(roomType: RoomType, bazhaiStar: string): string {
  const isAuspicious = ['生气', '天医', '延年', '伏位'].includes(bazhaiStar);
  const adviceMap: Record<RoomType, [string, string]> = {
    'master_bedroom': ['主卧位于吉位，利夫妻和合、身体健康', '主卧位于凶位，建议用五行化解物调和气场'],
    'secondary_bedroom': ['次卧位于吉位，利居住者学业事业', '次卧位于凶位，可放置铜器化解'],
    'kitchen': ['厨房位于吉位，但灶位须避开正对水口', '厨房位于凶位反有"以凶制凶"之效，注意灶向'],
    'living': ['客厅位于吉位，有利家人聚气旺运', '客厅位于凶位，建议增强照明和绿植化解'],
    'bathroom': ['卫生间位于吉位浪费好气场，宜放置绿植引气', '卫生间位于凶位为佳，以水泄其凶气'],
    'study': ['书房位于文昌吉位，利学业考试', '书房位于凶位，建议放文昌塔或文竹化解'],
    'balcony': ['阳台位于吉位纳气入宅', '阳台位于凶位，宜悬挂化煞物品'],
    'dining': ['餐厅位于吉位利家人健康', '餐厅位于凶位，建议用暖色灯光调和'],
  };
  const [good, bad] = adviceMap[roomType] || ['吉位', '凶位'];
  return isAuspicious ? good : bad;
}

function generateRecommendations(
  input: ResidentialLayoutInput,
  rooms: Record<string, RoomDesign>,
  furniture: FurnitureItem[],
  palaceStars: Record<number, { mountain: number; facing: number; period: number }>
): string[] {
  const recs: string[] = [];

  // 五黄位警告
  for (let i = 1; i <= 9; i++) {
    if (palaceStars[i]?.facing === 5) {
      recs.push(`五黄煞位(宫${i})：忌动土、忌红色装饰，建议悬挂六帝铜钱化解`);
    }
  }

  // 检查卧室是否在凶位
  for (const [, rd] of Object.entries(rooms)) {
    if ((rd.roomType === 'master_bedroom' || rd.roomType === 'secondary_bedroom') && rd.score < 40) {
      recs.push(`${rd.roomId}(${rd.direction})位于八宅凶位，建议在床头放置铜葫芦或在门上挂五帝钱`);
    }
  }

  recs.push('入户玄关处宜放置鞋柜(高度不超过腰部)，可摆放圆叶绿植引气入宅');
  recs.push('家中镜面避免正对大门、卧室门、床，镜属金水会加速气场流动导致不安');
  recs.push('全屋照明建议3000K-4000K暖白光，卧室2700K暖光助眠');

  if (input.floor && input.floor > 6) {
    recs.push('高层住宅须注意"风煞"，阳台可安装防风帘或种植密叶植物缓冲');
  }

  return recs;
}

function checkConstraintViolation(
  constraint: string, furniture: FurnitureItem,
  design: ResidentialLayoutDesign, input: ResidentialLayoutInput
): boolean {
  // 简化版约束检查
  const room = input.floorPlan.rooms.find(r => r.id === furniture.room);
  if (!room) return false;

  if (constraint.includes('靠实墙') || constraint.includes('靠墙')) {
    const nearWall =
      furniture.position.x <= room.x + 20 ||
      furniture.position.x + furniture.size.length >= room.x + room.width - 20 ||
      furniture.position.y <= room.y + 20 ||
      furniture.position.y + furniture.size.width >= room.y + room.height - 20;
    return !nearWall;
  }

  if (constraint.includes('对正门') || constraint.includes('正对')) {
    // 检查是否对齐门的位置
    for (const door of input.floorPlan.doors) {
      if (door.isMain) {
        const aligned = Math.abs(furniture.position.x + furniture.size.length / 2 - door.x - door.width / 2) < 50;
        if (aligned) return true;
      }
    }
  }

  return false;
}

function isOverlapping(a: FurnitureItem, b: FurnitureItem): boolean {
  return !(
    a.position.x + a.size.length * 100 < b.position.x ||
    b.position.x + b.size.length * 100 < a.position.x ||
    a.position.y + a.size.width * 100 < b.position.y ||
    b.position.y + b.size.width * 100 < a.position.y
  );
}

/** B505 测试专用导出：八宅星抽取（主路径 chart.stars / 真表兜底） */
export function extractBazhaiStarsForTest(
  report: FengshuiReport,
  sitting: string,
  ownerBirthYear: number,
  ownerGender: 'male' | 'female',
): Record<string, string> {
  return extractBazhaiStars(report, sitting, ownerBirthYear, ownerGender);
}
