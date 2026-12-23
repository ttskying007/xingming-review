/**
 * 风水罗盘计算引擎
 *
 * 提供二十四山、三盘（地盘正针/天盘缝针/人盘中针）、
 * 七十二龙穿山分金、一百二十分金、坐向判定及兼向分析。
 */

// ═══════════════════════════════════════════════════
//  常量定义
// ═══════════════════════════════════════════════════

/** 二十四山（顺时针从北起，0°=子山中线） */
import { traceMountainFallback } from './yang/mountain_fallback_trace'; // B3861：三元龙兜底留痕

export const TWENTY_FOUR: readonly string[] = [
  '壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳',
  '丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥',
] as const;

/** 每山宽度（度） */
const MOUNTAIN_SPAN = 15;

/** 三盘偏移量（度） */
const HEAVEN_OFFSET = 7.5;   // 天盘缝针顺时针偏移
const HUMAN_OFFSET  = -7.5;  // 人盘中针逆时针偏移

/** 兼向触发阈值：偏离山中心超过此度数即为兼向 */
const JIAN_THRESHOLD = 3;

/** 兼向精度阈值：偏离山中心超过此度数标记兼向（分金精度专用） */
const FENJIN_JIAN_THRESHOLD = 3.5;

/** 五行属性映射（用于72龙空亡判定） */
const WUXING_MAP: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
  '艮': '土', '巽': '木', '坤': '土', '乾': '金',
};

/** 五行相克关系 */
const WUXING_KE: Record<string, string> = {
  '木': '土', '土': '水', '水': '火', '火': '金', '金': '木',
};

/** 十天干 */
const TIAN_GAN: readonly string[] = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];

/** 十二地支 */
const DI_ZHI: readonly string[] = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

/** 八卦（四正四隅） */
const BAGUA: readonly string[] = ['艮','巽','坤','乾'];

/**
 * 合法兼向对照表（双向对称）
 * key 和 value 互为可兼对象，传统罗经理气规定。
 */
const ALLOWED_JIAN: Readonly<Record<string, readonly string[]>> = {
  '壬': ['子'],         '子': ['壬','癸'],     '癸': ['子'],
  '丑': ['艮'],         '艮': ['丑','寅'],     '寅': ['艮','甲'],
  '甲': ['寅','卯'],    '卯': ['甲','乙'],     '乙': ['卯'],
  '辰': ['巽'],         '巽': ['辰','巳'],     '巳': ['巽','丙'],
  '丙': ['巳','午'],    '午': ['丙','丁'],     '丁': ['午'],
  '未': ['坤'],         '坤': ['未','申'],     '申': ['坤','庚'],
  '庚': ['申','酉'],    '酉': ['庚','辛'],     '辛': ['酉'],
  '戌': ['乾'],         '乾': ['戌','亥'],     '亥': ['乾','壬'],
};

/**
 * 三元龙映射（二十四山各属地/天/人元龙）
 * 地元龙：壬丑甲辰丙未庚戌
 * 天元龙：子艮卯巽午坤酉乾
 * 人元龙：癸寅乙巳丁申辛亥
 */
const SANYUAN_MAP: Record<string, SanyuanDragon> = {
  '壬': '地元龙', '子': '天元龙', '癸': '人元龙',
  '丑': '地元龙', '艮': '天元龙', '寅': '人元龙',
  '甲': '地元龙', '卯': '天元龙', '乙': '人元龙',
  '辰': '地元龙', '巽': '天元龙', '巳': '人元龙',
  '丙': '地元龙', '午': '天元龙', '丁': '人元龙',
  '未': '地元龙', '坤': '天元龙', '申': '人元龙',
  '庚': '地元龙', '酉': '天元龙', '辛': '人元龙',
  '戌': '地元龙', '乾': '天元龙', '亥': '人元龙',
};

/**
 * 简化纳音五行（六十甲子 → 五行）
 * 每2个干支共用一个纳音，共 30 组。
 */
const NAYIN_WUXING: Record<string, string> = {
  '甲子': '金', '乙丑': '金', '丙寅': '火', '丁卯': '火',
  '戊辰': '木', '己巳': '木', '庚午': '土', '辛未': '土',
  '壬申': '金', '癸酉': '金', '甲戌': '火', '乙亥': '火',
  '丙子': '水', '丁丑': '水', '戊寅': '土', '己卯': '土',
  '庚辰': '金', '辛巳': '金', '壬午': '木', '癸未': '木',
  '甲申': '水', '乙酉': '水', '丙戌': '土', '丁亥': '土',
  '戊子': '火', '己丑': '火', '庚寅': '木', '辛卯': '木',
  '壬辰': '水', '癸巳': '水', '甲午': '金', '乙未': '金',
  '丙申': '火', '丁酉': '火', '戊戌': '木', '己亥': '木',
  '庚子': '土', '辛丑': '土', '壬寅': '金', '癸卯': '金',
  '甲辰': '火', '乙巳': '火', '丙午': '水', '丁未': '水',
  '戊申': '土', '己酉': '土', '庚戌': '金', '辛亥': '金',
  '壬子': '木', '癸丑': '木', '甲寅': '水', '乙卯': '水',
  '丙辰': '土', '丁巳': '土', '戊午': '火', '己未': '火',
  '庚申': '木', '辛酉': '木', '壬戌': '水', '癸亥': '水',
};

/**
 * 完整纳音名称（六十甲子 → 纳音全称）
 */
const NAYIN_FULL: Record<string, string> = {
  '甲子': '海中金', '乙丑': '海中金',
  '丙寅': '炉中火', '丁卯': '炉中火',
  '戊辰': '大林木', '己巳': '大林木',
  '庚午': '路旁土', '辛未': '路旁土',
  '壬申': '剑锋金', '癸酉': '剑锋金',
  '甲戌': '山头火', '乙亥': '山头火',
  '丙子': '涧下水', '丁丑': '涧下水',
  '戊寅': '城头土', '己卯': '城头土',
  '庚辰': '白蜡金', '辛巳': '白蜡金',
  '壬午': '杨柳木', '癸未': '杨柳木',
  '甲申': '泉中水', '乙酉': '泉中水',
  '丙戌': '屋上土', '丁亥': '屋上土',
  '戊子': '霹雳火', '己丑': '霹雳火',
  '庚寅': '松柏木', '辛卯': '松柏木',
  '壬辰': '长流水', '癸巳': '长流水',
  '甲午': '沙中金', '乙未': '沙中金',
  '丙申': '山下火', '丁酉': '山下火',
  '戊戌': '平地木', '己亥': '平地木',
  '庚子': '壁上土', '辛丑': '壁上土',
  '壬寅': '金箔金', '癸卯': '金箔金',
  '甲辰': '覆灯火', '乙巳': '覆灯火',
  '丙午': '天河水', '丁未': '天河水',
  '戊申': '大驿土', '己酉': '大驿土',
  '庚戌': '钗钏金', '辛亥': '钗钏金',
  '壬子': '桑柘木', '癸丑': '桑柘木',
  '甲寅': '大溪水', '乙卯': '大溪水',
  '丙辰': '沙中土', '丁巳': '沙中土',
  '戊午': '天上火', '己未': '天上火',
  '庚申': '石榴木', '辛酉': '石榴木',
  '壬戌': '大海水', '癸亥': '大海水',
};

// ═══════════════════════════════════════════════════
//  新版接口定义（用户规范结构）
// ═══════════════════════════════════════════════════

/** 风险标记 */
export interface Risk {
  type: '空亡' | '孤虚' | '出卦' | '小空亡';
  severity: '严重' | '中等' | '轻微';
}

/** 分金详情（主用/兼向） */
export interface FenjinDetail {
  mountain: string;       // 24山名
  fenjin: string;         // 分金名（如"丙子分金"）
  dragon72: string;       // 72穿山龙名
  wuxing: string;         // 纳音五行
  risks: Risk[];          // 风险列表
  score: number;          // 评分 0-100
}

/** 72穿山龙条目 */
export interface Ring72Entry {
  name: string;           // 龙名（如"甲子龙"）
  wuxing: string;         // 纳音五行
  tianGan: string;        // 天干
  diZhi: string;          // 地支
  position: number;       // 位置序号 1-72
  palace?: string;        // 所属八宫（populateRing72填充）
  isDaKongWang?: boolean; // 大空亡（populateRing72填充）
  isZhengKongWang?: boolean; // 正空亡（populateRing72填充）
  fenjin120?: Ring120Entry;   // 对应的120分金条目
  risks: Risk[];
  /**
   * 72 龙穿山环评分。
   *
   * B5082 —— **`null` = 未判定**（纳音五行或宫五行解析不出）。
   * 旧实现缺数据 `return 70`，而 70 在 55–90 的序上**高于「龙克宫(65)」** ——
   * 即"不确定"排到了"确定凶"之上（B3921「越界输入反而占便宜」/ B3875 同族）。
   * 注：另一个函数（`analyze72Dragon` 那条）的 70 是 **50–90 序的中位**，那里的"默认 70"是合理的（B3868）。
   */
  score: number | null;
  available: boolean;
}

/** 120分金条目 */
export interface Ring120Entry {
  name: string;           // 分金名（如“丙子分金”）
  wuxing: string;         // 纳音五行
  position: number;       // 位置 1-5（每山5个分金）
  globalIndex?: number;   // 全局60甲子序号 0-59
  mountain?: string;      // 所属24山
  risks: Risk[];
  score: number;
  available: boolean;
  yunYunLevel?: string;   // 元运旺衰等级（如'旺'/'相'/'休'/'囚'/'废'）
}

/** 单盘环层数据 */
export interface PlateData {
  ring72: Ring72Entry[];   // 72穿山龙
  ring120: Ring120Entry[]; // 120分金
  // ring60 暂不实现，留作后续扩展
}

/** 三盘环层数据 */
export interface RingData {
  diPan: PlateData;    // 地盘（正针）
  tianPan: PlateData;  // 天盘（缝针，+7.5°）
  renPan: PlateData;   // 人盘（中针，-7.5°）
}

// ═══════════════════════════════════════════════════
//  接口定义
// ═══════════════════════════════════════════════════

/** 三盘结果 */
export interface LuopanResult {
  earthPlate:  string;  // 地盘正针（用于立向）
  heavenPlate: string;  // 天盘缝针（偏移+7.5°，用于纳水）
  humanPlate:  string;  // 人盘中针（偏移-7.5°，用于消砂）
}

/** 坐向结果 */
export interface SittingFacing {
  sitting:       string;   // 坐山
  facing:        string;   // 朝向（坐山对面）
  isJian:        boolean;  // 是否兼向（偏离正中超过 3°）
  jianSitting?:  string;   // 兼的山
  jianFacing?:   string;   // 兼的向
}

/** 兼向分析结果 */
export interface JianXiangResult {
  isJian:        boolean;
  jianSitting:   string | null;
  jianFacing:    string | null;
  isLegal:       boolean;  // 兼向是否合法（传统理气允许）
  notes:         string;
}

/** 完整罗盘分析结果 */
export interface LuopanAnalysis {
  // ── 新版主输出结构（用户规范） ──
  /** 主用分金（正向） */
  mainFenjin: FenjinDetail;
  /** 兼向分金（偏移>3°时） */
  jianFenjin?: FenjinDetail;
  /** 三盘环层数据 */
  rings: RingData;

  // ── 向后兼容的扁平属性 ──
  sitting:         string;
  facing:          string;
  earthPlate:      string;
  heavenPlate:     string;
  humanPlate:      string;
  dragon72:        string;
  fenjin120:       string;
  isFenjinViable:  boolean;
  isJian:          boolean;
  jianDetails:     JianXiangResult | null;
  fenjinPrecision: FenjinPrecisionResult;
  dragon72Void: Dragon72VoidResult;
  threePlates: ThreePlatesResult;
  summary:         string;

  // ── 三盘六环详细结构（P1增强） ──
  /** 地盘（正针）详细数据 */
  diPanDetail: DiPanDetail;
  /** 天盘（缝针）详细数据 */
  tianPanDetail: TianPanDetail;
  /** 人盘（中针）详细数据 */
  renPanDetail: RenPanDetail;
  /** 分金完整输出（正向+兼向+风险） */
  fenjinOutput: FenjinOutput;

  // ── 120分金 / 72龙顶层快捷字段 ──
  /** 120分金环详细信息 */
  fenjin120Detail: Fenjin120Detail;
  /** 72龙穿山详细信息 */
  dragon72Detail: Dragon72Detail;
  /** 分金五行属性 */
  fenjin120Wuxing: string;
  /** 空亡风险描述（无风险时为空字符串） */
  voidRisk: string;
  /** 五行生克关系 */
  wuxingShengKe: string;
  /** 是否兼向 */
  isJianXiang: boolean;
  /** 兼向目标山（非兼向时为空字符串） */
  jianXiangTarget: string;
  /** 推荐方案 */
  recommendedApproach: '取正向' | '取兼向' | '均可';

  // ── 度数信息 ──
  /** 坐山度数（标准化后 0-360） */
  sittingDegree: number;
  /** 朝向度数（坐山+180，标准化后 0-360） */
  facingDegree: number;
  /** 地盘正针度数 */
  earthPlateDegree: number;
  /** 天盘缝针度数（+7.5°偏移） */
  heavenPlateDegree: number;
  /** 人盘中针度数（-7.5°偏移） */
  humanPlateDegree: number;

