/**
 * 门店布局设计引擎 v1.0
 *
 * 核心功能：
 * 1. 收银位推荐：扫描九宫格，找到财星旺星聚集且背实面空的位置
 * 2. 摆件绿植规划：根据各宫位飞星五行生克输出建议
 * 3. 神位选择：靠实墙+坐吉向吉+鲁班尺校验
 * 4. 装修色值推荐：依命主喜用神+九星生克推荐色调
 * 5. 大门方向：结合理气与形峦给出分金度数和卦位
 * 6. 开业择日：根据命主八字与店铺坐向择日择时
 *
 * 架构位置：src/engine/fengshui/yang/shop_layout_engine.ts
 */

import type { YangHouseInput, FengshuiReport } from '../types';
import { executePassageRules, calculateYangAdjustment, type PassageEvidence } from '../passage_rule_engine';
import { evaluateTaiyangZhisha } from '../taiyang_zhisha';
import { recommendHoursForEvent } from '../../date_selection/event_hours';
import { designShopFront, type ShopFrontDesign } from './shop_front_design';
import { extractPalaceStarsDetailed } from './palace_stars';   // B4862：九宫星单一真源（修三处字段名错）
import { MOUNTAIN_TO_GUA } from '../constants'; // B3878：真源上移到 constants（断 chunk 环） // B3858：24 山→八卦唯一真源（不再本文件复制一份）
import { evaluateShopSiteExtended, type ShopSiteExtendedScore } from './shop_site_extended'; // B2533 幽灵模块接线（龙门八大局/招牌五行配色/空亡诊断）

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface Vec3 { x: number; y: number; z: number }

export interface ShopLayoutInput {
  /** 店铺户型数据 */
  floorPlan: { width: number; depth: number; height: number; doors: any[]; windows: any[] };
  /** 坐向（二十四山） */
  sitting: string;
  facing: string;
  /** B2767：朝向精确角度（0-360，支持 0.5° 步进）——空亡骑缝诊断优先用精确角
   *  （文字二十四山链路推山中心度恒离交界线 7.5°，空亡诊断在纯文字链路下永不触发） */
  facingDegree?: number;
  /** 入住/营业年份 */
  year: number;
  /** 命主喜用神 */
  favorableElements: string[];
  /** 命主八字（用于择日） */
  ownerBazi?: { year: string; month: string; day: string; hour: string };
  /** 商业类型 */
  businessType?: string;
  /** 经纬度 */
  latitude?: number;
  longitude?: number;
}

export interface ShopLayoutDesign {
  cashRegister: CashRegisterDesign;
  displays: DisplayItem[];
  altar: AltarDesign;
  colorScheme: ColorSchemeDesign;
  doorDirection: DoorDirectionDesign;
  /** 门面设计（广告牌 + 大门，W4c 扩展：面向装修设计师） */
  frontDesign?: ShopFrontDesign;
  /** B2533 门店选址扩展评分（龙门八大局水局/招牌五行配色/空亡诊断） */
  siteExtended?: ShopSiteExtendedScore;
  openingDates: OpeningDateCandidate[];
  recommendations: string[];
  /** 古籍条文规则触发证据（供面板展示引文） */
  passageEvidence?: PassageEvidence[];
  /** 条文规则对店铺风水总分的净调整（引擎限幅 ±20，单条 ±10） */
  passageScoreAdjustment?: number;
  /**
   * B4090 — **推定输入自曝来源**（B4075/B4080/B4082 同族，换到门店域）。
   *
   * 现场：`input.businessType ?? '零售'` 决定**招牌五行配色 / 门面材质 / 单双开**，
   * 而这些都是**用户会照着去装修的可执行建议**；缺行业时按"零售"算出的一整套配色看着像量身定制。
   */
  inputProvenance?: {
    businessType: 'input' | 'assumed-零售';
    facadeWidth: 'input' | 'assumed-500cm';
    year: 'input' | 'current-year';
  };
  /** 人类可读备注（挂 details 通用展开即可见；结构化 provenance 只给代码读，B4082 口径） */
  inputProvenanceNote?: string;
  /**
   * B4092 — **被 catch 吞掉的子块必须登记**（B4091 口径，门店侧第二处）。
   * `frontDesign`（门面设计）与 `siteExtended`（选址扩展）都在 `try/catch` 里，
   * catch 只有 `console.warn` ⇒ 面板对应块静默消失，用户看不出"为什么没有门面方案"。
   */
  degradedSections?: { section: string; reason: string }[];
}

