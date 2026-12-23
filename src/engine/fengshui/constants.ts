import type { FacingSubstitutionRule } from './types';

// ===== 二十四山 =====

// 二十四山方位（顺时针，从北开始）
export const TWENTY_FOUR_MOUNTAINS = [
  '壬', '子', '癸', '丑', '艮', '寅',
  '甲', '卯', '乙', '辰', '巽', '巳',
  '丙', '午', '丁', '未', '坤', '申',
  '庚', '酉', '辛', '戌', '乾', '亥'
] as const;

// 二十四山对应角度（每山15度，山之中线角度；子山中线=0°，区间[352.5°,7.5°)）
export const MOUNTAIN_DEGREES: Record<string, number> = {
  '壬': 345,   '子': 0,     '癸': 15,    '丑': 30,    '艮': 45,    '寅': 60,
  '甲': 75,    '卯': 90,    '乙': 105,   '辰': 120,   '巽': 135,   '巳': 150,
  '丙': 165,   '午': 180,   '丁': 195,   '未': 210,   '坤': 225,   '申': 240,
  '庚': 255,   '酉': 270,   '辛': 285,   '戌': 300,   '乾': 315,   '亥': 330
};

// 二十四山阴阳属性（用于飞星顺逆排盘）
export const MOUNTAIN_YINYANG: Record<string, '阴' | '阳'> = {
  // 沈氏玄空二十四山阴阳（地元：甲庚壬丙阳/辰戌丑未阴；天元：乾坤艮巽阳/子午卯酉阴；
  // 人元：寅申巳亥阳/乙辛丁癸阴）。P0 修复（2026-08-31）：子/辰由阳改阴、巳由阴改阳。
  '壬': '阳', '子': '阴', '癸': '阴', '丑': '阴', '艮': '阳', '寅': '阳',
  '甲': '阳', '卯': '阴', '乙': '阴', '辰': '阴', '巽': '阳', '巳': '阳',
  '丙': '阳', '午': '阴', '丁': '阴', '未': '阴', '坤': '阳', '申': '阳',
  '庚': '阳', '酉': '阴', '辛': '阴', '戌': '阴', '乾': '阳', '亥': '阳'
};

// 二十四山三元龙归属
export const MOUNTAIN_SAN_YUAN: Record<string, '地元龙' | '天元龙' | '人元龙'> = {
  // 坎卦
  '壬': '地元龙', '子': '天元龙', '癸': '人元龙',
  // 艮卦
  '丑': '地元龙', '艮': '天元龙', '寅': '人元龙',
  // 震卦
  '甲': '地元龙', '卯': '天元龙', '乙': '人元龙',
  // 巽卦
  '辰': '地元龙', '巽': '天元龙', '巳': '人元龙',
  // 离卦
  '丙': '地元龙', '午': '天元龙', '丁': '人元龙',
  // 坤卦
  '未': '地元龙', '坤': '天元龙', '申': '人元龙',
  // 兑卦
  '庚': '地元龙', '酉': '天元龙', '辛': '人元龙',
  // 乾卦
  '戌': '地元龙', '乾': '天元龙', '亥': '人元龙',
};

// 二十四山五行属性
/**
 * B3878：**24 山 → 八卦**（唯一真源）。
 *
 * 为什么放在 `constants.ts` 而不是 `yang/bagua.ts`：
 * `manualChunks` 把 `fengshui/constants` 归入 **fengshui-light**、把 `yang/bagua` 归入 **engine-fengshui**。
 * B3858 把门店/居家两份复制表改成 `import { MOUNTAIN_TO_GUA } from './bagua'` 之后，
 * `fengshui-light`（含 bazhai_residential/shop_layout_engine）就**反向依赖** engine-fengshui，
 * 而 engine-fengshui 本来就依赖 fengshui-light ⇒ **chunk 环** ⇒ 实机 `ReferenceError: Cannot access 'qt' before initialization`
 * （阳宅面板白屏 + 重试）。把常量挪到被两方共同依赖的 `constants.ts` 即可断环。
 */
export const MOUNTAIN_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

export const MOUNTAIN_WUXING: Record<string, string> = {
  '壬': '水', '子': '水', '癸': '水',
  '丑': '土', '艮': '土', '寅': '木',
  '甲': '木', '卯': '木', '乙': '木',
  '辰': '土', '巽': '木', '巳': '火',
  '丙': '火', '午': '火', '丁': '火',
  '未': '土', '坤': '土', '申': '金',
  '庚': '金', '酉': '金', '辛': '金',
  '戌': '土', '乾': '金', '亥': '水'
};