  // ── 评分与五行快捷字段 ──
  /** 120分金干支名（如"丙子"，不含"分金"后缀） */
  fenjin120Name: string;
  /** 120分金评分（0-100） */
  fenjin120Score: number;
  /** 72龙天干五行 */
  dragon72Wuxing: string;
  /** 72龙评分（0-100） */
  dragon72Score: number;
  /** 坐山三元龙归属 */
  sanyuanLong: string;
  /** 三盘综合评分（0-100） */
  threePlatesScore: number;
  /** 三元龙是否一致 */
  threePlatesConsistent: boolean;
  /** 三元龙一致性描述 */
  sanyuanDescription: string;
}

/** 120 分金详情 */
export interface FenjinResult {
  fenjin:    string;
  isViable:  boolean;  // 是否为可用分金（非空亡/孤虚）
}

/** 分金精度分析结果 */
export interface FenjinPrecisionResult {
  offsetFromCenter: number;   // 偏离山中心度数（±0–7.5）
  isJianXiang: boolean;       // 是否兼向（偏离>3.5°）
  jianTarget?: string;        // 兼向的目标山
  recommendedFenjin: string;  // 推荐分金
  alternativeFenjin?: string; // 兼向时的替代分金
  /** 分金取向建议：取正向 / 取兼向 / 均可 */
  recommendedApproach: '取正向' | '取兼向' | '均可';
}

/** 72龙空亡细分结果 */
export interface Dragon72VoidResult {
  type: '可用' | '正空亡' | '大空亡' | '小空亡';
  severity: number;          // 惩罚分数 0/-10/-20/-30
  description: string;
}

/** 三元龙分类 */
export type SanyuanDragon = '地元龙' | '天元龙' | '人元龙';

/** 72龙穿山环详细数据 */
export interface Dragon72Detail {
  mountain: string;        // 24山名
  dragon: string;          // 72龙具体名称（如"丙子龙"）
  position: number;        // 在72龙中的全局位置序号(0-71)
  localIndex: number;      // 在当前山中的龙序号(0-2)
  isVoid: boolean;         // 是否空亡
  voidType?: '正空亡' | '大空亡' | '小空亡';
  isUsable: boolean;       // 是否可用
  score: number;           // 该龙的评分(0-100)
  wuxing: string;          // 天干五行
  sanyuan: SanyuanDragon;  // 三元龙归属
}

/** 120分金环详细数据 */
export interface Fenjin120Detail {
  mountain: string;        // 24山名
  fenjinName: string;      // 分金干支名（如"丙子"，不含"分金"后缀）
  position: number;        // 在5个分金中的位置(1-5)
  globalIndex: number;     // 全局六十甲子序号
  isAvailable: boolean;    // 2/4位可用，1/3/5位不可用
  voidType?: '空亡' | '孤虚';
  score: number;           // 分金评分(0-100)
  wuxing: string;          // 该分金的五行属性（纳音五行简化）
  sanyuan: SanyuanDragon;  // 三元龙归属
}

/** 分金风险标记 */
export interface FenjinRisk {
  type: '空亡' | '孤虚' | '出卦' | '小空亡';
  severity: '严重' | '中等' | '轻微';
  description: string;
}



/** 分金完整输出（正向+兼向+风险） */
export interface FenjinOutput {
  mainFenjin: {
    position: string;       // 分金干支名
    available: boolean;
    voidType?: string;      // 空亡/孤虚类型
    detail: Fenjin120Detail;
  };
  jianFenjin?: {
    position: string;
    available: boolean;
    voidType?: string;
    detail: Fenjin120Detail;
  };
  dragon72: Dragon72Detail;
  risks: FenjinRisk[];
  recommendation: '取正向' | '取兼向' | '均可' | '均不可';
}

/** 三盘详细输出（含分金环） */
export interface DiPanDetail {
  mountain24: string;
  dragon72: string;
  dragon72Detail: Dragon72Detail;
  fenjin120: Fenjin120Detail;
  sanyuan: SanyuanDragon;
}

export interface TianPanDetail {
  mountain24: string;
  fenjin120: Fenjin120Detail;
  waterScore: number;
  sanyuan: SanyuanDragon;
}

export interface RenPanDetail {
  mountain24: string;
  fenjin120: Fenjin120Detail;
  sandScore: number;
  sanyuan: SanyuanDragon;
}

/** 三盘综合评分结果 */
export interface ThreePlatesResult {
  diPan: { mountain: string; score: number };
  tianPan: { mountain: string; score: number };
  renPan: { mountain: string; score: number };
  combined: number;
  allAuspicious: boolean;
  /** 三元龙一致性检查 */
  sanyuanConsistency: {
    sittingDragon: SanyuanDragon;
    facingDragon: SanyuanDragon;
    isConsistent: boolean;
    description: string;
  };
}

// ═══════════════════════════════════════════════════
//  辅助函数
// ═══════════════════════════════════════════════════

/**
 * 获取山的索引（0–23），找不到返回 -1
 */
export function getMountainIndex(mountain: string): number {
  return TWENTY_FOUR.indexOf(mountain);
}

/**
 * 获取对面山（坐山正对面，索引偏移 12）
 */
export function getOppositeMountain(mountain: string): string {
  const idx = getMountainIndex(mountain);
  if (idx < 0) return '';
  return TWENTY_FOUR[(idx + 12) % 24];
}

/**
 * 度数标准化到 [0, 360) 区间
 */
export function normalizeDegree(degree: number): number {
  let d = degree % 360;
  if (d < 0) d += 360;
  return d;
}

/**
 * 判断山属于哪一组（天干/地支/八卦）
 */
export function getMountainGroup(mountain: string): 'tiangan' | 'dizhi' | 'bagua' {
  if (TIAN_GAN.includes(mountain)) return 'tiangan';
  if (DI_ZHI.includes(mountain))   return 'dizhi';
  if (BAGUA.includes(mountain))    return 'bagua';
  return 'dizhi'; // fallback
}

// ═══════════════════════════════════════════════════
//  核心计算函数
// ═══════════════════════════════════════════════════

/**
 * 根据罗盘度数确定所在山
 *
 * 每山占 15°，中心点为该山正中。
 * 子山（index 1）中线 = 0°/360°，壬山（index 0）中线 = 345°。
 *
 * @param degree 罗盘度数（0–360）
 * @returns 二十四山之一
 */
export function getMountainByDegree(degree: number): string {
  const d = normalizeDegree(degree);
  // 子山中线=0°、区间[352.5,7.5)；壬山起点337.5°，+22.5 使壬→idx 0、子→idx 1
  const mountainIdx = Math.floor(((d + 22.5) % 360) / MOUNTAIN_SPAN);
  return TWENTY_FOUR[mountainIdx];
}

/**
 * 三盘计算：地盘正针 / 天盘缝针 / 人盘中针
 *
 * - 地盘：0° 偏移（立向基准）
 * - 天盘：+7.5°（纳水）
 * - 人盘：-7.5°（消砂）
 */
export function calculateThreePlates(degree: number): LuopanResult {
  const earthPlate  = getMountainByDegree(degree);
  const heavenPlate = getMountainByDegree(degree + HEAVEN_OFFSET);
  const humanPlate  = getMountainByDegree(degree + HUMAN_OFFSET);
  return { earthPlate, heavenPlate, humanPlate };
}

/**
 * 七十二龙穿山分金（查表法）
 *
 * 从 DRAGON_72_TABLE 硬编码数据中查找，不再使用线性公式。
 *
 * @param mountain 二十四山之一
 * @param degree   罗盘度数
 * @returns 干支名称（大空亡时返回 "○"，正空亡返回 "正空亡"）
 */
export function get72Dragon(mountain: string, degree: number): string {
  const mountainIdx = getMountainIndex(mountain);
  if (mountainIdx < 0) return '';

  const d = normalizeDegree(degree);
  const mountainStart = ((mountainIdx * MOUNTAIN_SPAN) + 337.5) % 360;
  let localDegree = d - mountainStart;
  if (localDegree < 0) localDegree += 360;
  const localDragonIdx = Math.min(Math.floor(localDegree / 5), 2);

  // 查表：8宫×9位，每宫3山×3龙
  const palaceBase = Math.floor(mountainIdx / 3) * 9;
  const offsetInPalace = (mountainIdx % 3) * 3;
  const tableIdx = palaceBase + offsetInPalace + localDragonIdx;
  const entry = DRAGON_72_TABLE[tableIdx];
  if (!entry) return '';

  if (entry.isDaKongWang) return '○';
  if (entry.isZhengKongWang) return '正空亡';
  return entry.tianGan + entry.diZhi;
}

/**
 * 一百二十分金（查表法）
 *
 * 从 FENJIN_120_TABLE 硬编码数据中查找，不再使用线性公式。
 *
 * @param mountain 二十四山之一
 * @param degree   罗盘度数
 */
export function get120Fenjin(mountain: string, degree: number): FenjinResult {
  const mountainIdx = getMountainIndex(mountain);
  if (mountainIdx < 0) return { fenjin: '', isViable: false };

  const d = normalizeDegree(degree);
  const mountainStart = ((mountainIdx * MOUNTAIN_SPAN) + 337.5) % 360;
  let localDegree = d - mountainStart;
  if (localDegree < 0) localDegree += 360;
  const localFenjinIdx = Math.min(Math.floor(localDegree / 3), 4);

  // 查表：24山×5分金
  const tableIdx = mountainIdx * 5 + localFenjinIdx;
  const entry = FENJIN_120_TABLE[tableIdx];
  if (!entry) return { fenjin: '', isViable: false };

  return { fenjin: entry.tianGan + entry.diZhi, isViable: entry.available };
}

// ═══════════════════════════════════════════════════
//  环层详细数据计算函数
// ═══════════════════════════════════════════════════

/**
 * 72龙穿山环详细数据（查表法）
 *
 * @param mountain 二十四山之一
 * @param degree   罗盘度数
 */
export function getDragon72Detail(mountain: string, degree: number): Dragon72Detail {
  const mountainIdx = getMountainIndex(mountain);
  if (mountainIdx < 0) {
    return {
      mountain, dragon: '', position: 0, localIndex: 0,
      isVoid: true, voidType: '正空亡', isUsable: false, score: 0,
      wuxing: '', sanyuan: SANYUAN_MAP[mountain] ?? traceMountainFallback('sanyuan', mountain, '地元龙'),
    };
  }

  const d = normalizeDegree(degree);
  const mountainStart = ((mountainIdx * MOUNTAIN_SPAN) + 337.5) % 360;
  let localDegree = d - mountainStart;
  if (localDegree < 0) localDegree += 360;
  const localDragonIdx = Math.min(Math.floor(localDegree / 5), 2);
  const globalDragonIdx = mountainIdx * 3 + localDragonIdx;

  // 查表
  const palaceBase = Math.floor(mountainIdx / 3) * 9;
  const offsetInPalace = (mountainIdx % 3) * 3;
  const tableIdx = palaceBase + offsetInPalace + localDragonIdx;
  const entry = DRAGON_72_TABLE[tableIdx];
  if (!entry) {
    return {
      mountain, dragon: '', position: globalDragonIdx, localIndex: localDragonIdx,
      isVoid: true, voidType: '大空亡', isUsable: false, score: 0,
      wuxing: '', sanyuan: SANYUAN_MAP[mountain] ?? traceMountainFallback('sanyuan', mountain, '地元龙'),
    };
  }

  const stem = entry.tianGan;
  const dragonName = stem + entry.diZhi;

  // 空亡判定（直接查表标记）
  let isVoid = false;
  let voidType: '正空亡' | '大空亡' | '小空亡' | undefined;
  if (entry.isZhengKongWang) {
    isVoid = true;
    voidType = '正空亡';
  } else if (entry.isDaKongWang) {
    isVoid = true;
    voidType = '大空亡';
  } else {
    // 小空亡检查：龙与坐山五行相克
    const dragonWx = WUXING_MAP[stem] || '';
    const mountainWx = WUXING_MAP[mountain] || '';
    if (dragonWx && mountainWx &&
        (WUXING_KE[dragonWx] === mountainWx || WUXING_KE[mountainWx] === dragonWx)) {
      isVoid = true;
      voidType = '小空亡';
    }
  }

  // 评分
  let score = 70;
  if (voidType === '正空亡') score = 0;
  else if (voidType === '大空亡') score = 10;
  else if (voidType === '小空亡') score = 40;
  else {
    /**
     * B3868：两侧 `|| ''` ⇒ 都缺失时 `'' === ''` 成立 ⇒ **score 直接被判成 90**（比正常比和还高）。
     * 缺数据应保持默认 70（不判吉不判凶）。
     */
    const dragonWxRaw = WUXING_MAP[stem];
    const mountainWxRaw = WUXING_MAP[mountain];
    const dragonWx = dragonWxRaw ?? '';
    const mountainWx = mountainWxRaw ?? '';
    const wxResolved = !!dragonWxRaw && !!mountainWxRaw;
    if (!wxResolved) score = 70;
    else if (wxResolved && dragonWx === mountainWx) score = 90; // B3868：守卫写在比较行上（检测器要求可机读）
    else if (WUXING_KE[mountainWx] === dragonWx) score = 80;
    else if (WUXING_KE[dragonWx] === mountainWx) score = 50;
    else score = 70;
  }

  return {
    mountain,
    dragon: isVoid ? (voidType === '正空亡' ? '正空亡' : voidType === '大空亡' ? '○' : dragonName) : dragonName,
    position: globalDragonIdx,
    localIndex: localDragonIdx,
    isVoid,
    voidType,
    isUsable: !isVoid,
    score,
    wuxing: WUXING_MAP[stem] || '',
    sanyuan: SANYUAN_MAP[mountain] ?? traceMountainFallback('sanyuan', mountain, '地元龙'),
  };
}