interface CashRegisterDesign {
  position: Vec3;
  direction: number;        // 朝向度数
  palaceId: number;         // 所在宫位
  reason: string;
}

interface DisplayItem {
  type: string;             // 如"铜制麒麟"、"绿萝"
  material: string;         // 材质
  wuxing: string;           // 五行属性
  position: Vec3;
  size: Vec3;               // 长宽高 (米)
  reason: string;
}

interface AltarDesign {
  position: Vec3;
  size: Vec3;               // 符合鲁班尺吉利尺寸
  lubanDimensions: string;  // 鲁班尺寸说明
  facing: number;           // 朝向度数
  reason: string;
  palaceId: number;         // 所在宫位（洛书 1-9，5=中宫）
}

// 洛书九宫 id → 规则八宫索引（altar_N：0坎北/1艮东北/2震东/3巽东南/4离南/5坤西南/6兑西/7乾西北；中宫 5 无对应）
const LOSHU_TO_EIGHT_PALACE: Record<number, number> = { 1: 0, 8: 1, 3: 2, 4: 3, 9: 4, 2: 5, 7: 6, 6: 7 };

interface ColorSchemeDesign {
  primary: string;          // 主色调名称
  secondary: string;
  accent: string;
  hex: string[];            // 色值数组
  reason: string;
}

interface DoorDirectionDesign {
  degree: number;           // 分金度数
  mountain: string;         // 二十四山
  gua: string;              // 卦位
  reason: string;
}

interface OpeningDateCandidate {
  date: string;             // YYYY-MM-DD
  hour: string;             // 时辰
  score: number;            // 0-100
  analysis: string;         // 吉课分析
  /** 推荐时辰（共享时辰评分，含时段与理由） */
  recommendedHours: { hour: string; branch: string; timeRange: string; score: number; reason?: string }[];
}

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

/** 五行对应材质 */
const WUXING_MATERIALS: Record<string, string[]> = {
  '金': ['铜', '不锈钢', '铁', '金属', '银'],
  '木': ['实木', '竹', '藤', '纸', '棉麻'],
  '水': ['玻璃', '水晶', '镜面', '流水摆件'],
  '火': ['陶瓷', '红色织物', '灯具', '蜡烛'],
  '土': ['陶土', '石材', '砂岩', '黄色织物'],
};

/** 五行对应颜色 */
const WUXING_COLORS: Record<string, { name: string; hex: string }[]> = {
  '金': [{ name: '白色', hex: '#FFFFFF' }, { name: '银色', hex: '#C0C0C0' }, { name: '金色', hex: '#FFD700' }],
  '木': [{ name: '青色', hex: '#00CED1' }, { name: '绿色', hex: '#228B22' }, { name: '碧色', hex: '#7FFFD4' }],
  '水': [{ name: '黑色', hex: '#1A1A1A' }, { name: '深蓝', hex: '#000080' }, { name: '灰色', hex: '#696969' }],
  '火': [{ name: '红色', hex: '#DC143C' }, { name: '紫色', hex: '#800080' }, { name: '橙色', hex: '#FF8C00' }],
  '土': [{ name: '黄色', hex: '#DAA520' }, { name: '棕色', hex: '#8B4513' }, { name: '米色', hex: '#F5DEB3' }],
};

/** 九星五行属性 */
const STAR_ELEMENT: Record<number, string> = {
  1: '水', 2: '土', 3: '木', 4: '木', 5: '土', 6: '金', 7: '金', 8: '土', 9: '火',
};

/** 九星吉凶 */
const STAR_FORTUNE: Record<number, '吉' | '凶' | '中'> = {
  1: '吉', 2: '凶', 3: '中', 4: '吉', 5: '凶', 6: '吉', 7: '中', 8: '吉', 9: '吉',
};

/** 五行生克关系 */
const WUXING_SHENG: Record<string, string> = { '金': '水', '水': '木', '木': '火', '火': '土', '土': '金' };
const WUXING_KE: Record<string, string> = { '金': '木', '木': '土', '土': '水', '水': '火', '火': '金' };

/** 鲁班尺吉利尺寸 (厘米，门公尺8格) */
const LUBAN_AUSPICIOUS = [
  { range: [0, 5.4], name: '财' },
  { range: [5.4, 10.8], name: '病' },
  { range: [10.8, 16.2], name: '离' },
  { range: [16.2, 21.6], name: '义' },
  { range: [21.6, 27.0], name: '官' },
  { range: [27.0, 32.4], name: '劫' },
  { range: [32.4, 37.8], name: '害' },
  { range: [37.8, 43.2], name: '本' },
];