// ===== 八宅 =====

// 东四宅/西四宅分组
export const EAST4_HOUSES = ['坎', '离', '震', '巽'] as const;
export const WEST4_HOUSES = ['乾', '坤', '艮', '兑'] as const;

// 八宅游星
export const BAZHAI_STARS = {
  shengqi:  { name: '生气', type: 'auspicious',   element: '木' },
  tianyi:   { name: '天医', type: 'auspicious',   element: '土' },
  yannian:  { name: '延年', type: 'auspicious',   element: '金' },
  fuwei:    { name: '伏位', type: 'neutral',      element: '木' },
  jueming:  { name: '绝命', type: 'inauspicious', element: '金' },
  wugui:    { name: '五鬼', type: 'inauspicious', element: '火' },
  liusha:   { name: '六煞', type: 'inauspicious', element: '水' },
  huohai:   { name: '祸害', type: 'inauspicious', element: '土' },
} as const;

// ===== 玄空飞星 =====

// 九宫飞星基础数阵（洛书）
export const LUOSHU_BASE = [
  [4, 9, 2],
  [3, 5, 7],
  [8, 1, 6]
] as const;

// 九星属性
// 注意：一白贪狼、六白武曲、八白左辅为三吉星
//      九紫右弼为次吉（当运旺星）
//      二黑巨门、三碧禄存、五黄廉贞、七赤破军为凶星
//      四绿文曲半吉半凶（旺时主文昌，衰时主桃花）
export const NINE_STARS: Record<number, { name: string; element: string; auspicious: boolean }> = {
  1: { name: '一白贪狼', element: '水', auspicious: true },
  2: { name: '二黑巨门', element: '土', auspicious: false },
  3: { name: '三碧禄存', element: '木', auspicious: false },
  4: { name: '四绿文曲', element: '木', auspicious: true },
  5: { name: '五黄廉贞', element: '土', auspicious: false },
  6: { name: '六白武曲', element: '金', auspicious: true },
  7: { name: '七赤破军', element: '金', auspicious: false },
  8: { name: '八白左辅', element: '土', auspicious: true },
  9: { name: '九紫右弼', element: '火', auspicious: true },
};

// 三元九运年份表（每运20年，上元1-3运、中元4-6运、下元7-9运）
export const PERIOD_YEARS: Record<number, [number, number]> = {
  // 近代及未来元运
  1: [1864, 1883],
  2: [1884, 1903],
  3: [1904, 1923],
  4: [1924, 1943],
  5: [1944, 1963],
  6: [1964, 1983],
  7: [1984, 2003],
  8: [2004, 2023],
  9: [2024, 2043],
};

// ===== 沈氏替卦表（沈氏玄空学） =====
/**
 * 玄空飞星替卦规则（沈氏玄空标准）
 * 依据：沈竹礽《沈氏玄空学》替卦章
 *
 * 替卦条件：当向星或山星飞到某宫位时，需检查是否触发替卦
 * 核心规则：
 *  - 地元龙（子午卯酉）不替
 *  - 天元龙（乾坤艮巽）不替
 *  - 人元龙分阳顺替/阴逆替
 *
 * 替卦口诀：「子癸甲申贪狼起，壬卯乙未巨门临，
 *             辰乾巳亥武曲位，辛酉丑艮破军星，
 *             丙寅庚兑右弼照，午丁巽震左辅行」
 */
