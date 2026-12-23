/**
 * remedy_placement_engine — 摆件趋吉避凶规划引擎（W4c，纯数据层）
 *
 * 输入：FloorPlan + 八宅游年 + 紫白飞星 + 流年神煞 + 外煞结果 +（门店）shopPositions
 * 输出：PlacementPlan[]（摆件/目的/宫位/坐标/离地高度/朝向/鲁班尺尺寸/依据/条文/禁忌/冲突）
 *
 * 规则优先级：避凶（忌位排除）> 化煞（五黄/二黑/三碧/七赤 + 外煞）> 催吉（财/官/文昌/桃花/丁）
 * 同宫冲突自动降级并尝试替代位；与家具碰撞、门窗对冲（鱼缸忌正对灶、镜忌对门）联动检测。
 */

import type { FloorPlan, FurnitureItem } from './floorplan_models';
import type { BazhaiResult, Direction8, StarName } from './bazhai_residential';
import type { ZibaiResult } from './zibai_overlay';
import type { LiunianShenshaResult } from '../types';
import type { ExternalSha } from './external_sha';
import type { ShopPositionMark } from './shop_position_calc';
import { checkLubanDimension } from './shop_layout_engine';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export type RemedyPurpose =
  | '催财' | '挡煞' | '催文昌' | '催桃花' | '催丁' | '催官' | '化五黄' | '镇宅' | '其他';

export interface PlacementPlan {
  id: string;
  /** 摆件类型（鱼缸/文昌塔/八卦镜…） */
  item: string;
  purpose: RemedyPurpose;
  /** 目标宫位（八方位） */
  targetPalace: Direction8;
  /** 户型像素坐标（与 FloorPlan.dimensions 同系） */
  position: { x: number; y: number };
  /** 离地高度（厘米） */
  heightCm: number;
  /** 朝向说明（可选） */
  facing?: string;
  /** 尺寸（厘米，主尺寸经鲁班尺校验为吉） */
  sizeCm: { width: number; height: number; depth: number };
  /** 鲁班尺校验结果（对主尺寸） */
  luban: { auspicious: boolean; name: string };
  reason: string;
  /** 条文出处 ID */
  citations: string[];
  /** 禁忌位/禁忌事项清单 */
  taboos: string[];
  /** 冲突摆件 */
  conflictsWith: string[];
  /** 避凶/化煞=required，催吉=recommended，降级=optional */
  priority: 'required' | 'recommended' | 'optional';
  /** 同宫冲突或首选位被忌位排除后降级 */
  downgraded?: boolean;
  /** 家具碰撞/门窗对冲等检测提示 */
  warnings: string[];
}

export interface RemedyPlacementInput {
  floorPlan: FloorPlan;
  bazhai?: BazhaiResult | null;
  zibai?: ZibaiResult | null;
  liunian?: LiunianShenshaResult | null;
  externalSha?: ExternalSha[] | null;
  /** 门店九类吉凶方位（可选，门店模式补充财位/曜煞等） */
  shopPositions?: ShopPositionMark[] | null;
  /** 是否住宅（祖先牌位仅住宅生成；缺省 true） */
  residential?: boolean;
}

export interface RemedyPlacementResult {
  plans: PlacementPlan[];
  /** 既有家具的风水警示（镜对门、灶位等） */
  furnitureWarnings: string[];
  summary: string[];
}

// ═══════════════════════════════════════
// 方位工具
// ═══════════════════════════════════════

const DIR8: Direction8[] = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

/** 屏幕角度（Canvas 系，北=-90° 朝上，顺时针） */
const DIR_SCREEN_ANGLES: Record<Direction8, number> = {
  '北': -90, '东北': -45, '东': 0, '东南': 45,
  '南': 90, '西南': 135, '西': 180, '西北': -135,
};