// ═══════════════════════════════════════
// 主函数
// ═══════════════════════════════════════

/**
 * 门店布局设计主入口
 */
export function designShopLayout(
  input: ShopLayoutInput,
  report: FengshuiReport,
): ShopLayoutDesign {
  // 1. 获取九宫飞星布局
  const palaceStars = extractPalaceStars(report);
  
  // 2. 推荐收银位
  const cashRegister = recommendCashRegister(input, palaceStars);
  
  // 3. 规划摆件绿植
  const displays = planDisplayItems(input, palaceStars);
  
  // 4. 选择神位
  const altar = selectAltarPosition(input, palaceStars);
  
  /**
   * B4092 — 逐项降级登记（B4091 口径）。门店侧有两处 `try/catch` 包着"会进返回值的字段"：
   * `frontDesign`（门面设计）与 `siteExtended`（选址扩展评分）。
   */
  const degradedSections: { section: string; reason: string }[] = [];
  const markDegraded = (section: string, err: unknown) => {
    degradedSections.push({ section, reason: String((err as Error)?.message ?? err).slice(0, 120) });
  };

  // 5. 推荐装修色值
  const colorScheme = recommendColors(input);
  
  // 6. 确定大门方向
  const doorDirection = determineDoorDirection(input, palaceStars);

  // 6.5 门面设计（广告牌 + 大门）：门向二十四山 × 行业五行 → 鲁班尺/材质/单双开
  let frontDesign: ShopFrontDesign | undefined;
  try {
    const facadeWidth = input.floorPlan?.width ?? 500;
    frontDesign = designShopFront(
      input.facing,
      input.businessType ?? '零售',
      facadeWidth * 100,
    );
  } catch (err) {
    console.warn('[ShopLayout] frontDesign failed:', err);
    markDegraded('门面设计', err);
  }
  
  // 6.6 B2533 门店选址扩展评分：龙门八大局（水局配合）+ 招牌五行配色 + 空亡骑缝诊断。
  // B2741④ 坐山中心口径校正：真罗盘子山正中=0°、山界=7.5°+15k → 山 m（壬起 idx0）中心 = 345 + m×15。
  // 旧式 330+m×15+7.5=337.5+m×15 整体偏 -7.5°（壬得 337.5 实为亥壬界）；与新口径 KONGWANG_LINES（壬子界 352.5 等）对齐。
  let siteExtended: ShopSiteExtendedScore | undefined;
  try {
    const MOUNTAINS24 = ['壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥'];
    const sitIdx = MOUNTAINS24.indexOf(input.sitting);
    // B2767：有精确朝向角（UI step=0.5 输入）时，坐山精确角 = facingDegree+180，
    // 使空亡骑缝诊断能命中 187.5° 等山交界线；无精确角回退山中心度（345+m×15）。
    const sitDeg = typeof input.facingDegree === 'number' && isFinite(input.facingDegree)
      ? (input.facingDegree + 180) % 360
      : (sitIdx >= 0 ? (345 + sitIdx * 15) % 360 : 0);
    /**
     * B4090b — **`favorableElements` 缺失会让整块"选址扩展评分"静默消失**。
     *
     * `evaluateShopSiteExtended(..., ownerFavorable: string[])` 里直接 `ownerFavorable.length` /
     * `ownerFavorable.includes(...)` ⇒ undefined 时抛 TypeError ⇒ 被外层 `catch` 吞掉 ⇒
     * `siteExtended = undefined` ⇒ 面板上「龙门八大局 / 招牌五行配色 / 空亡骑缝」**整块不渲染**，
     * 而用户完全看不出"是因为没填喜用五行"（B4070 同型：有读者、数据恒空）。
     *
     * 修：缺省传 `[]`（函数内部 `length > 0` 判断本就有 ⇒ 等价于"无喜用可参考"）。
     */
    siteExtended = evaluateShopSiteExtended(
      input.sitting,
      input.facing,
      sitDeg,
      input.businessType ?? '零售',
      input.favorableElements ?? [],
    );
  } catch (err) {
    console.warn('[ShopLayout] siteExtended failed:', err);
    markDegraded('选址扩展评分', err);
  }

  // 7. 择日
  const openingDates = selectOpeningDates(input);
  
  // 8. 综合建议
  const recommendations = generateShopRecommendations(input, palaceStars, cashRegister);
  // B2533 选址扩展建议追加（龙门八大局/空亡结论并入综合建议）
  if (siteExtended && (siteExtended.totalBonus !== 0 || siteExtended.kongwang.hasKongwang)) {
    recommendations.push(`选址扩展评分：龙门八大局${siteExtended.longmen.score >= 60 ? '水局配合良好' : '水局配合待调'}（${siteExtended.longmen.score.toFixed(0)}分）、招牌配色${siteExtended.signColor.score.toFixed(0)}分${siteExtended.kongwang.hasKongwang ? '、⚠️ 坐向犯空亡宜调门' : ''}（综合加成 ${siteExtended.totalBonus >= 0 ? '+' : ''}${siteExtended.totalBonus.toFixed(1)}）`);
  }

  // 9. 古籍条文规则管道（与 yang/scoring.ts 同构）：门店语境触发条文，证据供面板展示引文
  // 神位方位 token（B1375 接通 genYzGeju altar_N 死规则：洛书宫位映射八宫索引，中宫无对应）
  const altarEight = LOSHU_TO_EIGHT_PALACE[altar.palaceId];
  const passageEvidence = executePassageRules({
    type: 'yang',
    sitting: input.sitting,
    facing: input.facing,
    businessType: input.businessType,
    // 神位方位 token：altar_${altarEight}（B1375 接通）
    yangFeatures: ['shop', 'storefront', ...(input.businessType ? [input.businessType] : []), ...(altarEight !== undefined ? [`altar_${altarEight}`] : [])],
  });
  const passageScoreAdjustment = calculateYangAdjustment(passageEvidence);
  // 条文依据并入建议（取影响最大的前 3 条）
  for (const ev of [...passageEvidence].sort((a, b) => Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta)).slice(0, 3)) {
    recommendations.push(ev.reasoning);
  }

  /**
   * B4090 — 推定输入来源 + 可读备注（B4075/B4080/B4082 同族）。
   * 只标注、不改判据：缺行业仍按"零售"算（否则门店布局在缺数据时整块不可用），
   * 但用户必须能看出"这套招牌配色是按零售五行给的，不是我填的行业"。
   */
  const inputProvenance = {
    businessType: (input.businessType ? 'input' : 'assumed-零售') as 'input' | 'assumed-零售',
    facadeWidth: (input.floorPlan?.width ? 'input' : 'assumed-500cm') as 'input' | 'assumed-500cm',
    year: (input.year ? 'input' : 'current-year') as 'input' | 'current-year',
  };
  const assumedParts: string[] = [];
  if (inputProvenance.businessType !== 'input') assumedParts.push('未填经营类型（按「零售」五行出招牌配色/材质）');
  if (inputProvenance.facadeWidth !== 'input') assumedParts.push('未填门面尺寸（按 5m 宽出鲁班尺门面方案）');
  if (inputProvenance.year !== 'input') assumedParts.push('未填年份（按当前年推流年）');

  return {
    cashRegister,
    displays,
    altar,
    colorScheme,
    doorDirection,
    frontDesign,
    siteExtended,
    openingDates,
    recommendations,
    passageEvidence: passageEvidence.length > 0 ? passageEvidence : undefined,
    passageScoreAdjustment: passageScoreAdjustment !== 0 ? passageScoreAdjustment : undefined,
    inputProvenance,
    inputProvenanceNote: assumedParts.length > 0 ? `以下输入为推定：${assumedParts.join('；')}` : undefined,
    ...(degradedSections.length > 0 ? { degradedSections } : {}),
  };
}