/**
 * 120分金环详细数据（查表法）
 *
 * @param mountain 二十四山之一
 * @param degree   罗盘度数
 */
export function getFenjin120Detail(mountain: string, degree: number): Fenjin120Detail {
  const mountainIdx = getMountainIndex(mountain);
  if (mountainIdx < 0) {
    return {
      mountain, fenjinName: '', position: 1, globalIndex: 0,
      isAvailable: false, voidType: '空亡', score: 0, wuxing: '',
      sanyuan: SANYUAN_MAP[mountain] ?? traceMountainFallback('sanyuan', mountain, '地元龙'),
    };
  }

  const d = normalizeDegree(degree);
  const mountainStart = ((mountainIdx * MOUNTAIN_SPAN) + 337.5) % 360;
  let localDegree = d - mountainStart;
  if (localDegree < 0) localDegree += 360;
  const localFenjinIdx = Math.min(Math.floor(localDegree / 3), 4);

  // 查表：24山×5分金
  const tableIdx = mountainIdx * 5 + localFenjinIdx;
  const entry = FENJIN_120_TABLE[tableIdx];
  if (!entry) {
    return {
      mountain, fenjinName: '', position: localFenjinIdx + 1, globalIndex: 0,
      isAvailable: false, voidType: '空亡', score: 0, wuxing: '',
      sanyuan: SANYUAN_MAP[mountain] ?? traceMountainFallback('sanyuan', mountain, '地元龙'),
    };
  }

  const fenjinName = entry.tianGan + entry.diZhi;
  const isAvailable = entry.available;

  // 空亡/孤虚判定（基于position）
  let voidType: '空亡' | '孤虚' | undefined;
  if (!isAvailable) {
    if (entry.position === 3) voidType = '空亡';
    else voidType = '孤虚';
  }

  // 评分（委托给元运评分函数，与 scoreFenjin120Ring 保持一致）
  const nayinWx = NAYIN_WUXING[fenjinName] || '';
  const fenjinResult = scoreFenjin120Ring(fenjinName, isAvailable, voidType);
  const score = fenjinResult.score;

  // 计算全局60甲子序号
  const gzKey = fenjinName;
  const tianganIdx = TIAN_GAN.indexOf(entry.tianGan);
  const dizhiIdx = DI_ZHI.indexOf(entry.diZhi);
  const globalIndex = (tianganIdx >= 0 && dizhiIdx >= 0)
    ? ((tianganIdx * 6 + dizhiIdx * 5) % 60 + 60) % 60
    : 0;

  return {
    mountain,
    fenjinName,
    position: entry.position,
    globalIndex,
    isAvailable,
    voidType,
    score,
    wuxing: nayinWx,
    sanyuan: SANYUAN_MAP[mountain] ?? traceMountainFallback('sanyuan', mountain, '地元龙'),
  };
}

/**
 * 生成分金完整输出（正向+兼向+风险）
 */
export function buildFenjinOutput(
  degree: number,
  mountain: string,
): FenjinOutput {
  const d = normalizeDegree(degree);
  const mainFj = getFenjin120Detail(mountain, d);
  const d72 = getDragon72Detail(mountain, d);

  // 风险收集
  const risks: FenjinRisk[] = [];
  if (d72.isVoid) {
    risks.push({
      type: d72.voidType === '小空亡' ? '小空亡' : '空亡',
      severity: d72.voidType === '正空亡' ? '严重' : d72.voidType === '大空亡' ? '严重' : '中等',
      description: `72龙${d72.dragon}为${d72.voidType}，${d72.voidType === '正空亡' ? '戊己线龙气不聚' : d72.voidType === '大空亡' ? '龙气断绝' : '龙克山，气场不稳'}`,
    });
  }
  if (mainFj.voidType === '空亡') {
    risks.push({
      type: '空亡',
      severity: '严重',
      description: `120分金${mainFj.fenjinName}位于空亡位（第${mainFj.position}位），不可用`,
    });
  }
  if (mainFj.voidType === '孤虚') {
    risks.push({
      type: '孤虚',
      severity: '中等',
      description: `120分金${mainFj.fenjinName}位于孤虚位（第${mainFj.position}位），不吉`,
    });
  }

  // 兼向检查
  const mountainIdx = getMountainIndex(mountain);
  let jianFj: FenjinOutput['jianFenjin'] | undefined;
  let recommendation: FenjinOutput['recommendation'] = '取正向';

  if (mountainIdx >= 0) {
    const mountainCenter = (mountainIdx * MOUNTAIN_SPAN + 345) % 360;
    let offset = d - mountainCenter;
    if (offset > 180) offset -= 360;
    if (offset < -180) offset += 360;
    const absOffset = Math.abs(offset);

    if (absOffset > FENJIN_JIAN_THRESHOLD) {
      // 兼向触发
      const adjacentIdx = offset > 0
        ? (mountainIdx + 1) % 24
        : (mountainIdx - 1 + 24) % 24;
      const jianTarget = TWENTY_FOUR[adjacentIdx];
      const altFj = getFenjin120Detail(jianTarget, d);

      jianFj = {
        position: altFj.fenjinName,
        available: altFj.isAvailable,
        voidType: altFj.voidType,
        detail: altFj,
      };

      // 兼向风险检查
      if (altFj.voidType) {
        risks.push({
          type: altFj.voidType === '空亡' ? '空亡' : '孤虚',
          severity: altFj.voidType === '空亡' ? '严重' : '中等',
          description: `兼向${jianTarget}分金${altFj.fenjinName}为${altFj.voidType}`,
        });
      }

      // 出卦风险：坐山与兼山不同卦
      const sittingBagua = getMountainGroup(mountain);
      const jianBagua = getMountainGroup(jianTarget);
      if (sittingBagua !== jianBagua) {
        risks.push({
          type: '出卦',
          severity: '中等',
          description: `${mountain}兼${jianTarget}跨越卦位（${sittingBagua}→${jianBagua}），气场混杂`,
        });
      }

      // 推荐决策
      if (mainFj.isAvailable && altFj.isAvailable) {
        recommendation = '均可';
      } else if (mainFj.isAvailable) {
        recommendation = '取正向';
      } else if (altFj.isAvailable) {
        recommendation = '取兼向';
      } else {
        recommendation = '均不可';
      }
    }
  }

  return {
    mainFenjin: {
      position: mainFj.fenjinName,
      available: mainFj.isAvailable,
      voidType: mainFj.voidType,
      detail: mainFj,
    },
    jianFenjin: jianFj,
    dragon72: d72,
    risks,
    recommendation,
  };
}

// ═══════════════════════════════════════════════════
//  环层数组生成函数（新版结构）
// ═══════════════════════════════════════════════════

/**
 * 生成完整 72 穿山龙环数组（查表法）
 *
 * 直接遍历 DRAGON_72_TABLE，8宫×9位=72个条目。
 */
export function buildAllRing72Entries(): Ring72Entry[] {
  return DRAGON_72_TABLE.map((entry, idx) => {
    const gzKey = entry.tianGan + entry.diZhi;
    const wuxing = NAYIN_FULL[gzKey] || getNayinWuxing(entry.tianGan, entry.diZhi);
    const palaceWx = PALACE_WUXING[entry.palace] || '';

    const risks: Risk[] = [];
    let available = true;
    // B5082：初值改 `null`（未判定）—— 三个分支都会赋值，默认值只防“漏分支”时静默给分
    let score: number | null = null;

    if (entry.isDaKongWang) {
      available = false;
      score = 0;
      risks.push({ type: '空亡', severity: '严重' });
    } else if (entry.isZhengKongWang) {
      available = false;
      score = 10;
      risks.push({ type: '空亡', severity: '严重' });
    } else {
      score = scoreDragon72Ring(wuxing, palaceWx, false, false);
    }

    return {
      name: entry.name,
      wuxing,
      palace: entry.palace,
      tianGan: entry.tianGan,
      diZhi: entry.diZhi,
      position: idx,
      isDaKongWang: entry.isDaKongWang,
      isZhengKongWang: entry.isZhengKongWang,
      risks,
      score,
      available,
    };
  });
}

/**
 * 生成完整 120 分金环数组（查表法）
 *
 * 直接遍历 FENJIN_120_TABLE，24山×5分金=120个条目。
 */
export function buildAllRing120Entries(): Ring120Entry[] {
  return FENJIN_120_TABLE.map((entry) => {
    const risks: Risk[] = [];
    let score = 50;
    let yunYunLevel: string | undefined;

    if (!entry.available) {
      if (entry.position === 3) {
        risks.push({ type: '空亡', severity: '严重' });
        score = 5;
      } else {
        risks.push({ type: '孤虚', severity: '中等' });
        score = 15;
      }
    } else {
      // 使用三元九运元运评分（纳甲体系：分金地支→九星映射）
      const fenjinName = entry.tianGan + entry.diZhi;
      const fjResult = scoreFenjin120Ring(fenjinName, true);
      score = fjResult.score;
      yunYunLevel = fjResult.yunYunLevel;
    }

    if (entry.isZhengKongWang) {
      risks.push({ type: '空亡', severity: '严重' });
    }

    // 计算全局60甲子序号
    const tianganIdx = TIAN_GAN.indexOf(entry.tianGan);
    const dizhiIdx = DI_ZHI.indexOf(entry.diZhi);
    const globalIndex = (tianganIdx >= 0 && dizhiIdx >= 0)
      ? ((tianganIdx * 6 + dizhiIdx * 5) % 60 + 60) % 60
      : 0;

    return {
      name: entry.name,
      wuxing: entry.nayin,
      position: entry.position,
      globalIndex,
      mountain: entry.mountain,
      risks,
      score,
      available: entry.available,
      yunYunLevel,
    };
  });
}

/**
 * 构建指定山的 FenjinDetail（新版结构）
 *
 * 从现有 getDragon72Detail / getFenjin120Detail 获取数据，
 * 组装为 FenjinDetail 接口。
 */
function buildNewFenjinDetail(mountain: string, degree: number): FenjinDetail {
  const d72 = getDragon72Detail(mountain, degree);
  const fj120 = getFenjin120Detail(mountain, degree);

  const risks: Risk[] = [];
  if (d72.isVoid) {
    const riskType: Risk['type'] = d72.voidType === '小空亡' ? '小空亡' : '空亡';
    const severity: Risk['severity'] = d72.voidType === '正空亡' || d72.voidType === '大空亡' ? '严重' : '中等';
    risks.push({ type: riskType, severity });
  }
  if (fj120.voidType === '空亡') {
    risks.push({ type: '空亡', severity: '严重' });
  } else if (fj120.voidType === '孤虚') {
    risks.push({ type: '孤虚', severity: '中等' });
  }

  return {
    mountain,
    fenjin: fj120.fenjinName + '分金',
    dragon72: (d72.isVoid ? '' : d72.dragon) + '龙',
    wuxing: fj120.wuxing,
    risks,
    score: fj120.score,
  };
}

/**
 * 构建三盘环层数据（新版结构）
 *
 * 三盘共享同一物理环（基于地盘正针），
 * 环数组相同，但各盘的 mainFenjin 引用不同。
 */
function buildRingData(): RingData {
  const ring72 = buildAllRing72Entries();
  const ring120 = buildAllRing120Entries();
  const plateData: PlateData = { ring72, ring120 };
  return {
    diPan:   plateData,
    tianPan: plateData,
    renPan:  plateData,
  };
}

// ═══════════════════════════════════════════════════
//  坐向与兼向分析
// ═══════════════════════════════════════════════════

/**
 * 坐向判定
 *
 * 偏离山中心超过 3° 则触发兼向，兼入相邻山。
 * 对面山 = (坐山索引 + 12) mod 24。
 */
export function determineSittingFacing(degree: number): SittingFacing {
  const d   = normalizeDegree(degree);
  const idx = getMountainIndex(getMountainByDegree(d));

  const sitting = TWENTY_FOUR[idx];
  const facing  = TWENTY_FOUR[(idx + 12) % 24];

  // 计算山中心度数（壬 idx0 中线=345°，子 idx1 中线=0°）
  const mountainCenter = (idx * MOUNTAIN_SPAN + 345) % 360;
  let diff = d - mountainCenter;
  // 归一化到 [-180, 180]
  if (diff > 180)  diff -= 360;
  if (diff < -180) diff += 360;

  const isJian = Math.abs(diff) > JIAN_THRESHOLD;

  if (isJian) {
    // diff > 0 偏向顺时针邻山，diff < 0 偏向逆时针邻山
    const adjacentIdx = diff > 0
      ? (idx + 1) % 24
      : (idx - 1 + 24) % 24;
    const jianSitting = TWENTY_FOUR[adjacentIdx];
    const jianFacing  = getOppositeMountain(jianSitting);
    return { sitting, facing, isJian: true, jianSitting, jianFacing };
  }

  return { sitting, facing, isJian: false };
}

/**
 * 兼向合法性检查（内部）
 *
 * 判断 sitting 是否允许兼 adjacent，基于 ALLOWED_JIAN 查表。
 */