/** 24山 → 八方位 */
const MOUNTAIN_TO_DIR8: Record<string, Direction8> = {
  '壬': '北', '子': '北', '癸': '北',
  '丑': '东北', '艮': '东北', '寅': '东北',
  '甲': '东', '卯': '东', '乙': '东',
  '辰': '东南', '巽': '东南', '巳': '东南',
  '丙': '南', '午': '南', '丁': '南',
  '未': '西南', '坤': '西南', '申': '西南',
  '庚': '西', '酉': '西', '辛': '西',
  '戌': '西北', '乾': '西北', '亥': '西北',
};

/** 方位角（0=北顺时针）→ 八方位 */
export function degreeToDir8(deg: number): Direction8 {
  const d = ((deg % 360) + 360) % 360;
  return DIR8[Math.round(d / 45) % 8];
}

/** 任意方位文本（八方位/带"方"后缀/24山）→ 八方位，解析失败返回 null */
function normalizeDir8(raw: string | undefined | null): Direction8 | null {
  if (!raw) return null;
  const t = raw.replace(/方$/, '').replace(/^正/, '');
  if ((DIR8 as string[]).includes(t)) return t as Direction8;
  if (MOUNTAIN_TO_DIR8[t]) return MOUNTAIN_TO_DIR8[t];
  return null;
}

/** 紫白宫位名 '坎(北)' → 八方位 */
function palaceNameToDir8(palaceName: string): Direction8 | null {
  const m = palaceName.match(/\(([^)]+)\)/);
  return m ? normalizeDir8(m[1]) : null;
}

/** 八方位 → 户型像素坐标（中心向外 38% 半径，考虑整体朝向旋转） */
export function dir8ToXY(plan: FloorPlan, dir: Direction8): { x: number; y: number } {
  const cx = plan.dimensions.width / 2;
  const cy = plan.dimensions.height / 2;
  const ang = ((DIR_SCREEN_ANGLES[dir] + (plan.orientation || 0)) * Math.PI) / 180;
  return {
    x: Math.round(cx + Math.cos(ang) * cx * 0.76),
    y: Math.round(cy + Math.sin(ang) * cy * 0.76),
  };
}

// ═══════════════════════════════════════
// 摆件字典（尺寸均取鲁班尺吉格：财/义/官/本）
// ═══════════════════════════════════════

interface RemedyCatalogEntry {
  item: string;
  purpose: RemedyPurpose;
  /** 主尺寸（cm，用于鲁班尺校验）：取 height */
  sizeCm: { width: number; height: number; depth: number };
  heightCm: number;
  facing?: string;
  taboos: string[];
  conflictsWith: string[];
  citations: string[];
}