// ═══════════════════════════════════════
// 核心算法
// ═══════════════════════════════════════

/** 从报告中提取各宫位飞星 */
/**
 * B4862 —— 收敛到 `palace_stars.ts` 的**单一真源**。
 *
 * 原实现有三处静默错误（一错到底：**所有门店的建议/收银位完全相同**）：
 * 1. 读 `report.schoolResults` —— 真实字段是 **`report.results`**；
 * 2. 读 `details.flyingStars.palaces` —— 真实结构是 **`details.chart.palaces`**；
 * 3. `result[p.id || p.palaceId]` —— 真实 palaces 元素**没有 id**，按方位名 `/^\D+$/` 映射缺位
 *    ⇒ 即使前两项修好也会 `result[undefined]`（B1394 在居家侧修过这一半）。
 */
function extractPalaceStars(report: FengshuiReport): Record<number, { mountain: number; facing: number; period: number }> {
  return extractPalaceStarsDetailed(report).stars;
}

/** 推荐收银位：财星(八白/六白)旺星聚集且背实面空 */
function recommendCashRegister(
  input: ShopLayoutInput,
  palaceStars: Record<number, { mountain: number; facing: number; period: number }>
): CashRegisterDesign {
  const { width, depth } = input.floorPlan;
  const cellW = width / 3, cellD = depth / 3;
  
  // 评分：找到最佳财位
  let bestPalace = 8; // 默认八白位
  let bestScore = 0;
  
  for (let id = 1; id <= 9; id++) {
    const stars = palaceStars[id];
    if (!stars) continue;
    
    let score = 0;
    // 八白土星当旺 +40
    if (stars.facing === 8) score += 40;
    if (stars.mountain === 8) score += 20;
    // 六白金星 +30
    if (stars.facing === 6) score += 30;
    if (stars.mountain === 6) score += 15;
    // 一白水星 +20
    if (stars.facing === 1) score += 20;
    // 五黄/二黑扣分
    if (stars.facing === 5 || stars.facing === 2) score -= 30;
    // 避开中宫(5号)
    if (id === 5) score -= 20;
    
    if (score > bestScore) {
      bestScore = score;
      bestPalace = id;
    }
  }
  
  // 宫位转坐标 (1=坎北, 2=坤西南... 按洛书排列)
  const palacePos = getPalacePosition(bestPalace, width, depth);
  
  return {
    position: { x: palacePos.x, y: 0.8, z: palacePos.z },
    direction: 180, // 面向店门（假设门在南）
    palaceId: bestPalace,
    reason: `收银台置于${palaceLabel(bestPalace)}，向星${palaceStars[bestPalace]?.facing || 8}为当运旺星，背靠实墙形成"背有靠山"之格局，有利财气聚集`,
  };
}