export const FACING_SUBSTITUTION_RULES: FacingSubstitutionRule[] = [
  // ─── 坎卦三山 ───
  { original: '壬', substitute: '巨门', star: 2, replace: true,  rule: '人元龙阳顺替：壬替子', source: '沈氏玄空学卷三' },
  { original: '子', substitute: '贪狼', star: 1, replace: false, rule: '地元龙不替',             source: '沈氏玄空学卷三' },
  { original: '癸', substitute: '贪狼', star: 1, replace: true,  rule: '人元龙阴逆替：癸替丑', source: '沈氏玄空学卷三' },
  // ─── 艮卦三山 ───
  { original: '丑', substitute: '破军', star: 7, replace: true,  rule: '人元龙阴逆替：丑替艮', source: '沈氏玄空学卷三' },
  { original: '艮', substitute: '破军', star: 7, replace: false, rule: '天元龙不替',             source: '沈氏玄空学卷三' },
  { original: '寅', substitute: '右弼', star: 9, replace: true,  rule: '人元龙阳顺替：寅替艮', source: '沈氏玄空学卷三' },
  // ─── 震卦三山 ───
  { original: '甲', substitute: '贪狼', star: 1, replace: true,  rule: '人元龙阳顺替：甲替卯', source: '沈氏玄空学卷三' },
  { original: '卯', substitute: '巨门', star: 2, replace: false, rule: '地元龙不替',             source: '沈氏玄空学卷三' },
  { original: '乙', substitute: '巨门', star: 2, replace: true,  rule: '人元龙阴逆替：乙替辰', source: '沈氏玄空学卷三' },
  // ─── 巽卦三山 ───
  { original: '辰', substitute: '武曲', star: 6, replace: true,  rule: '人元龙阴逆替：辰替巽', source: '沈氏玄空学卷三' },
  { original: '巽', substitute: '左辅', star: 8, replace: false, rule: '天元龙不替',             source: '沈氏玄空学卷三' },
  { original: '巳', substitute: '武曲', star: 6, replace: true,  rule: '人元龙阳顺替：巳替巽', source: '沈氏玄空学卷三' },
  // ─── 离卦三山 ───
  { original: '丙', substitute: '右弼', star: 9, replace: true,  rule: '人元龙阳顺替：丙替午', source: '沈氏玄空学卷三' },
  { original: '午', substitute: '左辅', star: 8, replace: false, rule: '地元龙不替',             source: '沈氏玄空学卷三' },
  { original: '丁', substitute: '左辅', star: 8, replace: true,  rule: '人元龙阴逆替：丁替未', source: '沈氏玄空学卷三' },
  // ─── 坤卦三山 ───
  { original: '未', substitute: '巨门', star: 2, replace: true,  rule: '人元龙阴逆替：未替坤', source: '沈氏玄空学卷三' },
  { original: '坤', substitute: '巨门', star: 2, replace: false, rule: '天元龙不替',             source: '沈氏玄空学卷三' },
  { original: '申', substitute: '贪狼', star: 1, replace: true,  rule: '人元龙阳顺替：申替坤', source: '沈氏玄空学卷三' },
  // ─── 兑卦三山 ───
  { original: '庚', substitute: '右弼', star: 9, replace: true,  rule: '人元龙阳顺替：庚替酉', source: '沈氏玄空学卷三' },
  { original: '酉', substitute: '破军', star: 7, replace: false, rule: '地元龙不替',             source: '沈氏玄空学卷三' },
  { original: '辛', substitute: '破军', star: 7, replace: true,  rule: '人元龙阴逆替：辛替戌', source: '沈氏玄空学卷三' },
  // ─── 乾卦三山 ───
  { original: '戌', substitute: '武曲', star: 6, replace: true,  rule: '人元龙阴逆替：戌替乾', source: '沈氏玄空学卷三' },
  { original: '乾', substitute: '武曲', star: 6, replace: false, rule: '天元龙不替',             source: '沈氏玄空学卷三' },
  { original: '亥', substitute: '武曲', star: 6, replace: true,  rule: '人元龙阳顺替：亥替乾', source: '沈氏玄空学卷三' },
];

// ===== 五行生克 =====

// 五行相生
export const WUXING_SHENG: Record<string, string> = {
  '木': '火', '火': '土', '土': '金', '金': '水', '水': '木'
};

// 五行相克
export const WUXING_KE: Record<string, string> = {
  '木': '土', '土': '水', '水': '火', '火': '金', '金': '木'
};

// ===== 其他 =====

// 十二长生
export const TWELVE_STAGES = [
  '长生', '沐浴', '冠带', '临官', '帝旺', '衰',
  '病', '死', '墓', '绝', '胎', '养'
] as const;

// 流派中文名称映射
export const SCHOOL_NAMES: Record<string, string> = {
  bazhai: '八宅派',
  xuankong: '玄空飞星',
  qimen: '奇门风水',
  heluo: '河洛风水',
  dayuanyuan: '大三元',
  jinsuo: '金锁玉关',
  sanhe: '三合派',
  fangua: '翻卦派',
  luantou: '峦头派',
  xingxiang: '形象派',
  xingfa: '形法派',
  yanggong: '杨公风水',
  mingli: '命理风水',
  jiangxuankong: '蒋氏玄空',
  zhengwuxing: '正五行',
  jiuxingfeipo: '九星飞泊',
  nianshantou: '廿四山头',
  xingxiu: '星宿派',
  xinsanhe: '新三合派',
  xuankongdagua: '玄空大卦派',
  bagua: '八卦派',
  yangzhai_sanyao_pai: '阳宅三要派',
  sanyuansanhe: '三元三合派',
};

// ===== 流年神煞常量 =====