const CATALOG: Record<string, RemedyCatalogEntry> = {
  aquarium: {
    item: '鱼缸（六条金鱼）', purpose: '催财',
    sizeCm: { width: 60.5, height: 38, depth: 26 }, // 38→本、60.5→义、26→官
    heightCm: 65, facing: '缸面朝屋内聚气',
    taboos: ['忌五鬼方', '忌太岁/岁破/三煞方', '忌正对灶（水火相冲）', '离地高度不超过 1 米（淋头水）', '宜静不宜动'],
    conflictsWith: ['红色地毯', '铜制貔貅'],
    citations: ['GEN_YZFULL_025', 'dh_lm_006'],
  },
  waterScreen: {
    item: '水影壁', purpose: '挡煞',
    sizeCm: { width: 190, height: 190, depth: 30 }, // 190%43.2=17.2→义
    heightCm: 0, facing: '正对来煞方向',
    taboos: ['仅用于化解路冲/直冲煞', '忌堵塞大门明堂'],
    conflictsWith: [],
    citations: ['terms_form:sha_luchong'],
  },
  moneyTree: {
    item: '招财树', purpose: '催财',
    sizeCm: { width: 45, height: 150, depth: 45 }, // 150%43.2=20.4→义
    heightCm: 0,
    taboos: ['忌凶星方', '忌枯萎不换'],
    conflictsWith: [],
    citations: ['bazhai:生气'],
  },
  citrine: {
    item: '黄水晶球', purpose: '催财',
    sizeCm: { width: 4.3, height: 4.3, depth: 4.3 }, // 4.3→财
    heightCm: 90,
    taboos: ['忌污秽处'],
    conflictsWith: [],
    citations: ['shop_layout:star8'],
  },
  wenchangTower: {
    item: '文昌塔（九层）', purpose: '催文昌',
    sizeCm: { width: 10, height: 39, depth: 10 }, // 39→本
    heightCm: 105, facing: '置书桌左侧（青龙位）',
    taboos: ['忌卫生间相邻', '忌横梁压顶', '桌面上 90-120cm 高度带'],
    conflictsWith: [],
    citations: ['room_luck_map:wenchang', 'shop_layout:star4'],
  },
  coins: {
    item: '六帝铜钱', purpose: '化五黄',
    sizeCm: { width: 38, height: 38, depth: 0.5 }, // 38→本
    heightCm: 0, facing: '门槛下或凶方地面',
    taboos: ['忌悬于卧床正上方'],
    conflictsWith: [],
    citations: ['shop_layout:star5', 'zibai:五黄'],
  },
  gourd: {
    item: '铜葫芦', purpose: '催丁',
    sizeCm: { width: 10, height: 25, depth: 10 }, // 25→官
    heightCm: 120, facing: '口朝病符方吸纳病气',
    taboos: ['忌正对炉灶'],
    conflictsWith: [],
    citations: ['shop_layout:star2'],
  },
  baguaMirror: {
    item: '八卦镜', purpose: '挡煞',
    sizeCm: { width: 17, height: 17, depth: 2 }, // 17→义
    heightCm: 180, facing: '窗外/门外正对煞方',
    taboos: ['只对外不对内', '忌正对邻居门窗', '一宅不超过三面'],
    conflictsWith: [],
    citations: ['external_sha:remedy'],
  },
  pixiu: {
    item: '铜制貔貅', purpose: '催官',
    sizeCm: { width: 20, height: 20, depth: 10 }, // 20→义
    heightCm: 90, facing: '头朝门/窗外咬财',
    taboos: ['忌正对镜子', '忌头朝卧床'],
    conflictsWith: ['鱼缸（六条金鱼）'],
    citations: ['shop_layout:star6'],
  },
  ancestorTablet: {
    item: '祖先牌位', purpose: '镇宅',
    sizeCm: { width: 30, height: 155, depth: 25 }, // 155%43.2=25.4→官
    heightCm: 155, facing: '坐吉向吉、背靠实墙',
    taboos: ['高度须过肩（≥150cm）', '忌横梁压顶', '忌与厕所/厨房相邻', '忌背窗而立'],
    conflictsWith: [],
    citations: ['bazhai:伏位'],
  },
  redCarpet: {
    item: '红色地毯', purpose: '其他',
    sizeCm: { width: 90, height: 90, depth: 1 }, // 90%43.2=3.6→财
    heightCm: 0, facing: '铺三碧是非方以火泄木',
    taboos: ['忌铺于水景旁（水火相冲）'],
    conflictsWith: ['鱼缸（六条金鱼）'],
    citations: ['shop_layout:star3'],
  },
  vase: {
    item: '清水花瓶', purpose: '其他',
    sizeCm: { width: 15, height: 26, depth: 15 }, // 26→官
    heightCm: 80, facing: '化七赤破军之金',
    taboos: ['水须常换保持清澈'],
    conflictsWith: [],
    citations: ['shop_layout:star7'],
  },
  peachPot: {
    item: '桃花盆栽', purpose: '催桃花',
    sizeCm: { width: 30, height: 45, depth: 30 }, // 45%43.2=1.8→财
    heightCm: 0,
    taboos: ['已婚者慎用', '忌置卧室床头'],
    conflictsWith: [],
    citations: ['shop_layout:star9'],
  },
};

// ═══════════════════════════════════════
// 主入口
// ═══════════════════════════════════════