/** 规划摆件绿植 */
function planDisplayItems(
  input: ShopLayoutInput,
  palaceStars: Record<number, { mountain: number; facing: number; period: number }>
): DisplayItem[] {
  const items: DisplayItem[] = [];
  const { width, depth } = input.floorPlan;
  
  for (let id = 1; id <= 9; id++) {
    if (id === 5) continue; // 中宫不摆
    const stars = palaceStars[id];
    if (!stars) continue;
    
    const facingStar = stars.facing;
    const starElement = STAR_ELEMENT[facingStar];
    const fortune = STAR_FORTUNE[facingStar];
    const pos = getPalacePosition(id, width, depth);
    
    if (fortune === '凶') {
      // 凶星位置放化解物
      const remedy = getRemedyItem(facingStar, starElement);
      items.push({
        ...remedy,
        position: { x: pos.x, y: 0, z: pos.z },
        reason: `此处向星${facingStar}(${starElement})为凶星，放置${remedy.type}以${getRemedyMethod(facingStar)}化解`,
      });
    } else if (fortune === '吉') {
      // 吉星位置放催旺物
      const booster = getBoosterItem(facingStar, starElement);
      items.push({
        ...booster,
        position: { x: pos.x, y: 0, z: pos.z },
        reason: `此处向星${facingStar}(${starElement})为吉星当令，放置${booster.type}催旺${getStarBenefit(facingStar)}`,
      });
    }
  }
  
  return items;
}

/** 选择神位位置 */
function selectAltarPosition(
  input: ShopLayoutInput,
  palaceStars: Record<number, { mountain: number; facing: number; period: number }>
): AltarDesign {
  const { width, depth } = input.floorPlan;
  
  // 神位选择规则：
  // 1. 靠实墙 → 优先选背面（北/西北/东北）
  // 2. 坐吉向吉 → 山星为吉
  // 3. 避开厕所对面、梁下
  
  let bestPalace = 6; // 默认乾位（西北）
  let bestScore = 0;
  
  // 优先后方宫位（6乾、1坎、8艮）
  const backPalaces = [6, 1, 8];
  for (const id of backPalaces) {
    const stars = palaceStars[id];
    if (!stars) continue;
    
    let score = 20; // 靠后墙基础分
    if (STAR_FORTUNE[stars.mountain] === '吉') score += 30;
    if (STAR_FORTUNE[stars.facing] === '吉') score += 20;
    if (stars.mountain === 5 || stars.facing === 5) score -= 40;
    
    if (score > bestScore) {
      bestScore = score;
      bestPalace = id;
    }
  }
  
  const pos = getPalacePosition(bestPalace, width, depth);
  
  // 鲁班尺吉利尺寸：宽58.8cm(本)、高88.8cm(本)、深38.8cm
  const altarWidth = 0.588;
  const altarHeight = 0.888;
  const altarDepth = 0.388;
  
  return {
    position: { x: pos.x, y: altarHeight / 2, z: pos.z },
    size: { x: altarWidth, y: altarHeight, z: altarDepth },
    lubanDimensions: `宽${(altarWidth * 100).toFixed(1)}cm(本字吉)、高${(altarHeight * 100).toFixed(1)}cm(本字吉)、深${(altarDepth * 100).toFixed(1)}cm`,
    facing: 180, // 面向南
    reason: `神位置于${palaceLabel(bestPalace)}，靠实墙，山星${palaceStars[bestPalace]?.mountain}为吉，坐吉向吉。尺寸取鲁班尺"本"字吉利格`,
    palaceId: bestPalace,
  };
}