/** 十二流年神煞排列顺序（从太岁开始，每隔一山顺布） */
export const TWELVE_LIUNIAN_SHENSHA_ORDER = [
  '太岁', '太阳', '丧门', '太阴', '官符', '死符',
  '岁破', '龙德', '白虎', '福德', '吕客', '病符',
] as const;

/** 十二神煞吉凶属性 */
export const TWELVE_LIUNIAN_SHENSHA_JIXIONG: Record<string, 'ji' | 'xiong'> = {
  '太岁': 'xiong', '太阳': 'ji', '丧门': 'xiong', '太阴': 'ji',
  '官符': 'xiong', '死符': 'xiong', '岁破': 'xiong', '龙德': 'ji',
  '白虎': 'xiong', '福德': 'ji', '吕客': 'xiong', '病符': 'xiong',
};

/** 三煞方位表（年支三合局 → 煞方） */
export const SANSHA_DIRECTIONS: Record<string, { direction: string; mountains: string[]; type: string }> = {
  '申': { direction: '南', mountains: ['巳', '午', '未'], type: '劫煞/灾煞/岁煞' },
  '子': { direction: '南', mountains: ['巳', '午', '未'], type: '劫煞/灾煞/岁煞' },
  '辰': { direction: '南', mountains: ['巳', '午', '未'], type: '劫煞/灾煞/岁煞' },
  '寅': { direction: '北', mountains: ['亥', '子', '丑'], type: '劫煞/灾煞/岁煞' },
  '午': { direction: '北', mountains: ['亥', '子', '丑'], type: '劫煞/灾煞/岁煞' },
  '戌': { direction: '北', mountains: ['亥', '子', '丑'], type: '劫煞/灾煞/岁煞' },
  '亥': { direction: '西', mountains: ['申', '酉', '戌'], type: '劫煞/灾煞/岁煞' },
  '卯': { direction: '西', mountains: ['申', '酉', '戌'], type: '劫煞/灾煞/岁煞' },
  '未': { direction: '西', mountains: ['申', '酉', '戌'], type: '劫煞/灾煞/岁煞' },
  '巳': { direction: '东', mountains: ['寅', '卯', '辰'], type: '劫煞/灾煞/岁煞' },
  '酉': { direction: '东', mountains: ['寅', '卯', '辰'], type: '劫煞/灾煞/岁煞' },
  '丑': { direction: '东', mountains: ['寅', '卯', '辰'], type: '劫煞/灾煞/岁煞' },
};

/** 桃花方位表（年支三合局 → 桃花山） */
export const TAOHUA_DIRECTIONS: Record<string, string> = {
  '申': '酉', '子': '酉', '辰': '酉',
  '寅': '卯', '午': '卯', '戌': '卯',
  '亥': '子', '卯': '子', '未': '子',
  '巳': '午', '酉': '午', '丑': '午',
};

/** 十二都天杀表（以年干为基准） */
export const DUTIAN_SHA_TABLE: Record<string, string[]> = {
  '甲': ['卯', '酉', '寅', '戌', '未', '丑', '子', '午', '巳', '亥', '辰', '申'],
  '乙': ['辰', '戌', '卯', '酉', '申', '寅', '丑', '未', '午', '子', '巳', '亥'],
  '丙': ['午', '子', '巳', '亥', '戌', '辰', '卯', '酉', '未', '丑', '申', '寅'],
  '丁': ['未', '丑', '午', '子', '亥', '巳', '辰', '戌', '申', '寅', '酉', '卯'],
  '戊': ['午', '子', '巳', '亥', '戌', '辰', '卯', '酉', '未', '丑', '申', '寅'],
  '己': ['未', '丑', '午', '子', '亥', '巳', '辰', '戌', '申', '寅', '酉', '卯'],
  '庚': ['酉', '卯', '申', '寅', '丑', '未', '子', '午', '亥', '巳', '戌', '辰'],
  '辛': ['戌', '辰', '酉', '卯', '寅', '申', '丑', '未', '子', '午', '亥', '巳'],
  '壬': ['子', '午', '亥', '巳', '辰', '戌', '卯', '酉', '寅', '申', '丑', '未'],
  '癸': ['丑', '未', '子', '午', '巳', '亥', '辰', '戌', '卯', '酉', '寅', '申'],
};

/** 十二都天杀名称 */
export const DUTIAN_SHA_NAMES = [
  '羊刃杀', '飞刃杀', '迭刃杀', '血忌杀', '红罗杀', '天喜杀',
  '重游杀', '暗箭杀', '戊杀', '己杀', '小刃杀', '重刃杀',
] as const;