function isAllowedJian(sitting: string, adjacent: string): boolean {
  const allowed = ALLOWED_JIAN[sitting];
  return !!allowed && allowed.includes(adjacent);
}

/**
 * 兼向详细分析
 *
 * - 偏离 > 3°：触发兼向
 * - 合法性：依据传统理气兼向对照表判定
 * - 返回兼向山名及风水提示
 */
export function analyzeJianXiang(
  sitting: string,
  _facing: string,
  degree: number,
): JianXiangResult {
  const d         = normalizeDegree(degree);
  const sittingIdx = getMountainIndex(sitting);
  if (sittingIdx < 0) {
    return {
      isJian: false, jianSitting: null, jianFacing: null,
      isLegal: false, notes: '未知坐山，无法进行兼向分析',
    };
  }

  const mountainCenter = (sittingIdx * MOUNTAIN_SPAN + 345) % 360;
  let diff = d - mountainCenter;
  if (diff > 180)  diff -= 360;
  if (diff < -180) diff += 360;

  const absDiff = Math.abs(diff);
  if (absDiff <= JIAN_THRESHOLD) {
    return {
      isJian: false,
      jianSitting: null,
      jianFacing: null,
      isLegal: true,
      notes: `正针${sitting}山，偏离${absDiff.toFixed(2)}°（≤${JIAN_THRESHOLD}°），无需兼向`,
    };
  }

  // 确定兼入的邻山
  const adjacentIdx = diff > 0
    ? (sittingIdx + 1) % 24
    : (sittingIdx - 1 + 24) % 24;
  const jianSitting = TWENTY_FOUR[adjacentIdx];
  const jianFacing  = getOppositeMountain(jianSitting);

  const legal    = isAllowedJian(sitting, jianSitting);
  const sittingG = getMountainGroup(sitting);
  const jianG    = getMountainGroup(jianSitting);
  const sameGroup = sittingG === jianG;

  const notes = legal
    ? `${sitting}兼${jianSitting}（${absDiff.toFixed(2)}°），合法兼向。`
        + `坐山属${sittingG}，兼山属${jianG}，`
        + (sameGroup ? '同组气脉相通，吉。' : '虽不同组但传统允许此兼。')
    : `${sitting}兼${jianSitting}（${absDiff.toFixed(2)}°），`
        + `传统理气不允许此兼向组合，建议调整至正针或另选合法兼向。`;

  return {
    isJian: true,
    jianSitting,
    jianFacing,
    isLegal: legal,
    notes,
  };
}

// ═══════════════════════════════════════════════════
//  分金精度增强 / 72龙空亡细分 / 三盘综合评分
// ═══════════════════════════════════════════════════

/**
 * 分金精度增强
 * 计算坐向偏离山中心的度数，判定兼向和分金可用性
 *
 * @param degree   罗盘度数（0–360）
 * @param mountain 二十四山之一
 */
export function analyzeFenjinPrecision(degree: number, mountain: string): FenjinPrecisionResult {
  const mountainIdx = getMountainIndex(mountain);
  if (mountainIdx < 0) {
    return {
      offsetFromCenter: 0,
      isJianXiang: false,
      recommendedFenjin: '',
      recommendedApproach: '取正向',
    };
  }

  const d = normalizeDegree(degree);

  // 1. 计算该山的中心度数
  const mountainCenter = (mountainIdx * MOUNTAIN_SPAN + 345) % 360;

  // 2. 计算偏离度（归一化到 [-180, 180]）
  let offset = d - mountainCenter;
  if (offset > 180)  offset -= 360;
  if (offset < -180) offset += 360;

  const absOffset = Math.abs(offset);

  // 3. 若偏离>3.5°则标记兼向
  const isJianXiang = absOffset > FENJIN_JIAN_THRESHOLD;

  // 正向分金
  const mainFenjin = get120Fenjin(mountain, d);

  if (!isJianXiang) {
    return {
      offsetFromCenter: Math.round(offset * 100) / 100,
      isJianXiang: false,
      recommendedFenjin: mainFenjin.fenjin,
      recommendedApproach: '取正向',
    };
  }

  // 4. 兼向：确定兼入的邻山
  const adjacentIdx = offset > 0
    ? (mountainIdx + 1) % 24
    : (mountainIdx - 1 + 24) % 24;
  const jianTarget = TWENTY_FOUR[adjacentIdx];

  // 同时计算正向与兼向的 120 分金可用性
  const altFenjin = get120Fenjin(jianTarget, d);

  // 对比两者，推荐更优方案
  let recommendedFenjin: string;
  let recommendedApproach: '取正向' | '取兼向' | '均可';
  if (mainFenjin.isViable && altFenjin.isViable) {
    recommendedFenjin = mainFenjin.fenjin;
    recommendedApproach = '均可';
  } else if (mainFenjin.isViable) {
    recommendedFenjin = mainFenjin.fenjin;
    recommendedApproach = '取正向';
  } else if (altFenjin.isViable) {
    recommendedFenjin = altFenjin.fenjin;
    recommendedApproach = '取兼向';
  } else {
    // 两者均不可用，回退到正向并提示后续调整
    recommendedFenjin = mainFenjin.fenjin;
    recommendedApproach = '取正向';
  }

  return {
    offsetFromCenter: Math.round(offset * 100) / 100,
    isJianXiang: true,
    jianTarget,
    recommendedFenjin,
    alternativeFenjin: altFenjin.isViable ? altFenjin.fenjin : undefined,
    recommendedApproach,
  };
}

/**
 * 72龙穿山空亡细分
 * 依据：《青囊奥语》空亡三分法
 *
 * @param tianGan   天干
 * @param globalIdx 全局龙索引（0–71）
 * @param mountain  坐山（用于小空亡五行相克判定）
 */
export function classify72DragonVoid(
  tianGan: string,
  globalIdx: number,
  mountain?: string,
): Dragon72VoidResult {
  // 正空亡：天干为戊或己 → severity -30
  if (tianGan === '戊' || tianGan === '己') {
    return {
      type: '正空亡',
      severity: -30,
      description: `${tianGan}干支为正空亡（戊己线），龙气不聚，不可用`,
    };
  }

  // 大空亡：index >= 60（超出六十甲子）→ severity -20
  if (globalIdx >= 60) {
    return {
      type: '大空亡',
      severity: -20,
      description: `第${globalIdx + 1}龙超出六十甲子，为大空亡，龙气断绝`,
    };
  }

  // 小空亡：龙与坐山五行相克 → severity -10
  if (mountain) {
    const dragonWuxing = WUXING_MAP[tianGan] || '';
    const mountainWuxing = WUXING_MAP[mountain] || '';
    if (dragonWuxing && mountainWuxing && WUXING_KE[dragonWuxing] === mountainWuxing) {
      return {
        type: '小空亡',
        severity: -10,
        description: `${tianGan}龙五行属${dragonWuxing}，坐山${mountain}属${mountainWuxing}，龙克山为小空亡`,
      };
    }
    if (dragonWuxing && mountainWuxing && WUXING_KE[mountainWuxing] === dragonWuxing) {
      return {
        type: '小空亡',
        severity: -10,
        description: `${tianGan}龙五行属${dragonWuxing}，坐山${mountain}属${mountainWuxing}，山克龙为小空亡`,
      };
    }
  }

  return {
    type: '可用',
    severity: 0,
    description: `${tianGan}干支龙气可用`,
  };
}

// ═══════════════════════════════════════════════════
//  环层数据填充函数
// ═══════════════════════════════════════════════════

/** 获取纳音五行（从天干地支查 NAYIN_WUXING 表） */
function getNayinWuxing(tianGan: string, diZhi: string): string {
  return NAYIN_WUXING[tianGan + diZhi] || '';
}

/** 五行相生关系（A生B） */
const WUXING_SHENGKE: Record<string, string> = {
  '木': '火', '火': '土', '土': '金', '金': '水', '水': '木',
};

/**
 * 120分金元运评分（确定性算法）
 *
 * 依据：三元九运体系
 * 当前运（2024-2043）= 下元九运，九紫离火当旺
 *
 * 九星旺衰五态：
 * - 当运星 = 旺气（最吉，90-100分）
 * - 未来星 = 生气（次吉，75-85分）
 * - 刚过星 = 退气（中性偏凶，40-50分）
 * - 过久星 = 煞气（凶，20-30分）
 * - 最远星 = 死气（大凶，0-10分）
 *
 */

/**
 * 分金diZhi到九星映射（纳甲体系）
 * 专用于120分金元运评分，与MOUNTAIN_TO_STAR（后天八卦三山分组）不同
 * 依据：传统纳甲配卦体系
 */
const FENJIN_DIZHI_TO_STAR: Record<string, number> = {
  '子': 1, '癸': 1, '丑': 8,   // 坎宫→艮宫过渡（丑属艮宫）
  '艮': 8, '寅': 8, '甲': 8,   // 艮宫
  '卯': 3, '乙': 3, '辰': 3,   // 震宫
  '巽': 4, '巳': 4, '丙': 4,   // 巽宫
  '午': 9, '丁': 9, '未': 9,   // 离宫
  '坤': 2, '申': 2, '庚': 2,   // 坤宫
  '酉': 7, '辛': 7, '戌': 7,   // 兑宫
  '乾': 6, '亥': 6, '壬': 6,   // 乾宫
};

/**
 * 计算九星在当前元运下的旺衰等级（mod 9循环距离）
 *
 * 关键公式：dist = ((starNum - currentYun + 9) % 9)
 * - dist=0 → 旺（当运）
 * - dist=1 → 相（生气）
 * - dist=2 → 休（退气）
 * - dist=3 → 囚（煞气）
 * - dist≥4 → 废（死气）
 */
function getYunYunLevel(starNum: number, currentYun: number): { level: string; score: number } {
  const dist = ((starNum - currentYun + 9) % 9);
  if (dist === 0) return { level: '旺', score: 98 };  // 当运
  if (dist === 1) return { level: '相', score: 85 };  // 生气
  if (dist === 2) return { level: '休', score: 60 };  // 退气
  if (dist === 3) return { level: '囚', score: 35 };  // 煞气
  return { level: '废', score: 10 };                   // dist >= 4, 死气
}

function scoreFenjin120Ring(fenjinName: string, isAvailable: boolean, voidType?: string, year?: number): { score: number; yunYunLevel: string } {
  if (!isAvailable) {
    if (voidType === '空亡') return { score: 5, yunYunLevel: '空亡' };
    if (voidType === '孤虚') return { score: 15, yunYunLevel: '孤虚' };
    return { score: 10, yunYunLevel: '不可用' };
  }
  const diZhi = fenjinName.charAt(1); // 第二个字符是地支
  const starNum = FENJIN_DIZHI_TO_STAR[diZhi] || 5;
  const currentYun = getCurrentYun(year);
  const { level, score } = getYunYunLevel(starNum, currentYun);
  return { score, yunYunLevel: level };
}

/**
 * 生成120分金环完整数据（24山 × 5分金 = 120条）
 *
 * 算法：
 * - 每山5个分金共享同一地支，天干按步长2递推
 * - 六十甲子序号 = (mountainIdx × 5 + 5 + pos × 12) mod 60
 * - position 2/4 可用，1/5 孤虚，3 空亡
 * - 天干为戊/己 → 正空亡风险
 *
 * @param _plate        盘面类型（保留参数）
 * @param _degreeOffset 度数偏移（保留参数）
 */
export function populateRing120(_plate: string, _degreeOffset: number): Ring120Entry[] {
  const entries: Ring120Entry[] = [];

  for (let m = 0; m < 24; m++) {
    const mountain = TWENTY_FOUR[m];
    const mountainWx = WUXING_MAP[mountain] || '';

    for (let pos = 0; pos < 5; pos++) {
      const cycleIdx = (m * 5 + 5 + pos * 12) % 60;
      const tianGan = TIAN_GAN[cycleIdx % 10];
      const diZhi = DI_ZHI[cycleIdx % 12];
      const fenjinName = `${tianGan}${diZhi}`;
      const wuxing = getNayinWuxing(tianGan, diZhi);
      const position = pos + 1; // 1-5

      // 可用性：position 2/4 可用
      const isAvailable = (position === 2 || position === 4);

      // 空亡/孤虚类型
      let voidType: '空亡' | '孤虚' | undefined;
      if (!isAvailable) {
        if (position === 3) voidType = '空亡';
        else voidType = '孤虚';
      }

      // 风险收集
      const risks: Risk[] = [];
      if (!isAvailable) {
        if (position === 3) risks.push({ type: '空亡', severity: '严重' });
        else risks.push({ type: '孤虚', severity: '中等' });
      }
      if (tianGan === '戊' || tianGan === '己') {
        risks.push({ type: '空亡', severity: '严重' });
      }

      const fjResult = scoreFenjin120Ring(fenjinName, isAvailable, voidType);

      entries.push({
        name: `${fenjinName}分金`,
        wuxing,
        position,
        globalIndex: cycleIdx,
        mountain,
        risks,
        score: fjResult.score,
        available: isAvailable,
        yunYunLevel: fjResult.yunYunLevel,
      });
    }
  }

  return entries; // 120条
}

/** 八宫五行 */
const PALACE_WUXING: Record<string, string> = {
  '坎': '水', '艮': '土', '震': '木', '巽': '木',
  '离': '火', '坤': '土', '兑': '金', '乾': '金',
};

/**
 * 72龙穿山环评分（确定性算法）
 * 基于纳音五行与宫五行关系
 * TODO: 待文献验证是否需引入元运评分体系
 */