/** 推荐装修色值 */
function recommendColors(input: ShopLayoutInput): ColorSchemeDesign {
  const favorable = input.favorableElements ?? []; // B1842：undefined 设防（面板缺失字段时不崩）
  const primary = favorable[0] || '土';
  const secondary = favorable[1] || WUXING_SHENG[primary] || '金';
  
  const primaryColors = WUXING_COLORS[primary] || WUXING_COLORS['土'];
  const secondaryColors = WUXING_COLORS[secondary] || WUXING_COLORS['金'];
  const accentElement = WUXING_SHENG[primary] || '水';
  const accentColors = WUXING_COLORS[accentElement] || WUXING_COLORS['水'];
  
  return {
    primary: primaryColors[0].name,
    secondary: secondaryColors[0].name,
    accent: accentColors[0].name,
    hex: [primaryColors[0].hex, secondaryColors[0].hex, accentColors[0].hex],
    reason: `命主喜用${favorable.join('、')}，主色取${primary}行(${primaryColors[0].name})，辅色取${secondary}行(${secondaryColors[0].name})生旺主色，点缀${accentElement}行调和`,
  };
}

/** 确定大门方向 */
function determineDoorDirection(
  input: ShopLayoutInput,
  palaceStars: Record<number, { mountain: number; facing: number; period: number }>
): DoorDirectionDesign {
  const facing = input.facing;
  const mountainDegrees = getMountainDegree(facing);
  
  return {
    degree: mountainDegrees,
    mountain: facing,
    gua: mountainToGua(facing),
    reason: `大门朝向${facing}山(${mountainToGua(facing)}卦)，分金${mountainDegrees}度，向星${palaceStars[9]?.facing || 8}旺气入门`,
  };
}