export function planRemedyPlacements(input: RemedyPlacementInput): RemedyPlacementResult {
  const { floorPlan, bazhai, zibai, liunian, externalSha, shopPositions } = input;
  const residential = input.residential !== false;

  // ── 1. 方位情报汇总 ──
  const bazhaiByDir = new Map<Direction8, { starName: StarName; isAuspicious: boolean }>();
  for (const p of bazhai?.positions ?? []) {
    bazhaiByDir.set(p.direction, { starName: p.starName, isAuspicious: p.isAuspicious });
  }
  const dirOfStar = (star: StarName): Direction8 | null => {
    for (const [dir, info] of bazhaiByDir) if (info.starName === star) return dir;
    return null;
  };

  /** 紫白流年星 n 飞临的八方位 */
  const zibaiStarDir = (n: number): Direction8 | null => {
    for (const p of zibai?.palaces ?? []) {
      if (p.yearStar === n) {
        const d = palaceNameToDir8(p.palaceName);
        if (d) return d;
      }
    }
    return null;
  };

  // 流年凶方集合（太岁/岁破/三煞/五黄）：动象摆件（鱼缸等）须避开
  const liunianXiong = new Set<Direction8>();
  const addXiong = (raw: string | undefined) => {
    const d = normalizeDir8(raw);
    if (d) liunianXiong.add(d);
  };
  addXiong(liunian?.taisui?.mountain);
  addXiong(liunian?.suipo?.mountain);
  addXiong(liunian?.wuhuang?.direction);
  for (const m of liunian?.sansha?.mountains ?? []) addXiong(m);

  // 八宅大凶方（五鬼/绝命）：水动类与吉庆类均排除
  const bazhaiXiong = new Set<Direction8>();
  for (const [dir, info] of bazhaiByDir) {
    if (info.starName === '五鬼' || info.starName === '绝命') bazhaiXiong.add(dir);
  }

  const plans: PlacementPlan[] = [];
  const summary: string[] = [];
  let seq = 0;

  const makePlan = (
    entry: RemedyCatalogEntry,
    dir: Direction8,
    reason: string,
    priority: PlacementPlan['priority'],
    extra?: Partial<PlacementPlan>,
  ): PlacementPlan => ({
    id: `rp_${++seq}`,
    item: entry.item,
    purpose: entry.purpose,
    targetPalace: dir,
    position: dir8ToXY(floorPlan, dir),
    heightCm: entry.heightCm,
    facing: entry.facing,
    sizeCm: entry.sizeCm,
    luban: checkLubanDimension(entry.sizeCm.height),
    reason,
    citations: [...entry.citations],
    taboos: [...entry.taboos],
    conflictsWith: [...entry.conflictsWith],
    priority,
    warnings: [],
    ...extra,
  });

  /** 从候选方位中挑首个未被禁的；返回选中方位与是否降级 */
  const pickDir = (
    candidates: Array<Direction8 | null>,
    forbidden: Set<Direction8>,
  ): { dir: Direction8; downgraded: boolean } | null => {
    const seen = new Set<Direction8>();
    let idx = 0;
    for (const c of candidates) {
      if (!c || seen.has(c)) continue;
      seen.add(c);
      if (!forbidden.has(c)) return { dir: c, downgraded: idx > 0 };
      idx++;
    }
    return null;
  };

  // ── 2. 化煞（required）──

  // 2a 五黄位必给化解（流年神煞优先，缺失时取紫白流年星5）
  const wuhuangDir = normalizeDir8(liunian?.wuhuang?.direction) ?? zibaiStarDir(5);
  if (wuhuangDir) {
    plans.push(makePlan(
      CATALOG.coins, wuhuangDir,
      `流年五黄煞飞临${wuhuangDir}方，六帝铜钱以金泄土化煞，忌动土忌红色`,
      'required',
    ));
    summary.push(`五黄在${wuhuangDir}：六帝铜钱化解`);
  }

  // 2b 二黑病符 → 铜葫芦（化煞用法，purpose 保持催丁/健康语义之外单独说明）
  const erheiDir = zibaiStarDir(2);
  if (erheiDir) {
    plans.push(makePlan(
      { ...CATALOG.gourd, purpose: '其他' }, erheiDir,
      `流年二黑病符飞临${erheiDir}方，铜葫芦以金泄土、吸纳病气`,
      'required',
    ));
  }

  // 2c 三碧是非 → 红地毯（以火泄木）
  const sanbiDir = zibaiStarDir(3);
  if (sanbiDir) {
    plans.push(makePlan(
      CATALOG.redCarpet, sanbiDir,
      `流年三碧禄存（是非星）飞临${sanbiDir}方，红色地毯以火泄木`,
      'required',
    ));
  }

  // 2d 七赤破军 → 清水花瓶（以水泄金）
  const qichiDir = zibaiStarDir(7);
  if (qichiDir) {
    plans.push(makePlan(
      CATALOG.vase, qichiDir,
      `流年七赤破军飞临${qichiDir}方，清水花瓶以水泄金`,
      'required',
    ));
  }

  // 2e 外煞 → 八卦镜（只对外）/ 路冲 → 水影壁
  for (const sha of externalSha ?? []) {
    const dir = degreeToDir8(sha.direction);
    if (sha.type === 'road_rush' || sha.name.includes('路冲')) {
      plans.push(makePlan(
        CATALOG.waterScreen, dir,
        `${dir}方${sha.name}（${sha.severity}），以水影壁/植栽阻缓冲煞`,
        'required',
        { citations: ['terms_form:sha_luchong', `external_sha:${sha.type}`] },
      ));
    } else {
      plans.push(makePlan(
        CATALOG.baguaMirror, dir,
        `${dir}方${sha.name}（${sha.severity}），八卦镜悬窗外正对煞方反射，切忌对内`,
        'required',
        { citations: [`external_sha:${sha.type}`] },
      ));
    }
    summary.push(`${dir}方${sha.name}：${sha.remedy || '八卦镜化解'}`);
  }

  // ── 3. 催吉（recommended）──

  // 3a 催财：鱼缸落生气/财位（避五鬼绝命 + 流年凶方；条文：正北最佳、正南正西不宜）
  const shopWealthDir = normalizeDir8(
    shopPositions?.find(m => m.kind === 'wealth')?.direction,
  );
  const aquariumForbidden = new Set<Direction8>([...bazhaiXiong, ...liunianXiong, '南', '西']);
  const aquariumPick = pickDir(
    [shopWealthDir, dirOfStar('生气'), '北', dirOfStar('天医'), dirOfStar('延年')],
    aquariumForbidden,
  );
  if (aquariumPick) {
    plans.push(makePlan(
      CATALOG.aquarium, aquariumPick.dir,
      aquariumPick.dir === '北'
        ? '鱼缸置正北（坎水本位）最佳，六条金鱼金生水催动财气'
        : `鱼缸置${aquariumPick.dir}方（生气/吉星方），水聚财气`,
      aquariumPick.downgraded ? 'optional' : 'recommended',
      aquariumPick.downgraded ? { downgraded: true } : undefined,
    ));
  } else {
    // 首选位全被忌位排除 → 静态催财物替代
    const treeDir = pickDir([dirOfStar('生气'), dirOfStar('延年'), dirOfStar('天医')], bazhaiXiong);
    if (treeDir) {
      plans.push(makePlan(
        CATALOG.moneyTree, treeDir.dir,
        `水动类摆件方位均犯忌，改以招财树静态催财于${treeDir.dir}方`,
        'optional', { downgraded: true },
      ));
    }
  }

  // 3b 八白正财 → 黄水晶
  const babaiDir = zibaiStarDir(8);
  if (babaiDir && !bazhaiXiong.has(babaiDir)) {
    plans.push(makePlan(
      CATALOG.citrine, babaiDir,
      `流年八白左辅财星飞临${babaiDir}方，黄水晶球土性生旺正财`,
      'recommended',
    ));
  }

  // 3c 催文昌：文昌塔落四绿方（紫白流年四绿优先，缺失回退巽宫本位东南）
  const wenchangDir = zibaiStarDir(4)
    ?? normalizeDir8(shopPositions?.find(m => m.kind === 'wenchang')?.direction)
    ?? '东南';
  plans.push(makePlan(
    CATALOG.wenchangTower, wenchangDir,
    `四绿文昌星在${wenchangDir}方，文昌塔置书桌左侧催益学业功名`,
    'recommended',
  ));

  // 3d 催官：六白官星 → 铜制貔貅
  const liubaiDir = zibaiStarDir(6);
  if (liubaiDir && !bazhaiXiong.has(liubaiDir)) {
    plans.push(makePlan(
      CATALOG.pixiu, liubaiDir,
      `流年六白武曲官星飞临${liubaiDir}方，铜貔貅头朝外催官咬财`,
      'recommended',
    ));
  }

  // 3e 催桃花：九紫喜庆方（或流年桃花位）
  const taohuaDir = zibaiStarDir(9) ?? normalizeDir8(liunian?.taohua?.mountain);
  if (taohuaDir && !bazhaiXiong.has(taohuaDir)) {
    plans.push(makePlan(
      CATALOG.peachPot, taohuaDir,
      `九紫右弼喜庆星在${taohuaDir}方，桃花盆栽催动姻缘人缘`,
      'recommended',
    ));
  }

  // 3f 催丁/健康：天医方 → 铜葫芦
  const tianyiDir = dirOfStar('天医');
  if (tianyiDir) {
    plans.push(makePlan(
      CATALOG.gourd, tianyiDir,
      `天医巨门星在${tianyiDir}方，铜葫芦纳气护健康、旺人丁`,
      'recommended',
    ));
  }

  // 3g 镇宅：祖先牌位（仅住宅）——伏位或坐山方，坐吉向吉
  if (residential) {
    const fuweiDir = dirOfStar('伏位') ?? dirOfStar('延年');
    if (fuweiDir) {
      plans.push(makePlan(
        CATALOG.ancestorTablet, fuweiDir,
        `祖先牌位安于${fuweiDir}方（伏位稳定之地），坐吉向吉、背靠实墙、高度过肩`,
        'recommended',
      ));
    }
  }

  // ── 4. 同宫冲突降级 ──
  resolvePalaceConflicts(plans, floorPlan);

  // ── 5. 家具碰撞 + 门窗对冲联动 ──
  const furnitureWarnings = applyFurnitureInteraction(plans, floorPlan);

  return { plans, furnitureWarnings, summary };
}