/** 方杀组合表（同宫双星凶煞） */
export const FANGSHA_COMBOS: Array<{ name: string; stars: [number, number]; severity: number; description: string }> = [
  { name: '受克杀', stars: [1, 2], severity: 3, description: '一白水受二黑土克，主疾病' },
  { name: '交剑煞', stars: [6, 7], severity: 4, description: '六白七赤同宫，主刀兵血光' },
  { name: '二五杀', stars: [2, 5], severity: 5, description: '二黑五黄同宫，大凶，主疾病灾祸' },
  { name: '斗牛杀', stars: [2, 3], severity: 3, description: '二黑三碧同宫，主口舌是非官讼' },
  { name: '穿心杀', stars: [3, 7], severity: 4, description: '三碧七赤同宫，主盗贼口舌' },
  { name: '祝融杀', stars: [5, 7], severity: 4, description: '五黄七赤同宫，主火灾重病' },
  { name: '失势杀', stars: [2, 7], severity: 3, description: '二黑七赤同宫，主火灾失势' },
  { name: '伏吟杀', stars: [5, 9], severity: 3, description: '五黄九紫同宫，主血光哀事' },
];


// ===== B4321：OSM 取数半径（**单一真源**） =====
/**
 * OSM（水体/道路/桥塔）取数半径上限，必须**跟随寻龙范围**而不是固定 3km。
 *
 * 用户反馈（2026-11-11）：「水系只有选中后小部分范围，没有按寻龙范围识别；大水系会遗漏」。
 * 实测半径变大几乎不增加耗时（3km 4.7s / 10km 3.1s / 14km 3.4s），而水系条数 23→115。
 *
 * **为什么放在这里**：这个常量同时被「引擎（Node）」和「前端预取（浏览器）」使用。
 * 首版让面板动态 import 阴宅引擎入口去取它 ⇒ 等于把**整个阴宅引擎**拉进前端 chunk
 * （B3878 的教训：改 import 关系会把前端 chunk 图搞出循环/TDZ）。常量独立成文件，两边都只 import 这一小块。
 */
export const OSM_RADIUS_MAX_M = (() => {
  // Node 环境可用 env 覆盖（`OSM_RADIUS_MAX_M=3000` 回到旧行为）；浏览器端 `process` 不存在 ⇒ 走默认值
  const raw = typeof process !== 'undefined' && process.env ? process.env.OSM_RADIUS_MAX_M : undefined;
  const v = Number(raw ?? 15000);
  return Number.isFinite(v) && v >= 1000 ? v : 15000;
})();

/** 由 DEM 半跨度（米）推导 OSM 取数半径：跟随范围，[2000, OSM_RADIUS_MAX_M] */
export function resolveOsmRadius(halfExtentM: number): number {
  const h = Number.isFinite(halfExtentM) ? halfExtentM : 0;
  return Math.min(OSM_RADIUS_MAX_M, Math.max(2000, Math.round(h + 500)));
}

/**
 * B4321b —— **道路/桥塔的近场半径上限**（默认 3000m，仍可 env 覆盖）。
 *
 * 实测（2026-11-11，秦始皇陵，服务端代理）——半径放大对"要素极多"的查询是**灾难**：
 * ```
 * roads        3km  6,632ms / 295 条 ｜ 6km 9,851ms / 857 条 ｜ 10.5km → 502（超时）
 * bridgeTower  3km  4,988ms / 365 条 ｜ 6km → 502              ｜ 10.5km → 502
 * ```
 * 而水系同一区间始终 3–5s（见 `OSM_RADIUS_MAX_M` 注释）。
 * ⇒ **水系跟随寻龙范围**（大河/水库必须参与），**道路/桥塔保持近场**（路冲/反弓/桥塔煞本就是近穴判据，
 *   B4052：路反弓 ≤100m 才硬否）。否则一次 502 会让 roads/bridges 变空 + 端到端多烧 20–30s。
 */
export const OSM_NEAR_RADIUS_MAX_M = (() => {
  const raw = typeof process !== 'undefined' && process.env ? process.env.OSM_NEAR_RADIUS_MAX_M : undefined;
  const v = Number(raw ?? 3000);
  return Number.isFinite(v) && v >= 1000 ? v : 3000;
})();

/** 近场（道路/桥塔）半径：[2000, OSM_NEAR_RADIUS_MAX_M] */
export function resolveOsmNearRadius(halfExtentM: number): number {
  const h = Number.isFinite(halfExtentM) ? halfExtentM : 0;
  return Math.min(OSM_NEAR_RADIUS_MAX_M, Math.max(2000, Math.round(h + 500)));
}