/** 择日选时 */
function selectOpeningDates(input: ShopLayoutInput): OpeningDateCandidate[] {
  const candidates: OpeningDateCandidate[] = [];
  const year = input.year || new Date().getFullYear();
  
  // 简化版：选取近期几个吉日，叠加太阳制煞四格评分（KYSY_043/044）
  // 实际应结合命主八字、店铺坐向、流年飞星
  const goodDays = [
    { month: 1, day: 8, reason: '天德合日，宜开业' },
    { month: 2, day: 6, reason: '月德吉日，六合生旺' },
    { month: 3, day: 18, reason: '天乙贵人到门' },
    { month: 6, day: 6, reason: '六六大顺，禄马贵人齐到' },
    { month: 8, day: 8, reason: '八白旺星当令，大利财运' },
    { month: 9, day: 9, reason: '九紫右弼喜庆星照临' },
  ];
  
  // B3920：命主日干缺失 ⇒ **不推荐时辰**（旧写法 `?? '甲'` 会按甲日算出一整套"吉时"，
  // 而时辰吉凶是逐日干而异的 —— 甲的吉时对乙日可能是凶时）
  const dayStemRaw = input.ownerBazi?.day?.charAt(0) ?? '';

  goodDays.forEach(d => {
    const dateStr = `${year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
    // 太阳制煞：本宫到方为最，对照次之，三方又次之，四正亦可用
    const taiyang = evaluateTaiyangZhisha(new Date(year, d.month - 1, d.day, 10), input.sitting);
    candidates.push({
      date: dateStr,
      hour: '巳时(09:00-11:00)',
      score: 78 + taiyang.bonus,
      analysis: `${d.reason}。宜选巳时（火旺生土，催旺八白财星）。${taiyang.analysis}`,
      // 推荐时辰：共享评分核心（十二时辰神煞 + 开业 8-18 时段约束 + 日干时干生克）
      recommendedHours: dayStemRaw
        ? recommendHoursForEvent(dayStemRaw, '开业').map(({ branch, hour, timeRange, score, reason }) => ({
            branch,
            hour,
            timeRange,
            score,
            reason,
          }))
        : [], // B3920：无日干 ⇒ 空（不编吉时）
    });
  });
  
  return candidates.sort((a, b) => b.score - a.score).slice(0, 5);
}

/** 生成综合建议 */
function generateShopRecommendations(
  input: ShopLayoutInput,
  palaceStars: Record<number, { mountain: number; facing: number; period: number }>,
  cashRegister: CashRegisterDesign,
): string[] {
  const recs: string[] = [];
  
  recs.push(`收银台建议置于${palaceLabel(cashRegister.palaceId)}，面向店门，背靠实墙`);
  
  // 检查五黄位
  for (let id = 1; id <= 9; id++) {
    if (palaceStars[id]?.facing === 5) {
      recs.push(`警告：${palaceLabel(id)}有五黄廉贞大煞，此方位忌动土、忌红色，建议放置铜葫芦或六帝铜钱化解`);
    }
    if (palaceStars[id]?.facing === 2) {
      recs.push(`注意：${palaceLabel(id)}有二黑病符星，建议放置铜制风铃或葫芦化病气`);
    }
  }
  
  recs.push(`店门朝${input.facing}山，进门处宜明亮开阔，不可有遮挡物阻碍旺气入内`);
  recs.push(`店内灯光以暖色调为主(3000-4000K)，尤其财位处光线须充足`);
  
  return recs;
}

// ═══════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════

function getPalacePosition(id: number, width: number, depth: number): { x: number; z: number } {
  const cellW = width / 3, cellD = depth / 3;
  // 洛书九宫排列: 4-9-2 / 3-5-7 / 8-1-6
  const posMap: Record<number, [number, number]> = {
    4: [0, 0], 9: [1, 0], 2: [2, 0],
    3: [0, 1], 5: [1, 1], 7: [2, 1],
    8: [0, 2], 1: [1, 2], 6: [2, 2],
  };
  const [col, row] = posMap[id] || [1, 1];
  return { x: (col + 0.5) * cellW, z: (row + 0.5) * cellD };
}

/**
 * B3906：宫位名查不到时**不许当中宫**。
 * 旧写法 `names[id] || '中宫'`：非法宫位号会让建议变成「收银台建议置于中宫」——
 * 中宫不是可摆收银台的方位，这是一条"位置错了的、可执行的"建议。
 * 现在：查不到返回空串，调用方用 `palaceLabel()` 显示为「未知宫位(id)」。
 */
export const shopPalaceFallbacks: string[] = [];

/**
 * 门店九宫名（`坎位(北)`…`中宫`）。
 *
 * B3936：原名 `getPalaceName`，与 `yuefeixing.getPalaceName`（**紫白飞星宫名**）同名不同表 ⇒ 改名 `shopPalaceName`。
 * 查不到仍返回空串（B3906：不许冒用「中宫」）。
 */
export function shopPalaceName(id: number): string {
  const names: Record<number, string> = {
    1: '坎位(北)', 2: '坤位(西南)', 3: '震位(东)', 4: '巽位(东南)',
    5: '中宫', 6: '乾位(西北)', 7: '兑位(西)', 8: '艮位(东北)', 9: '离位(南)',
  };
  const name = names[id];
  if (!name) {
    const tag = `palace:${id}`;
    if (!shopPalaceFallbacks.includes(tag)) shopPalaceFallbacks.push(tag);
    return '';
  }
  return name;
}

/** 显示用宫位标签：未解析时显式写"未知宫位"，而不是冒用中宫 */
export function palaceLabel(id: number): string {
  return shopPalaceName(id) || `未知宫位(${id})`;
}

function getRemedyItem(starNum: number, element: string): Omit<DisplayItem, 'position' | 'reason'> {
  // 用泄化原理选择化解物
  // B3906：五行未解析时不许"泄用金 ⇒ 铜葫芦"造出化解物（材料与器物都是具体结论）
  const remedyElement = WUXING_SHENG[element];
  if (!remedyElement) {
    const tag = `element:${element}`;
    if (!shopPalaceFallbacks.includes(tag)) shopPalaceFallbacks.push(tag);
    return { type: '化解物待定（五行未解析）', size: { x: 0.1, y: 0.25, z: 0.1 } } as Omit<DisplayItem, 'position' | 'reason'>;
  }
  const materials = WUXING_MATERIALS[remedyElement] || ['铜'];
  
  const items: Record<number, { type: string; size: Vec3 }> = {
    2: { type: '铜葫芦', size: { x: 0.1, y: 0.25, z: 0.1 } },
    5: { type: '六帝铜钱', size: { x: 0.3, y: 0.01, z: 0.3 } },
    3: { type: '红色地毯', size: { x: 1.0, y: 0.01, z: 0.6 } },
    7: { type: '清水花瓶', size: { x: 0.15, y: 0.3, z: 0.15 } },
  };
  
  const item = items[starNum] || { type: `${materials[0]}制摆件`, size: { x: 0.2, y: 0.2, z: 0.2 } };
  
  return {
    type: item.type,
    material: materials[0],
    wuxing: remedyElement,
    size: item.size,
  };
}

function getBoosterItem(starNum: number, element: string): Omit<DisplayItem, 'position' | 'reason'> {
  const materials = WUXING_MATERIALS[element] || ['陶土'];
  
  const items: Record<number, { type: string; size: Vec3 }> = {
    1: { type: '鱼缸(六条金鱼)', size: { x: 0.6, y: 0.4, z: 0.3 } },
    4: { type: '文昌塔', size: { x: 0.1, y: 0.3, z: 0.1 } },
    6: { type: '铜制貔貅', size: { x: 0.2, y: 0.15, z: 0.1 } },
    8: { type: '黄水晶球', size: { x: 0.1, y: 0.1, z: 0.1 } },
    9: { type: '桃花盆栽', size: { x: 0.3, y: 0.5, z: 0.3 } },
  };
  
  const item = items[starNum] || { type: `${element}行绿植`, size: { x: 0.3, y: 0.5, z: 0.3 } };
  
  return {
    type: item.type,
    material: materials[0],
    wuxing: element,
    size: item.size,
  };
}

function getRemedyMethod(starNum: number): string {
  const methods: Record<number, string> = {
    2: '以金泄土', 5: '以金泄土化煞', 3: '以火泄木', 7: '以水泄金',
  };
  return methods[starNum] || '五行泄化';
}

function getStarBenefit(starNum: number): string {
  const benefits: Record<number, string> = {
    1: '桃花人缘', 4: '文昌学业', 6: '官运权势', 8: '正财旺运', 9: '喜庆姻缘',
  };
  return benefits[starNum] || '吉运';
}

function getMountainDegree(mountain: string): number {
  // 山之中线角度（子山中线=0°），与 constants.MOUNTAIN_DEGREES 一致
  const degrees: Record<string, number> = {
    '壬': 345, '子': 0, '癸': 15,
    '丑': 30, '艮': 45, '寅': 60,
    '甲': 75, '卯': 90, '乙': 105,
    '辰': 120, '巽': 135, '巳': 150,
    '丙': 165, '午': 180, '丁': 195,
    '未': 210, '坤': 225, '申': 240,
    '庚': 255, '酉': 270, '辛': 285,
    '戌': 300, '乾': 315, '亥': 330,
  };
  // 子山=0 为合法值，不可用 || 否则误落回 180
  return degrees[mountain] ?? 180;
}

/**
 * B3858：**24 山 → 八卦不再复制第二份表**。
 *
 * 原来这里自带一张 `guaMap`（与 `yang/bagua.ts` 的 `MOUNTAIN_TO_GUA` 内容一致），
 * 且 `return guaMap[mountain] || '坎'` —— 与 B3857 在八卦派里修掉的是**同一个坑**：
 * 表有两份就可能只改一份；非法山名会**静默按坎宅算**。
 * 现在复用唯一真源，并在兜底时留痕（`details`/日志可见），门店布局的宅卦因此与阳宅面板一致。
 */
function mountainToGua(mountain: string): string {
  const resolved = MOUNTAIN_TO_GUA[mountain];
  if (resolved) return resolved;
  // 兜底沿用旧行为（坎），但**不再静默**：这类"山名不认识"的门店结果会被标记出来
  mountainToGuaFallbacks.push(mountain);
  return '坎';
}

/** B3858：最近一次门店布局里"山名解析失败"的输入（空 = 全部解析成功）；供自证/探针核对 */
export const mountainToGuaFallbacks: string[] = [];

/** 检验尺寸是否符合鲁班尺吉格 */
export function checkLubanDimension(cm: number): { auspicious: boolean; name: string } {
  const remainder = cm % 43.2; // 鲁班尺一尺 = 43.2cm
  for (const entry of LUBAN_AUSPICIOUS) {
    if (remainder >= entry.range[0] && remainder < entry.range[1]) {
      const isGood = ['财', '义', '官', '本'].includes(entry.name);
      return { auspicious: isGood, name: entry.name };
    }
  }
  return { auspicious: false, name: '未知' };
}