// ═══════════════════════════════════════
// 冲突与联动
// ═══════════════════════════════════════

/** 同宫冲突：后序（低优先级）方冲突摆件降级为 optional，并尝试位移到相邻宫位 */
function resolvePalaceConflicts(plans: PlacementPlan[], floorPlan: FloorPlan): void {
  const rank: Record<PlacementPlan['priority'], number> = { required: 0, recommended: 1, optional: 2 };
  for (let i = 0; i < plans.length; i++) {
    for (let j = i + 1; j < plans.length; j++) {
      const a = plans[i];
      const b = plans[j];
      if (a.targetPalace !== b.targetPalace) continue;
      const conflict = a.conflictsWith.includes(b.item) || b.conflictsWith.includes(a.item);
      if (!conflict) continue;
      // 降级低优先级一方（同级降后者）
      const loser = rank[b.priority] >= rank[a.priority] ? b : a;
      const winner = loser === b ? a : b;
      loser.downgraded = true;
      loser.priority = 'optional';
      loser.warnings.push(`与同宫「${winner.item}」五行相冲，已降级`);
      // 替代位：顺时针相邻宫位（不与现有同类方案重复）
      const idx = DIR8.indexOf(loser.targetPalace);
      const alt = DIR8[(idx + 1) % 8];
      if (!plans.some(p => p !== loser && p.targetPalace === alt && p.item === loser.item)) {
        loser.targetPalace = alt;
        loser.position = dir8ToXY(floorPlan, alt);
        loser.reason += `（原${DIR8[idx]}宫与${winner.item}相冲，移至${alt}替代位）`;
      }
    }
  }
}