function scoreDragon72Ring(nayinWx: string, palaceWx: string, isDaKongWang: boolean, isZhengKongWang: boolean): number | null {
  if (isDaKongWang) return 0;
  if (isZhengKongWang) return 10;
  // B5082：缺五行 ⇒ **不判定**。旧写 `return 70`，而 70 高于「龙克宫(65)」——
  // 即“不确定”排到“确定凶”之上；面板还会渲染成「平(70)」这个具体结论。
  if (!nayinWx || !palaceWx) return null;
  if (nayinWx === palaceWx) return 90;                       // 比和
  if (WUXING_SHENGKE[nayinWx] === palaceWx) return 85;       // 龙生宫
  if (WUXING_SHENGKE[palaceWx] === nayinWx) return 80;       // 宫生龙
  if (WUXING_KE[nayinWx] === palaceWx) return 65;            // 龙克宫
  if (WUXING_KE[palaceWx] === nayinWx) return 55;            // 宫克龙
  return 70;
}

/**
 * 72穿山龙 - 用户提供的精确标准数据（8宫×9位=72）
 * ○标记 = 大空亡(isDaKongWang=true)
 * 戊/己天干 = 正空亡(isZhengKongWang=true)
 */
const DRAGON_72_TABLE: Array<{
  palace: string; name: string; tianGan: string; diZhi: string;
  isDaKongWang: boolean; isZhengKongWang: boolean;
}> = [
  // ── 坎宫（9位）──
  { palace:'坎', name:'丙子龙', tianGan:'丙', diZhi:'子', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'坎', name:'戊子龙', tianGan:'戊', diZhi:'子', isDaKongWang:false, isZhengKongWang:true },
  { palace:'坎', name:'庚子龙', tianGan:'庚', diZhi:'子', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'坎', name:'壬子龙', tianGan:'壬', diZhi:'子', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坎', name:'甲子龙', tianGan:'甲', diZhi:'子', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坎', name:'乙丑龙', tianGan:'乙', diZhi:'丑', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坎', name:'丁丑龙', tianGan:'丁', diZhi:'丑', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'坎', name:'己丑龙', tianGan:'己', diZhi:'丑', isDaKongWang:false, isZhengKongWang:true },
  { palace:'坎', name:'辛丑龙', tianGan:'辛', diZhi:'丑', isDaKongWang:false, isZhengKongWang:false },
  // ── 艮宫（9位）──
  { palace:'艮', name:'癸丑龙', tianGan:'癸', diZhi:'丑', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'艮', name:'乙卯龙', tianGan:'乙', diZhi:'卯', isDaKongWang:false, isZhengKongWang:false },
  { palace:'艮', name:'丁卯龙', tianGan:'丁', diZhi:'卯', isDaKongWang:false, isZhengKongWang:false },
  { palace:'艮', name:'己卯龙', tianGan:'己', diZhi:'卯', isDaKongWang:true,  isZhengKongWang:true },
  { palace:'艮', name:'辛卯龙', tianGan:'辛', diZhi:'卯', isDaKongWang:false, isZhengKongWang:false },
  { palace:'艮', name:'癸卯龙', tianGan:'癸', diZhi:'卯', isDaKongWang:false, isZhengKongWang:false },
  { palace:'艮', name:'甲寅龙', tianGan:'甲', diZhi:'寅', isDaKongWang:false, isZhengKongWang:false },
  { palace:'艮', name:'丙寅龙', tianGan:'丙', diZhi:'寅', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'艮', name:'戊寅龙', tianGan:'戊', diZhi:'寅', isDaKongWang:false, isZhengKongWang:true },
  // ── 震宫（9位）──
  { palace:'震', name:'庚寅龙', tianGan:'庚', diZhi:'寅', isDaKongWang:false, isZhengKongWang:false },
  { palace:'震', name:'壬寅龙', tianGan:'壬', diZhi:'寅', isDaKongWang:false, isZhengKongWang:false },
  { palace:'震', name:'乙卯龙', tianGan:'乙', diZhi:'卯', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'震', name:'丁卯龙', tianGan:'丁', diZhi:'卯', isDaKongWang:false, isZhengKongWang:false },
  { palace:'震', name:'己卯龙', tianGan:'己', diZhi:'卯', isDaKongWang:false, isZhengKongWang:true },
  { palace:'震', name:'辛卯龙', tianGan:'辛', diZhi:'卯', isDaKongWang:false, isZhengKongWang:false },
  { palace:'震', name:'癸卯龙', tianGan:'癸', diZhi:'卯', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'震', name:'甲辰龙', tianGan:'甲', diZhi:'辰', isDaKongWang:false, isZhengKongWang:false },
  { palace:'震', name:'丙辰龙', tianGan:'丙', diZhi:'辰', isDaKongWang:false, isZhengKongWang:false },
  // ── 巽宫（9位）──
  { palace:'巽', name:'戊辰龙', tianGan:'戊', diZhi:'辰', isDaKongWang:true,  isZhengKongWang:true },
  { palace:'巽', name:'庚辰龙', tianGan:'庚', diZhi:'辰', isDaKongWang:false, isZhengKongWang:false },
  { palace:'巽', name:'壬辰龙', tianGan:'壬', diZhi:'辰', isDaKongWang:false, isZhengKongWang:false },
  { palace:'巽', name:'乙巳龙', tianGan:'乙', diZhi:'巳', isDaKongWang:false, isZhengKongWang:false },
  { palace:'巽', name:'丁巳龙', tianGan:'丁', diZhi:'巳', isDaKongWang:false, isZhengKongWang:false },
  { palace:'巽', name:'己巳龙', tianGan:'己', diZhi:'巳', isDaKongWang:true,  isZhengKongWang:true },
  { palace:'巽', name:'辛巳龙', tianGan:'辛', diZhi:'巳', isDaKongWang:false, isZhengKongWang:false },
  { palace:'巽', name:'癸巳龙', tianGan:'癸', diZhi:'巳', isDaKongWang:false, isZhengKongWang:false },
  { palace:'巽', name:'甲午龙', tianGan:'甲', diZhi:'午', isDaKongWang:true,  isZhengKongWang:false },
  // ── 离宫（9位）──
  { palace:'离', name:'丙午龙', tianGan:'丙', diZhi:'午', isDaKongWang:false, isZhengKongWang:false },
  { palace:'离', name:'戊午龙', tianGan:'戊', diZhi:'午', isDaKongWang:false, isZhengKongWang:true },
  { palace:'离', name:'庚午龙', tianGan:'庚', diZhi:'午', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'离', name:'壬午龙', tianGan:'壬', diZhi:'午', isDaKongWang:false, isZhengKongWang:false },
  { palace:'离', name:'甲午龙', tianGan:'甲', diZhi:'午', isDaKongWang:false, isZhengKongWang:false },
  { palace:'离', name:'乙未龙', tianGan:'乙', diZhi:'未', isDaKongWang:false, isZhengKongWang:false },
  { palace:'离', name:'丁未龙', tianGan:'丁', diZhi:'未', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'离', name:'己未龙', tianGan:'己', diZhi:'未', isDaKongWang:false, isZhengKongWang:true },
  { palace:'离', name:'辛未龙', tianGan:'辛', diZhi:'未', isDaKongWang:false, isZhengKongWang:false },
  // ── 坤宫（9位）──
  { palace:'坤', name:'癸未龙', tianGan:'癸', diZhi:'未', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'坤', name:'乙酉龙', tianGan:'乙', diZhi:'酉', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坤', name:'丁酉龙', tianGan:'丁', diZhi:'酉', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坤', name:'己酉龙', tianGan:'己', diZhi:'酉', isDaKongWang:true,  isZhengKongWang:true },
  { palace:'坤', name:'辛酉龙', tianGan:'辛', diZhi:'酉', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坤', name:'癸酉龙', tianGan:'癸', diZhi:'酉', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坤', name:'甲申龙', tianGan:'甲', diZhi:'申', isDaKongWang:false, isZhengKongWang:false },
  { palace:'坤', name:'丙申龙', tianGan:'丙', diZhi:'申', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'坤', name:'戊申龙', tianGan:'戊', diZhi:'申', isDaKongWang:false, isZhengKongWang:true },
  // ── 兑宫（9位）──
  { palace:'兑', name:'庚申龙', tianGan:'庚', diZhi:'申', isDaKongWang:false, isZhengKongWang:false },
  { palace:'兑', name:'壬申龙', tianGan:'壬', diZhi:'申', isDaKongWang:false, isZhengKongWang:false },
  { palace:'兑', name:'乙酉龙', tianGan:'乙', diZhi:'酉', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'兑', name:'丁酉龙', tianGan:'丁', diZhi:'酉', isDaKongWang:false, isZhengKongWang:false },
  { palace:'兑', name:'己酉龙', tianGan:'己', diZhi:'酉', isDaKongWang:false, isZhengKongWang:true },
  { palace:'兑', name:'辛酉龙', tianGan:'辛', diZhi:'酉', isDaKongWang:false, isZhengKongWang:false },
  { palace:'兑', name:'癸酉龙', tianGan:'癸', diZhi:'酉', isDaKongWang:true,  isZhengKongWang:false },
  { palace:'兑', name:'甲戌龙', tianGan:'甲', diZhi:'戌', isDaKongWang:false, isZhengKongWang:false },
  { palace:'兑', name:'丙戌龙', tianGan:'丙', diZhi:'戌', isDaKongWang:false, isZhengKongWang:false },
  // ── 乾宫（9位）──
  { palace:'乾', name:'戊戌龙', tianGan:'戊', diZhi:'戌', isDaKongWang:true,  isZhengKongWang:true },
  { palace:'乾', name:'庚戌龙', tianGan:'庚', diZhi:'戌', isDaKongWang:false, isZhengKongWang:false },
  { palace:'乾', name:'壬戌龙', tianGan:'壬', diZhi:'戌', isDaKongWang:false, isZhengKongWang:false },
  { palace:'乾', name:'乙亥龙', tianGan:'乙', diZhi:'亥', isDaKongWang:false, isZhengKongWang:false },
  { palace:'乾', name:'丁亥龙', tianGan:'丁', diZhi:'亥', isDaKongWang:false, isZhengKongWang:false },
  { palace:'乾', name:'己亥龙', tianGan:'己', diZhi:'亥', isDaKongWang:true,  isZhengKongWang:true },
  { palace:'乾', name:'辛亥龙', tianGan:'辛', diZhi:'亥', isDaKongWang:false, isZhengKongWang:false },
  { palace:'乾', name:'癸亥龙', tianGan:'癸', diZhi:'亥', isDaKongWang:false, isZhengKongWang:false },
  { palace:'乾', name:'甲子龙', tianGan:'甲', diZhi:'子', isDaKongWang:true,  isZhengKongWang:false },
];

/**
 * 120分金 - 用户提供的精确标准数据（24山×5=120）
 * 每山5个分金，position 2/4可用，1/3/5不可用
 * 戊/己天干为正空亡
 */
const FENJIN_120_TABLE: Array<{
  mountain: string; name: string; tianGan: string; diZhi: string;
  nayin: string; position: number; available: boolean;
  isZhengKongWang: boolean;
}> = [
  // 坎宫-壬山
  { mountain:'壬', name:'己巳分金', tianGan:'己', diZhi:'巳', nayin:'大林木', position:1, available:false, isZhengKongWang:true },
  { mountain:'壬', name:'乙巳分金', tianGan:'乙', diZhi:'巳', nayin:'覆灯火', position:2, available:true,  isZhengKongWang:false },
  { mountain:'壬', name:'辛巳分金', tianGan:'辛', diZhi:'巳', nayin:'白蜡金', position:3, available:false, isZhengKongWang:false },
  { mountain:'壬', name:'丁巳分金', tianGan:'丁', diZhi:'巳', nayin:'沙中土', position:4, available:true,  isZhengKongWang:false },
  { mountain:'壬', name:'癸巳分金', tianGan:'癸', diZhi:'巳', nayin:'长流水', position:5, available:false, isZhengKongWang:false },
  // 坎宫-子山
  { mountain:'子', name:'甲子分金', tianGan:'甲', diZhi:'子', nayin:'海中金', position:1, available:false, isZhengKongWang:false },
  { mountain:'子', name:'戊子分金', tianGan:'戊', diZhi:'子', nayin:'霹雳火', position:2, available:true,  isZhengKongWang:true },
  { mountain:'子', name:'庚子分金', tianGan:'庚', diZhi:'子', nayin:'壁上土', position:3, available:false, isZhengKongWang:false },
  { mountain:'子', name:'丙子分金', tianGan:'丙', diZhi:'子', nayin:'涧下水', position:4, available:true,  isZhengKongWang:false },
  { mountain:'子', name:'壬子分金', tianGan:'壬', diZhi:'子', nayin:'桑柘木', position:5, available:false, isZhengKongWang:false },
  // 坎宫-癸山
  { mountain:'癸', name:'丙子分金', tianGan:'丙', diZhi:'子', nayin:'涧下水', position:1, available:false, isZhengKongWang:false },
  { mountain:'癸', name:'庚子分金', tianGan:'庚', diZhi:'子', nayin:'壁上土', position:2, available:true,  isZhengKongWang:false },
  { mountain:'癸', name:'甲子分金', tianGan:'甲', diZhi:'子', nayin:'海中金', position:3, available:false, isZhengKongWang:false },
  { mountain:'癸', name:'戊子分金', tianGan:'戊', diZhi:'子', nayin:'霹雳火', position:4, available:true,  isZhengKongWang:true },
  { mountain:'癸', name:'壬子分金', tianGan:'壬', diZhi:'子', nayin:'桑柘木', position:5, available:false, isZhengKongWang:false },
  // 艮宫-丑山
  { mountain:'丑', name:'乙丑分金', tianGan:'乙', diZhi:'丑', nayin:'海中金', position:1, available:false, isZhengKongWang:false },
  { mountain:'丑', name:'辛丑分金', tianGan:'辛', diZhi:'丑', nayin:'壁上土', position:2, available:true,  isZhengKongWang:false },
  { mountain:'丑', name:'丁丑分金', tianGan:'丁', diZhi:'丑', nayin:'涧下水', position:3, available:false, isZhengKongWang:false },
  { mountain:'丑', name:'癸丑分金', tianGan:'癸', diZhi:'丑', nayin:'桑柘木', position:4, available:true,  isZhengKongWang:false },
  { mountain:'丑', name:'己丑分金', tianGan:'己', diZhi:'丑', nayin:'霹雳火', position:5, available:false, isZhengKongWang:true },
  // 艮宫-艮山
  { mountain:'艮', name:'丁丑分金', tianGan:'丁', diZhi:'丑', nayin:'涧下水', position:1, available:false, isZhengKongWang:false },
  { mountain:'艮', name:'癸丑分金', tianGan:'癸', diZhi:'丑', nayin:'桑柘木', position:2, available:true,  isZhengKongWang:false },
  { mountain:'艮', name:'辛丑分金', tianGan:'辛', diZhi:'丑', nayin:'壁上土', position:3, available:false, isZhengKongWang:false },
  { mountain:'艮', name:'乙丑分金', tianGan:'乙', diZhi:'丑', nayin:'海中金', position:4, available:true,  isZhengKongWang:false },
  { mountain:'艮', name:'己丑分金', tianGan:'己', diZhi:'丑', nayin:'霹雳火', position:5, available:false, isZhengKongWang:true },
  // 艮宫-寅山
  { mountain:'寅', name:'丙寅分金', tianGan:'丙', diZhi:'寅', nayin:'炉中火', position:1, available:false, isZhengKongWang:false },
  { mountain:'寅', name:'庚寅分金', tianGan:'庚', diZhi:'寅', nayin:'松柏木', position:2, available:true,  isZhengKongWang:false },
  { mountain:'寅', name:'甲寅分金', tianGan:'甲', diZhi:'寅', nayin:'大溪水', position:3, available:false, isZhengKongWang:false },
  { mountain:'寅', name:'戊寅分金', tianGan:'戊', diZhi:'寅', nayin:'城头土', position:4, available:true,  isZhengKongWang:true },
  { mountain:'寅', name:'壬寅分金', tianGan:'壬', diZhi:'寅', nayin:'金箔金', position:5, available:false, isZhengKongWang:false },
  // 震宫-甲山
  { mountain:'甲', name:'丙寅分金', tianGan:'丙', diZhi:'寅', nayin:'炉中火', position:1, available:false, isZhengKongWang:false },
  { mountain:'甲', name:'庚寅分金', tianGan:'庚', diZhi:'寅', nayin:'松柏木', position:2, available:true,  isZhengKongWang:false },
  { mountain:'甲', name:'甲寅分金', tianGan:'甲', diZhi:'寅', nayin:'大溪水', position:3, available:false, isZhengKongWang:false },
  { mountain:'甲', name:'戊寅分金', tianGan:'戊', diZhi:'寅', nayin:'城头土', position:4, available:true,  isZhengKongWang:true },
  { mountain:'甲', name:'壬寅分金', tianGan:'壬', diZhi:'寅', nayin:'金箔金', position:5, available:false, isZhengKongWang:false },
  // 震宫-卯山
  { mountain:'卯', name:'乙卯分金', tianGan:'乙', diZhi:'卯', nayin:'大溪水', position:1, available:false, isZhengKongWang:false },
  { mountain:'卯', name:'辛卯分金', tianGan:'辛', diZhi:'卯', nayin:'松柏木', position:2, available:true,  isZhengKongWang:false },
  { mountain:'卯', name:'丁卯分金', tianGan:'丁', diZhi:'卯', nayin:'炉中火', position:3, available:false, isZhengKongWang:false },
  { mountain:'卯', name:'癸卯分金', tianGan:'癸', diZhi:'卯', nayin:'金箔金', position:4, available:true,  isZhengKongWang:false },
  { mountain:'卯', name:'己卯分金', tianGan:'己', diZhi:'卯', nayin:'城头土', position:5, available:false, isZhengKongWang:true },
  // 震宫-乙山
  { mountain:'乙', name:'丁卯分金', tianGan:'丁', diZhi:'卯', nayin:'炉中火', position:1, available:false, isZhengKongWang:false },
  { mountain:'乙', name:'辛卯分金', tianGan:'辛', diZhi:'卯', nayin:'松柏木', position:2, available:true,  isZhengKongWang:false },
  { mountain:'乙', name:'乙卯分金', tianGan:'乙', diZhi:'卯', nayin:'大溪水', position:3, available:false, isZhengKongWang:false },
  { mountain:'乙', name:'己卯分金', tianGan:'己', diZhi:'卯', nayin:'城头土', position:4, available:true,  isZhengKongWang:true },
  { mountain:'乙', name:'癸卯分金', tianGan:'癸', diZhi:'卯', nayin:'金箔金', position:5, available:false, isZhengKongWang:false },
  // 巽宫-辰山
  { mountain:'辰', name:'丙辰分金', tianGan:'丙', diZhi:'辰', nayin:'沙中土', position:1, available:false, isZhengKongWang:false },
  { mountain:'辰', name:'庚辰分金', tianGan:'庚', diZhi:'辰', nayin:'白蜡金', position:2, available:true,  isZhengKongWang:false },
  { mountain:'辰', name:'甲辰分金', tianGan:'甲', diZhi:'辰', nayin:'覆灯火', position:3, available:false, isZhengKongWang:false },
  { mountain:'辰', name:'戊辰分金', tianGan:'戊', diZhi:'辰', nayin:'大林木', position:4, available:true,  isZhengKongWang:true },
  { mountain:'辰', name:'壬辰分金', tianGan:'壬', diZhi:'辰', nayin:'长流水', position:5, available:false, isZhengKongWang:false },
  // 巽宫-巽山
  { mountain:'巽', name:'戊辰分金', tianGan:'戊', diZhi:'辰', nayin:'大林木', position:1, available:false, isZhengKongWang:true },
  { mountain:'巽', name:'庚辰分金', tianGan:'庚', diZhi:'辰', nayin:'白蜡金', position:2, available:true,  isZhengKongWang:false },
  { mountain:'巽', name:'丙辰分金', tianGan:'丙', diZhi:'辰', nayin:'沙中土', position:3, available:false, isZhengKongWang:false },
  { mountain:'巽', name:'壬辰分金', tianGan:'壬', diZhi:'辰', nayin:'长流水', position:4, available:true,  isZhengKongWang:false },
  { mountain:'巽', name:'甲辰分金', tianGan:'甲', diZhi:'辰', nayin:'覆灯火', position:5, available:false, isZhengKongWang:false },
  // 巽宫-巳山
  { mountain:'巳', name:'辛巳分金', tianGan:'辛', diZhi:'巳', nayin:'白蜡金', position:1, available:false, isZhengKongWang:false },
  { mountain:'巳', name:'乙巳分金', tianGan:'乙', diZhi:'巳', nayin:'覆灯火', position:2, available:true,  isZhengKongWang:false },
  { mountain:'巳', name:'丁巳分金', tianGan:'丁', diZhi:'巳', nayin:'沙中土', position:3, available:false, isZhengKongWang:false },
  { mountain:'巳', name:'癸巳分金', tianGan:'癸', diZhi:'巳', nayin:'长流水', position:4, available:true,  isZhengKongWang:false },
  { mountain:'巳', name:'己巳分金', tianGan:'己', diZhi:'巳', nayin:'大林木', position:5, available:false, isZhengKongWang:true },
  // 离宫-丙山
  { mountain:'丙', name:'辛巳分金', tianGan:'辛', diZhi:'巳', nayin:'白蜡金', position:1, available:false, isZhengKongWang:false },
  { mountain:'丙', name:'乙巳分金', tianGan:'乙', diZhi:'巳', nayin:'覆灯火', position:2, available:true,  isZhengKongWang:false },
  { mountain:'丙', name:'丁巳分金', tianGan:'丁', diZhi:'巳', nayin:'沙中土', position:3, available:false, isZhengKongWang:false },
  { mountain:'丙', name:'己巳分金', tianGan:'己', diZhi:'巳', nayin:'大林木', position:4, available:true,  isZhengKongWang:true },
  { mountain:'丙', name:'癸巳分金', tianGan:'癸', diZhi:'巳', nayin:'长流水', position:5, available:false, isZhengKongWang:false },
  // 离宫-午山
  { mountain:'午', name:'庚午分金', tianGan:'庚', diZhi:'午', nayin:'路旁土', position:1, available:false, isZhengKongWang:false },
  { mountain:'午', name:'甲午分金', tianGan:'甲', diZhi:'午', nayin:'沙中金', position:2, available:true,  isZhengKongWang:false },
  { mountain:'午', name:'丙午分金', tianGan:'丙', diZhi:'午', nayin:'天河水', position:3, available:false, isZhengKongWang:false },
  { mountain:'午', name:'戊午分金', tianGan:'戊', diZhi:'午', nayin:'天上火', position:4, available:true,  isZhengKongWang:true },
  { mountain:'午', name:'壬午分金', tianGan:'壬', diZhi:'午', nayin:'杨柳木', position:5, available:false, isZhengKongWang:false },
  // 离宫-丁山
  { mountain:'丁', name:'庚午分金', tianGan:'庚', diZhi:'午', nayin:'路旁土', position:1, available:false, isZhengKongWang:false },
  { mountain:'丁', name:'甲午分金', tianGan:'甲', diZhi:'午', nayin:'沙中金', position:2, available:true,  isZhengKongWang:false },
  { mountain:'丁', name:'丙午分金', tianGan:'丙', diZhi:'午', nayin:'天河水', position:3, available:false, isZhengKongWang:false },
  { mountain:'丁', name:'戊午分金', tianGan:'戊', diZhi:'午', nayin:'天上火', position:4, available:true,  isZhengKongWang:true },
  { mountain:'丁', name:'壬午分金', tianGan:'壬', diZhi:'午', nayin:'杨柳木', position:5, available:false, isZhengKongWang:false },
  // 坤宫-未山
  { mountain:'未', name:'辛未分金', tianGan:'辛', diZhi:'未', nayin:'路旁土', position:1, available:false, isZhengKongWang:false },
  { mountain:'未', name:'乙未分金', tianGan:'乙', diZhi:'未', nayin:'沙中金', position:2, available:true,  isZhengKongWang:false },
  { mountain:'未', name:'丁未分金', tianGan:'丁', diZhi:'未', nayin:'天河水', position:3, available:false, isZhengKongWang:false },
  { mountain:'未', name:'己未分金', tianGan:'己', diZhi:'未', nayin:'天上火', position:4, available:true,  isZhengKongWang:true },
  { mountain:'未', name:'癸未分金', tianGan:'癸', diZhi:'未', nayin:'杨柳木', position:5, available:false, isZhengKongWang:false },
  // 坤宫-坤山
  { mountain:'坤', name:'辛未分金', tianGan:'辛', diZhi:'未', nayin:'路旁土', position:1, available:false, isZhengKongWang:false },
  { mountain:'坤', name:'乙未分金', tianGan:'乙', diZhi:'未', nayin:'沙中金', position:2, available:true,  isZhengKongWang:false },
  { mountain:'坤', name:'丁未分金', tianGan:'丁', diZhi:'未', nayin:'天河水', position:3, available:false, isZhengKongWang:false },
  { mountain:'坤', name:'己未分金', tianGan:'己', diZhi:'未', nayin:'天上火', position:4, available:true,  isZhengKongWang:true },
  { mountain:'坤', name:'癸未分金', tianGan:'癸', diZhi:'未', nayin:'杨柳木', position:5, available:false, isZhengKongWang:false },
  // 坤宫-申山
  { mountain:'申', name:'壬申分金', tianGan:'壬', diZhi:'申', nayin:'剑锋金', position:1, available:false, isZhengKongWang:false },
  { mountain:'申', name:'丙申分金', tianGan:'丙', diZhi:'申', nayin:'山下火', position:2, available:true,  isZhengKongWang:false },
  { mountain:'申', name:'庚申分金', tianGan:'庚', diZhi:'申', nayin:'石榴木', position:3, available:false, isZhengKongWang:false },
  { mountain:'申', name:'甲申分金', tianGan:'甲', diZhi:'申', nayin:'泉中水', position:4, available:true,  isZhengKongWang:false },
  { mountain:'申', name:'戊申分金', tianGan:'戊', diZhi:'申', nayin:'大驿土', position:5, available:false, isZhengKongWang:true },
  // 兑宫-庚山
  { mountain:'庚', name:'壬申分金', tianGan:'壬', diZhi:'申', nayin:'剑锋金', position:1, available:false, isZhengKongWang:false },
  { mountain:'庚', name:'丙申分金', tianGan:'丙', diZhi:'申', nayin:'山下火', position:2, available:true,  isZhengKongWang:false },
  { mountain:'庚', name:'庚申分金', tianGan:'庚', diZhi:'申', nayin:'石榴木', position:3, available:false, isZhengKongWang:false },
  { mountain:'庚', name:'甲申分金', tianGan:'甲', diZhi:'申', nayin:'泉中水', position:4, available:true,  isZhengKongWang:false },
  { mountain:'庚', name:'戊申分金', tianGan:'戊', diZhi:'申', nayin:'大驿土', position:5, available:false, isZhengKongWang:true },
  // 兑宫-酉山
  { mountain:'酉', name:'癸酉分金', tianGan:'癸', diZhi:'酉', nayin:'剑锋金', position:1, available:false, isZhengKongWang:false },
  { mountain:'酉', name:'丁酉分金', tianGan:'丁', diZhi:'酉', nayin:'山下火', position:2, available:true,  isZhengKongWang:false },
  { mountain:'酉', name:'辛酉分金', tianGan:'辛', diZhi:'酉', nayin:'石榴木', position:3, available:false, isZhengKongWang:false },
  { mountain:'酉', name:'乙酉分金', tianGan:'乙', diZhi:'酉', nayin:'泉中水', position:4, available:true,  isZhengKongWang:false },
  { mountain:'酉', name:'己酉分金', tianGan:'己', diZhi:'酉', nayin:'大驿土', position:5, available:false, isZhengKongWang:true },
  // 兑宫-辛山
  { mountain:'辛', name:'癸酉分金', tianGan:'癸', diZhi:'酉', nayin:'剑锋金', position:1, available:false, isZhengKongWang:false },
  { mountain:'辛', name:'丁酉分金', tianGan:'丁', diZhi:'酉', nayin:'山下火', position:2, available:true,  isZhengKongWang:false },
  { mountain:'辛', name:'辛酉分金', tianGan:'辛', diZhi:'酉', nayin:'石榴木', position:3, available:false, isZhengKongWang:false },
  { mountain:'辛', name:'乙酉分金', tianGan:'乙', diZhi:'酉', nayin:'泉中水', position:4, available:true,  isZhengKongWang:false },
  { mountain:'辛', name:'己酉分金', tianGan:'己', diZhi:'酉', nayin:'大驿土', position:5, available:false, isZhengKongWang:true },
  // 乾宫-戌山
  { mountain:'戌', name:'甲戌分金', tianGan:'甲', diZhi:'戌', nayin:'山头火', position:1, available:false, isZhengKongWang:false },
  { mountain:'戌', name:'丙戌分金', tianGan:'丙', diZhi:'戌', nayin:'屋上土', position:2, available:true,  isZhengKongWang:false },
  { mountain:'戌', name:'庚戌分金', tianGan:'庚', diZhi:'戌', nayin:'钗钏金', position:3, available:false, isZhengKongWang:false },
  { mountain:'戌', name:'戊戌分金', tianGan:'戊', diZhi:'戌', nayin:'平地木', position:4, available:true,  isZhengKongWang:true },
  { mountain:'戌', name:'壬戌分金', tianGan:'壬', diZhi:'戌', nayin:'大海水', position:5, available:false, isZhengKongWang:false },
  // 乾宫-乾山
  { mountain:'乾', name:'丙戌分金', tianGan:'丙', diZhi:'戌', nayin:'屋上土', position:1, available:false, isZhengKongWang:false },
  { mountain:'乾', name:'庚戌分金', tianGan:'庚', diZhi:'戌', nayin:'钗钏金', position:2, available:true,  isZhengKongWang:false },
  { mountain:'乾', name:'甲戌分金', tianGan:'甲', diZhi:'戌', nayin:'山头火', position:3, available:false, isZhengKongWang:false },
  { mountain:'乾', name:'戊戌分金', tianGan:'戊', diZhi:'戌', nayin:'平地木', position:4, available:true,  isZhengKongWang:true },
  { mountain:'乾', name:'壬戌分金', tianGan:'壬', diZhi:'戌', nayin:'大海水', position:5, available:false, isZhengKongWang:false },
  // 乾宫-亥山
  { mountain:'亥', name:'乙亥分金', tianGan:'乙', diZhi:'亥', nayin:'山头火', position:1, available:false, isZhengKongWang:false },
  { mountain:'亥', name:'丁亥分金', tianGan:'丁', diZhi:'亥', nayin:'屋上土', position:2, available:true,  isZhengKongWang:false },
  { mountain:'亥', name:'辛亥分金', tianGan:'辛', diZhi:'亥', nayin:'钗钏金', position:3, available:false, isZhengKongWang:false },
  { mountain:'亥', name:'己亥分金', tianGan:'己', diZhi:'亥', nayin:'平地木', position:4, available:true,  isZhengKongWang:true },
  { mountain:'亥', name:'癸亥分金', tianGan:'癸', diZhi:'亥', nayin:'大海水', position:5, available:false, isZhengKongWang:false },
];

/**
 * 生成72穿山龙环完整数据（8宫 × 9位 = 72条）
 *
 * 使用静态数据（用户提供精确72龙配置）动态计算纳音五行、风险和评分。
 *
 * @param _plate        盘面类型（保留参数）
 * @param _degreeOffset 度数偏移（保留参数）
 */
export function populateRing72(_plate: string, _degreeOffset: number): Ring72Entry[] {
  return DRAGON_72_TABLE.map((d, idx) => {
    const name = d.name;
    const gzKey = d.tianGan + d.diZhi;
    const wuxing = NAYIN_FULL[gzKey] || getNayinWuxing(d.tianGan, d.diZhi);
    const palaceWx = PALACE_WUXING[d.palace] || '';

    const risks: Risk[] = [];
    let available = true;
    // B5082：初值改 `null`（未判定）—— 三个分支都会赋值，默认值只防“漏分支”时静默给分
    let score: number | null = null;

    if (d.isDaKongWang) {
      available = false;
      score = 0;
      risks.push({ type: '空亡', severity: '严重' });
    } else if (d.isZhengKongWang) {
      available = false;
      score = 10;
      risks.push({ type: '空亡', severity: '严重' });
    } else {
      score = scoreDragon72Ring(wuxing, palaceWx, false, false);
    }

    return {
      name,
      wuxing,
      palace: d.palace,
      tianGan: d.tianGan,
      diZhi: d.diZhi,
      position: idx,
      isDaKongWang: d.isDaKongWang,
      isZhengKongWang: d.isZhengKongWang,
      risks,
      score,
      available,
    };
  });
}

// ═══════════════════════════════════════════════════
//  完整罗盘分析
// ═══════════════════════════════════════════════════
function scoreMountain(mountain: string, context: 'sitting' | 'water' | 'sand'): number {
  let score = 50;
  const group = getMountainGroup(mountain);

  // 基础分：同组为吉
  if (context === 'sitting') {
    // 地盘坐向：天元龙最吉，人元龙次之，地元龙再次
    if (mountain === '子' || mountain === '午' || mountain === '卯' || mountain === '酉') {
      score += 15; // 四正位，气场纯正
    } else if (mountain === '乾' || mountain === '坤' || mountain === '艮' || mountain === '巽') {
      score += 12; // 四维位，气场稳定
    } else {
      score += 8;  // 天干位
    }
  } else if (context === 'water') {
    // 天盘纳水：水口宜在衰方
    const waterFavorable = ['壬', '子', '癸', '乾', '亥'];
    if (waterFavorable.includes(mountain)) score += 15;
    else score += 5;
  } else {
    // 人盘消砂：砂宜在生旺方
    const sandFavorable = ['甲', '卯', '乙', '丙', '午', '丁'];
    if (sandFavorable.includes(mountain)) score += 15;
    else if (group === 'bagua') score += 10;
    else score += 5;
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * 三盘综合评分
 * 整合地盘、天盘、人盘的吉凶评分
 *
 * @param degree          罗盘度数（0–360）
 * @param waterDirection  水口方位角度（可选，用于天盘纳水评分）
 * @param sandDirections  砂峰方位角度数组（可选，用于人盘消砂评分）
 */
export function analyzeThreePlates(
  degree: number,
  waterDirection?: number,
  sandDirections?: number[],
): ThreePlatesResult {
  const d = normalizeDegree(degree);
  const plates = calculateThreePlates(d);

  // 地盘评分（权重 40%）—— 坐向吉凶
  const diScore = scoreMountain(plates.earthPlate, 'sitting');

  // 天盘评分（权重 35%）—— 纳水吉凶
  let tianScore: number;
  if (waterDirection !== undefined) {
    const waterPlate = calculateThreePlates(normalizeDegree(waterDirection));
    tianScore = scoreMountain(waterPlate.heavenPlate, 'water');
  } else {
    tianScore = scoreMountain(plates.heavenPlate, 'water');
  }

  // 人盘评分（权重 25%）—— 消砂吉凶
  let renScore: number;
  if (sandDirections && sandDirections.length > 0) {
    // 取所有砂峰方位的人盘山评分平均值
    const sandScores = sandDirections.map(sd => {
      const sandPlate = calculateThreePlates(normalizeDegree(sd));
      return scoreMountain(sandPlate.humanPlate, 'sand');
    });
    renScore = Math.round(sandScores.reduce((a, b) => a + b, 0) / sandScores.length);
  } else {
    renScore = scoreMountain(plates.humanPlate, 'sand');
  }

  // 综合分 = 地盘×0.40 + 天盘×0.35 + 人盘×0.25
  const combined = Math.round(diScore * 0.40 + tianScore * 0.35 + renScore * 0.25);

  // 三盘全吉：每盘分数均≥60
  const allAuspicious = diScore >= 60 && tianScore >= 60 && renScore >= 60;

  // 三元龙一致性检查：坐山与朝向应同属一个元龙
  const sittingMountain = plates.earthPlate;
  const facingMountain = getOppositeMountain(sittingMountain);
  /**
   * B3861：**兜底值不许让"对比"变成通过**。
   *
   * 原写法两侧各自 `?? '地元龙'` 后再比 —— 一旦**两侧都没解析出来**，两个兜底值相等
   * ⇒ `isConsistent = true` ⇒ 文案直接给「三元龙一致，气场纯正」。
   * 这是"缺数据"被读成"合格结论"（与 B3791「不适用必须是独立结果」同类）。
   * 现在：先判是否解析成功；任一侧缺失 ⇒ `isConsistent = false` 且文案写「无法判定（缺值）」。
   */
  const sittingDragonRaw = SANYUAN_MAP[sittingMountain];
  const facingDragonRaw = SANYUAN_MAP[facingMountain];
  const sittingDragon = sittingDragonRaw ?? traceMountainFallback('sanyuan', sittingMountain, '地元龙');
  const facingDragon = facingDragonRaw ?? traceMountainFallback('sanyuan', facingMountain, '地元龙');
  const sanyuanResolved = !!sittingDragonRaw && !!facingDragonRaw;
  const isConsistent = sanyuanResolved && sittingDragon === facingDragon;
  const sanyuanDescription = !sanyuanResolved
    ? `坐山${sittingMountain}(${sittingDragon})与朝向${facingMountain}(${facingDragon})三元龙无法判定（山名未解析，兜底值不代表结论）`
    : isConsistent
      ? `坐山${sittingMountain}(${sittingDragon})与朝向${facingMountain}(${facingDragon})三元龙一致，气场纯正`
      : `坐山${sittingMountain}(${sittingDragon})与朝向${facingMountain}(${facingDragon})三元龙不一致，气场混杂，宜调整度数`;

  return {
    diPan:   { mountain: plates.earthPlate,  score: diScore },
    tianPan: { mountain: plates.heavenPlate, score: tianScore },
    renPan:  { mountain: plates.humanPlate,  score: renScore },
    combined,
    allAuspicious,
    sanyuanConsistency: {
      sittingDragon,
      facingDragon,
      isConsistent,
      description: sanyuanDescription,
    },
  };
}

// ═══════════════════════════════════════════════════
//  完整罗盘分析
// ═══════════════════════════════════════════════════

/**
 * 完整罗盘分析
 *
 * 综合二十四山、三盘、72 龙、120 分金、兼向，
 * 输出结构化数据及中文综合摘要。
 *
 * @param degree 罗盘度数（0–360，0° = 正北/子山中线）
 */
export function analyzeLuopan(degree: number): LuopanAnalysis {
  const d        = normalizeDegree(degree);
  const plates   = calculateThreePlates(d);
  const sf       = determineSittingFacing(d);

  const dragon72  = get72Dragon(plates.earthPlate, d);
  const fj        = get120Fenjin(plates.earthPlate, d);
  const jian      = analyzeJianXiang(sf.sitting, sf.facing, d);

  // 分金精度增强
  const fenjinPrecision = analyzeFenjinPrecision(d, plates.earthPlate);

  // 72龙空亡细分：提取天干和全局索引
  const mountainIdx = getMountainIndex(plates.earthPlate);
  const mountainStart = ((mountainIdx * MOUNTAIN_SPAN) + 337.5) % 360;
  let localDegree = d - mountainStart;
  if (localDegree < 0) localDegree += 360;
  const localDragonIdx = Math.min(Math.floor(localDegree / 5), 2);
  const globalDragonIdx = mountainIdx * 3 + localDragonIdx;
  // 查表获取天干
  const palaceBase = Math.floor(mountainIdx / 3) * 9;
  const offsetInPalace = (mountainIdx % 3) * 3;
  const tableIdx = palaceBase + offsetInPalace + localDragonIdx;
  const dragonEntry = DRAGON_72_TABLE[tableIdx];
  const stem = dragonEntry ? dragonEntry.tianGan : '';
  const dragon72Void = classify72DragonVoid(stem, globalDragonIdx, sf.sitting);

  // 三盘综合评分
  const threePlates = analyzeThreePlates(d);

  // ── 三盘六环详细数据 ──
  const diPanDetail: DiPanDetail = {
    mountain24: plates.earthPlate,
    dragon72,
    dragon72Detail: getDragon72Detail(plates.earthPlate, d),
    fenjin120: getFenjin120Detail(plates.earthPlate, d),
    sanyuan: SANYUAN_MAP[plates.earthPlate] ?? traceMountainFallback('sanyuan', plates.earthPlate, '地元龙'),
  };

  const tianPlateFj = getFenjin120Detail(plates.heavenPlate, d);
  const tianPanDetail: TianPanDetail = {
    mountain24: plates.heavenPlate,
    fenjin120: tianPlateFj,
    waterScore: scoreMountain(plates.heavenPlate, 'water'),
    sanyuan: SANYUAN_MAP[plates.heavenPlate] ?? traceMountainFallback('sanyuan', plates.heavenPlate, '地元龙'),
  };

  const renPlateFj = getFenjin120Detail(plates.humanPlate, d);
  const renPanDetail: RenPanDetail = {
    mountain24: plates.humanPlate,
    fenjin120: renPlateFj,
    sandScore: scoreMountain(plates.humanPlate, 'sand'),
    sanyuan: SANYUAN_MAP[plates.humanPlate] ?? traceMountainFallback('sanyuan', plates.humanPlate, '地元龙'),
  };

  const fenjinOutput = buildFenjinOutput(d, plates.earthPlate);

  const jianPart = sf.isJian
    ? ` | 兼${jian.jianSitting ?? '?'}向${jian.jianFacing ?? '?'}（${jian.isLegal ? '合法' : '不合法'}）`
    : '';
  const fenjinPart = fj.isViable ? '分金可用' : '分金不可用（空亡/孤虚）';
  const dragonPart = dragon72 === '○' ? '大空亡' : dragon72;

  const threePlatePart = threePlates.allAuspicious
    ? '三盘全吉。'
    : `三盘综合分${threePlates.combined}。`;

  const sanyuanPart = threePlates.sanyuanConsistency.isConsistent
    ? ''
    : `三元龙不一致(${threePlates.sanyuanConsistency.sittingDragon}→${threePlates.sanyuanConsistency.facingDragon})。`;

  const fenjinRecPart = fenjinOutput.recommendation !== '均可'
    ? `分金建议：${fenjinOutput.recommendation}。`
    : '正向兼向分金均可用。';

  const summary =
    `坐${sf.sitting}向${sf.facing}${jianPart}。` +
    `地盘${plates.earthPlate}，天盘${plates.heavenPlate}，人盘${plates.humanPlate}。` +
    `72龙：${dragonPart}，120分金：${fj.fenjin}（${fenjinPart}）。` +
    threePlatePart + sanyuanPart + fenjinRecPart;

  const mainFenjinNew = buildNewFenjinDetail(sf.sitting, d);

  let jianFenjinNew: FenjinDetail | undefined;
  if (sf.isJian && sf.jianSitting) {
    const jianDetail = buildNewFenjinDetail(sf.jianSitting, d);
    const sittingBagua = getMountainGroup(sf.sitting);
    const jianBagua = getMountainGroup(sf.jianSitting);
    if (sittingBagua !== jianBagua) {
      jianDetail.risks.push({ type: '出卦', severity: '中等' });
    }
    jianFenjinNew = jianDetail;
  }

  const rings = buildRingData();

  return {
    mainFenjin: mainFenjinNew,
    jianFenjin: jianFenjinNew,
    rings,
    sitting:         sf.sitting,
    facing:          sf.facing,
    earthPlate:      plates.earthPlate,
    heavenPlate:     plates.heavenPlate,
    humanPlate:      plates.humanPlate,
    dragon72,
    fenjin120:       fj.fenjin,
    isFenjinViable:  fj.isViable,
    isJian:          sf.isJian,
    jianDetails:     sf.isJian ? jian : null,
    fenjinPrecision,
    dragon72Void,
    threePlates,
    summary,
    diPanDetail,
    tianPanDetail,
    renPanDetail,
    fenjinOutput,
    fenjin120Detail: diPanDetail.fenjin120,
    dragon72Detail:  diPanDetail.dragon72Detail,
    fenjin120Wuxing: diPanDetail.fenjin120.wuxing,
    voidRisk:        dragon72Void.type !== '可用'
      ? dragon72Void.description
      : (diPanDetail.fenjin120.voidType ? `${diPanDetail.fenjin120.fenjinName}为${diPanDetail.fenjin120.voidType}` : ''),
    wuxingShengKe:   (() => {
      const fjWx = diPanDetail.fenjin120.wuxing;
      const mtWx = WUXING_MAP[plates.earthPlate] || '';
      if (!fjWx || !mtWx) return '';
      if (fjWx === mtWx) return `分金${fjWx}与坐山${mtWx}比和`;
      if (WUXING_KE[fjWx] === mtWx) return `分金${fjWx}克坐山${mtWx}`;
      if (WUXING_KE[mtWx] === fjWx) return `坐山${mtWx}克分金${fjWx}`;
      return `分金${fjWx}与坐山${mtWx}无直接生克`;
    })(),
    isJianXiang:       fenjinPrecision.isJianXiang,
    jianXiangTarget:   fenjinPrecision.jianTarget ?? '',
    recommendedApproach: fenjinPrecision.recommendedApproach,
    sittingDegree:      d,
    facingDegree:       normalizeDegree(d + 180),
    earthPlateDegree:   d,
    heavenPlateDegree:  normalizeDegree(d + HEAVEN_OFFSET),
    humanPlateDegree:   normalizeDegree(d + HUMAN_OFFSET),
    fenjin120Name:       diPanDetail.fenjin120.fenjinName,
    fenjin120Score:      diPanDetail.fenjin120.score,
    dragon72Wuxing:      diPanDetail.dragon72Detail.wuxing,
    dragon72Score:       diPanDetail.dragon72Detail.score,
    sanyuanLong:         diPanDetail.sanyuan,
    threePlatesScore:    threePlates.combined,
    threePlatesConsistent: threePlates.sanyuanConsistency.isConsistent,
    sanyuanDescription:  threePlates.sanyuanConsistency.description,
  };
}

// ═══════════════════════════════════════════════════
//  分金旺山旺向判定
//  依据：玄空九星元运理论
// ═══════════════════════════════════════════════════

/** 旺向分析结果 */
export interface WangXiangResult {
  type: '旺山旺向' | '旺山不旺向' | '衰山旺向' | '双旺' | '双衰' | '兼向';
  sittingWang: boolean;
  facingWang: boolean;
  currentYun: number;
  wangStar: string;
  shengStar: string;
  score: number;
  description: string;
}

/**
 * 玄空九星与24山的对应关系
 * 后天八卦九星：坎1/坤2/震3/巽4/中5/乾6/兑7/艮8/离9
 */
const MOUNTAIN_TO_STAR: Record<string, number> = {
  '壬': 1, '子': 1, '癸': 1,   // 坎宫=一白水
  '未': 2, '坤': 2, '申': 2,   // 坤宫=二黑土
  '甲': 3, '卯': 3, '乙': 3,   // 震宫=三碧木
  '辰': 4, '巽': 4, '巳': 4,   // 巽宫=四绿木
  '戌': 6, '乾': 6, '亥': 6,   // 乾宫=六白金
  '庚': 7, '酉': 7, '辛': 7,   // 兑宫=七赤金
  '丑': 8, '艮': 8, '寅': 8,   // 艮宫=八白土
  '丙': 9, '午': 9, '丁': 9,   // 离宫=九紫火
};

/** 九星名称 */
const STAR_NAMES: Record<number, string> = {
  1: '一白贪狼', 2: '二黑巨门', 3: '三碧禄存', 4: '四绿文曲',
  5: '五黄廉贞', 6: '六白武曲', 7: '七赤破军', 8: '八白辅星', 9: '九紫弼星',
};

/**
 * 确定当前元运（三元九运）
 *
 * 一运: 1864-1883  二运: 1884-1903  三运: 1904-1923
 * 四运: 1924-1943  五运: 1944-1963  六运: 1964-1983
 * 七运: 1984-2003  八运: 2004-2023  九运: 2024-2043
 */
function getCurrentYun(year?: number): number {
  const y = year ?? new Date().getFullYear();
  if (y >= 1864 && y < 1884) return 1;
  if (y >= 1884 && y < 1904) return 2;
  if (y >= 1904 && y < 1924) return 3;
  if (y >= 1924 && y < 1944) return 4;
  if (y >= 1944 && y < 1964) return 5;
  if (y >= 1964 && y < 1984) return 6;
  if (y >= 1984 && y < 2004) return 7;
  if (y >= 2004 && y < 2024) return 8;
  if (y >= 2024 && y < 2044) return 9;
  // 元运推算回退
  return Math.floor(((y - 1864) % 180) / 20) + 1;
}

/**
 * 分金旺山旺向判定
 *
 * 依据玄空九星元运理论：
 * - 当旺星：当前元运对应的九星（如九运=九紫火）
 * - 生气星：当旺星的前后一位（如九运→八白+一白为生气）
 * - 坐山当旺 = 坐山对应九星为当旺星或生气星
 * - 朝向当旺 = 朝向对应九星为当旺星或生气星
 *
 * @param sitting 坐山（二十四山之一）
 * @param facing  朝向（二十四山之一）
 * @param year    年份（可选，默认当前年）
 */
export function analyzeWangXiang(sitting: string, facing: string, year?: number): WangXiangResult {
  const currentYun = getCurrentYun(year);
  const wangStarNum = currentYun;
  const shengStarNum = currentYun === 9 ? 1 : currentYun + 1; // 生气星=旺星+1（九运时回绕到一白）

  const wangStar = STAR_NAMES[wangStarNum] || `${wangStarNum}星`;
  const shengStar = STAR_NAMES[shengStarNum] || `${shengStarNum}星`;

  // 坐山对应的九星
  const sittingStarNum = MOUNTAIN_TO_STAR[sitting] ?? 5;
  // 朝向对应的九星
  const facingStarNum = MOUNTAIN_TO_STAR[facing] ?? 5;

  // 判断当旺/生气
  const isStarWang = (starNum: number): boolean =>
    starNum === wangStarNum || starNum === shengStarNum;

  const sittingWang = isStarWang(sittingStarNum);
  const facingWang = isStarWang(facingStarNum);

  // 评分
  let score = 50;
  if (sittingWang) score += 20;
  if (facingWang) score += 20;
  // 坐山九星本身的吉凶加分
  if ([1, 6, 8, 9].includes(sittingStarNum)) score += 5; // 吉星
  if (facingStarNum === wangStarNum) score += 5; // 朝向正对当旺星加分
  score = Math.min(100, score);

  // 判定类型
  let type: WangXiangResult['type'];
  let description: string;

  if (sittingWang && facingWang) {
    type = '旺山旺向';
    description = `坐${sitting}（${STAR_NAMES[sittingStarNum] || '?'}）向${facing}（${STAR_NAMES[facingStarNum] || '?'}），坐山朝向均当${currentYun}运旺气，大吉之局`;
  } else if (sittingWang && !facingWang) {
    type = '旺山不旺向';
    description = `坐${sitting}（${STAR_NAMES[sittingStarNum] || '?'}）当旺，但向${facing}（${STAR_NAMES[facingStarNum] || '?'}）不旺，龙强向弱`;
  } else if (!sittingWang && facingWang) {
    type = '衰山旺向';
    description = `坐${sitting}（${STAR_NAMES[sittingStarNum] || '?'}）不旺，但向${facing}（${STAR_NAMES[facingStarNum] || '?'}）当旺，龙弱向强`;
  } else {
    // 检查是否双衰（均不在当旺/生气范围）
    type = score < 55 ? '双衰' : '衰山旺向';
    description = `坐${sitting}（${STAR_NAMES[sittingStarNum] || '?'}）向${facing}（${STAR_NAMES[facingStarNum] || '?'}），均不在${currentYun}运旺气范围`;
  }

  // 兼向检查
  const sittingIdx = getMountainIndex(sitting);
  const facingIdx = getMountainIndex(facing);
  if (sittingIdx >= 0 && facingIdx >= 0) {
    const sittingCenter = (sittingIdx * MOUNTAIN_SPAN + 345) % 360;
    const facingCenter = (facingIdx * MOUNTAIN_SPAN + 345) % 360;
    // 如果坐向偏离山中心较大，标记兼向
    const sittingStarCenter = MOUNTAIN_TO_STAR[sitting] ?? 0;
    const facingStarCenter = MOUNTAIN_TO_STAR[facing] ?? 0;
    if (sittingStarCenter !== facingStarCenter && !sittingWang && !facingWang) {
      // 不做覆盖，只保留在描述中
    }
  }

  // 元运描述
  const yunDesc = `${currentYun}运（${wangStar}当旺，${shengStar}为生气）`;
  description = `${yunDesc}。${description}`;

  return {
    type,
    sittingWang,
    facingWang,
    currentYun,
    wangStar,
    shengStar,
    score,
    description,
  };
}