/** 家具碰撞位移 + 鱼缸忌正对灶 + 镜忌对门（既有家具警示） */
function applyFurnitureInteraction(plans: PlacementPlan[], floorPlan: FloorPlan): string[] {
  const warnings: string[] = [];
  const furniture = floorPlan.furniture ?? [];
  const FOOT = 30; // 摆件近似占位（像素）

  const overlaps = (x: number, y: number, f: FurnitureItem): boolean =>
    x + FOOT / 2 > f.x && x - FOOT / 2 < f.x + f.width &&
    y + FOOT / 2 > f.y && y - FOOT / 2 < f.y + f.height;

  const cx = floorPlan.dimensions.width / 2;
  const cy = floorPlan.dimensions.height / 2;

  for (const plan of plans) {
    // 4a 碰撞：向宅心方向退让至家具边缘外
    for (const f of furniture) {
      if (!overlaps(plan.position.x, plan.position.y, f)) continue;
      const dx = cx - plan.position.x;
      const dy = cy - plan.position.y;
      const len = Math.hypot(dx, dy) || 1;
      const step = Math.max(f.width, f.height) / 2 + FOOT;
      plan.position = {
        x: Math.round(plan.position.x + (dx / len) * step),
        y: Math.round(plan.position.y + (dy / len) * step),
      };
      plan.warnings.push(`原建议位与家具「${f.label ?? f.kind}」重叠，已向宅心退让`);
    }
    // 4b 鱼缸忌正对灶：与灶直线距离过近即警示
    if (plan.item.startsWith('鱼缸')) {
      for (const f of furniture) {
        if (f.kind !== 'stove') continue;
        const fx = f.x + f.width / 2;
        const fy = f.y + f.height / 2;
        const d = Math.hypot(fx - plan.position.x, fy - plan.position.y);
        if (d < Math.max(floorPlan.dimensions.width, floorPlan.dimensions.height) * 0.3) {
          plan.warnings.push('鱼缸距灶过近，水火相冲，建议错开视线直对');
        }
      }
    }
    // 4c 门口对冲：建议位落在大门正前通道内即警示
    for (const door of floorPlan.doors ?? []) {
      if (!door.isMain) continue;
      const dx0 = door.x + door.width / 2;
      const dy0 = door.y + door.height / 2;
      const alongX = door.direction === 'north' || door.direction === 'south';
      const lateral = alongX ? Math.abs(plan.position.x - dx0) : Math.abs(plan.position.y - dy0);
      const frontal = alongX ? Math.abs(plan.position.y - dy0) : Math.abs(plan.position.x - dx0);
      if (lateral < Math.max(door.width, door.height) && frontal < Math.min(cx, cy) * 0.6) {
        plan.warnings.push('建议位处于大门冲线上，宜左右错开半步');
      }
    }
  }

  // 4d 既有镜子对门警示
  for (const f of furniture) {
    if (f.kind !== 'mirror') continue;
    for (const door of floorPlan.doors ?? []) {
      const fx = f.x + f.width / 2;
      const fy = f.y + f.height / 2;
      const dx0 = door.x + door.width / 2;
      const dy0 = door.y + door.height / 2;
      const alongX = door.direction === 'north' || door.direction === 'south';
      const lateral = alongX ? Math.abs(fx - dx0) : Math.abs(fy - dy0);
      if (lateral < Math.max(door.width, door.height)) {
        warnings.push(`镜子「${f.label ?? '镜'}」正对${door.isMain ? '大门' : '房门'}，反射门气，宜移位或遮挡`);
      }
    }
  }

  return warnings;
}
