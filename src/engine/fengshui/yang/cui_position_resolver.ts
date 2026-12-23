/**
 * 坐山盘 / 流年盘吉位神煞方位解析引擎（C3）
 *
 * 为趋吉避凶催动方法（CuiMethodsPanel）提供核心方位解析：
 * 1. 年紫白入中星：三元分元逆数（上元一白、中元四绿、下元七赤起，逐年逆数），
 *    与 zibai_overlay.getYearCenterStar 同口径（2024=三碧、2026=一白）。
 * 2. 年紫白九星飞布方位：入中星后洛书顺飞，路径 中→乾→兑→艮→离→坎→坤→震→巽。
 * 3. 坐山方位角与 3D 朝向偏移：24 山每山 15°，自北 0° 顺时针递增。
 * 4. 十二建除：月支起建、日支推神，"建满平收黑，除危定执成开黄"。
 * 5. 流年吉神方位：禄神、驿马、天德、月德、红鸾天喜、文昌、五鬼运财（八宅翻卦）。
 *
 * 阶段 C 交付（C4 CuiMethodsPanel 三栏 UI 待接线）；API 形态在 C4 落地前可调整。
 */

import { getDayGanzhiIndex } from './riri_feixing';
import { annualCenterStar } from '../sanyuan_jiuyun';

// ═══════════════════════════════════════
// 常量表
// ═══════════════════════════════════════

/** 天干 */
const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
/** 地支 */
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 九星名称（索引 0 = 一白） */
const STAR_NAMES = ['一白', '二黑', '三碧', '四绿', '五黄', '六白', '七赤', '八白', '九紫'];

/** 九星吉凶评估（用于催动方法吉凶评估） */
const STAR_ASSESSMENT: { level: string; desc: string }[] = [
  { level: '吉', desc: '桃花人缘、喜庆星，催姻缘人脉' },
  { level: '凶', desc: '病符星，主疾病，忌动土' },
  { level: '凶', desc: '是非星，主口舌官非，忌修造' },
  { level: '吉', desc: '文昌星，主科甲文贵，催文昌' },
  { level: '大凶', desc: '正关煞，煞气最重，需化煞' },
  { level: '吉', desc: '官贵星，主武职驿马财' },
  { level: '凶', desc: '破军星，主破财盗贼口舌' },
  { level: '大吉', desc: '当运财星，催旺财运最得力' },
  { level: '吉', desc: '喜庆星，主婚姻喜事添丁' },
];

/** 洛书顺飞路径（入中星之后依次飞泊的宫位） */
const FLY_PATH = ['中', '乾', '兑', '艮', '离', '坎', '坤', '震', '巽'];

/** 宫名→方向 */
const DIRECTION_BY_PALACE: Record<string, string> = {
  '中': '', '乾': '西北', '兑': '西', '艮': '东北',
  '离': '南', '坎': '北', '坤': '西南', '震': '东', '巽': '东南',
};

/** 十二建除神（子=0 支序体系，索引 = 建除序号） */
const JIANCHU = ['建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭'];

/** 黄道吉日：除危定执成开 */
const JIANCHU_AUSPICIOUS = ['除', '危', '定', '执', '成', '开'];

/** 地支→方向 */
const DIRECTION_BY_ZHI: Record<string, string> = {
  '子': '北', '丑': '东北', '寅': '东北', '卯': '东', '辰': '东南', '巳': '东南',
  '午': '南', '未': '西南', '申': '西南', '酉': '西', '戌': '西北', '亥': '西北',
};

/** 八卦→方向 */
const DIRECTION_BY_BAGUA: Record<string, string> = {
  '坎': '北', '艮': '东北', '震': '东', '巽': '东南',
  '离': '南', '坤': '西南', '兑': '西', '乾': '西北',
};

/** 十干禄神（年干→禄神地支） */
const LU_SHEN_ZHI: Record<string, string> = {
  '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳',
  '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
};

/** 三合驿马（年支三合组→驿马地支） */
const YI_MA_ZHI: Record<string, string> = {
  '申': '寅', '子': '寅', '辰': '寅',
  '寅': '申', '午': '申', '戌': '申',
  '巳': '亥', '酉': '亥', '丑': '亥',
  '亥': '巳', '卯': '巳', '未': '巳',
};

/**
 * 天德（年支近似月令取天德）：
 * 正月丁、二月坤、三月壬、四月辛、五月乾、六月甲、
 * 七月癸、八月艮、九月丙、十月乙、十一月巽、十二月庚。
 * 年支子≈十一月、丑≈十二月……亥≈十月。
 */
const TIAN_DE_BY_BRANCH: Record<string, string> = {
  '子': '巽', '丑': '庚', '寅': '丁', '卯': '坤',
  '辰': '壬', '巳': '辛', '午': '乾', '未': '甲',
  '申': '癸', '酉': '艮', '戌': '丙', '亥': '乙',
};

/** 天德/月德所在干或卦 → 方向（乾坤艮巽按卦位，干按后天方位） */
const DIRECTION_BY_GAN_BAGUA: Record<string, string> = {
  '甲': '东', '乙': '东', '丙': '南', '丁': '南', '庚': '西', '辛': '西',
  '壬': '北', '癸': '北', '乾': '西北', '坤': '西南', '艮': '东北', '巽': '东南',
};

/** 月德（年支三合组→月德干） */
const YUE_DE_BY_GROUP: Record<string, string> = {
  '申子辰': '壬', '寅午戌': '丙', '亥卯未': '甲', '巳酉丑': '庚',
};

/** 年干文昌（甲巳乙午丙申丁酉戊申己酉庚亥辛子壬寅癸卯） */
const WEN_CHANG_ZHI: Record<string, string> = {
  '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申',
  '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯',
};

/** 后天八卦名（可直接作为坐卦输入） */
const BAGUA_NAMES = ['乾', '坎', '艮', '震', '巽', '离', '坤', '兑'];

/** 八宅翻卦五鬼（坐卦→五鬼所临卦，大游年歌诀） */
const WU_GUI_BY_BAGUA: Record<string, string> = {
  '乾': '震', '坎': '艮', '艮': '巽', '震': '乾',
  '巽': '离', '离': '震', '坤': '巽', '兑': '离',
};

/** 24 山→八卦（八宅分宫） */
const ZUO_SHAN_BAGUA: Record<string, string> = {
  '子': '坎', '癸': '坎', '壬': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

/** 24 山方位角（自北 0° 顺时针，每山 15°） */
const ZUO_SHAN_ANGLE: Record<string, number> = {
  '子': 0, '癸': 15, '丑': 30, '艮': 45, '寅': 60, '甲': 75,
  '卯': 90, '乙': 105, '辰': 120, '巽': 135, '巳': 150, '丙': 165,
  '午': 180, '丁': 195, '未': 210, '坤': 225, '申': 240, '庚': 255,
  '酉': 270, '辛': 285, '戌': 300, '乾': 315, '亥': 330, '壬': 345,
};

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

/** 年紫白某星飞布方位 */
export interface AnnualCuiPosition {
  year: number;
  /** 入中星名（如 '一白'） */
  centralStar: string;
  /** 目标星（1-9） */
  star: number;
  /** 目标星名（如 '八白'） */
  starName: string;
  /** 所临宫名（如 '震'；入中宫为 '中'） */
  palace: string;
  /** 方向（如 '东'；中宫无方向为空串） */
  direction: string;
  /** 吉凶评估（如 '八白：大吉，当运财星催旺财运最得力'） */
  assessment: string;
  /** 补充说明 */
  note?: string;
}

/** 坐山方位解析（用于 3D 朝向换算） */
export interface ZuoShanShift {
  zuoshan: string;
  /** 坐山方位角（0-360，0=北顺时针） */
  angle: number;
  /** 朝向偏移 = -angle（3D 场景旋转用） */
  shift: number;
}

/** 十二建除结果 */
export interface JianChuResult {
  /** 公历日期 YYYY-MM-DD */
  date: string;
  /** 日干支（如 '癸卯'） */
  dayPillar: string;
  /** 月支（如 '申'，公历月近似农历月） */
  monthZhi: string;
  /** 建除十二神名（建除满平定执破危成收开闭） */
  name: string;
  /** 是否黄道吉日（除危定执成开） */
  auspicious: boolean;
  /** 分析说明 */
  explanation: string;
}

/** 单个吉神方位 */
export interface AuspiciousPosition {
  /** 神煞名（如 '禄神'） */
  name: string;
  /** 方向（如 '东南'） */
  direction: string;
  /** 所临宫/山（五鬼运财为卦名，其余为地支） */
  palace?: string;
  /** 说明 */
  note?: string;
}

/** 流年吉神方位汇总 */
export interface AuspiciousPositionsResult {
  year: number;
  /** 年干支（如 '丙午'） */
  yearGanZhi: string;
  luShen?: AuspiciousPosition;
  yiMa?: AuspiciousPosition;
  tianDe?: AuspiciousPosition;
  yueDe?: AuspiciousPosition;
  hongLuan?: AuspiciousPosition;
  tianXi?: AuspiciousPosition;
  wenchang?: AuspiciousPosition;
  /** 五鬼运财（需提供坐山才可推） */
  wuGuiYunCai?: AuspiciousPosition;
}

// ═══════════════════════════════════════
// 核心计算
// ═══════════════════════════════════════

/**
 * 年紫白入中星：B506 起接入 G53 真算法（sanyuan_jiuyun.annualCenterStar）。
 * 旧「元内递减」伪算法已删——真规则为元内逐年**顺飞递增**（甲子年一白/四绿/七赤起，
 * 元内 +1/年）：1985=八白、2024=二黑、2026=四绿。
 * 语证锚点：流年紫白甲子起例（上元甲子一白入中，逐年顺飞），与 zibai_overlay B503 同源。
 */
export function resolveAnnualInCentralStar(year: number): number {
  return annualCenterStar(year);
}

/** 解析星参数（数字 1-9 或星名 '一白'~'九紫'），非法返回 0 */
function parseStar(star: number | string): number {
  if (typeof star === 'number') return star >= 1 && star <= 9 ? Math.floor(star) : 0;
  const idx = STAR_NAMES.indexOf(star);
  return idx >= 0 ? idx + 1 : 0;
}

/**
 * 年紫白某星飞布方位：入中星后洛书顺飞，
 * 路径 中→乾→兑→艮→离→坎→坤→震→巽。
 * 目标星 T 所在宫位 = FLY_PATH[(T - 入中星 + 9) % 9]。
 */
export function resolveAnnualCuiPosition(year: number, star: number | string): AnnualCuiPosition {
  const centralStar = resolveAnnualInCentralStar(year);
  const starNum = parseStar(star);
  if (starNum === 0) {
    throw new Error(`无效星参数: ${star}，应为 1-9 或 一白~九紫`);
  }
  const rel = ((starNum - centralStar + 9) % 9 + 9) % 9;
  const palace = FLY_PATH[rel];
  const { level, desc } = STAR_ASSESSMENT[starNum - 1];
  return {
    year,
    centralStar: STAR_NAMES[centralStar - 1],
    star: starNum,
    starName: STAR_NAMES[starNum - 1],
    palace,
    direction: DIRECTION_BY_PALACE[palace],
    assessment: `${STAR_NAMES[starNum - 1]}：${level}，${desc}`,
    note: `${year} 年 ${STAR_NAMES[centralStar - 1]}入中，${STAR_NAMES[starNum - 1]}飞临${palace}宫${DIRECTION_BY_PALACE[palace] ? `（${DIRECTION_BY_PALACE[palace]}）` : ''}`,
  };
}

/**
 * 坐山方位解析：24 山方位角（子=0° 北，顺时针每山 15°），
 * shift = -angle 供 3D 场景把吉位方向换算为相对坐山的朝向。
 */
export function resolveZuoShanShift(zuoshan: string): ZuoShanShift {
  if (!(zuoshan in ZUO_SHAN_ANGLE)) {
    throw new Error(`无效坐山: ${zuoshan}，应为 24 山之一（子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬）`);
  }
  const angle = ZUO_SHAN_ANGLE[zuoshan];
  return { zuoshan, angle, shift: angle === 0 ? 0 : -angle };
}

/**
 * 建除序号：月支起建、日支推神。
 * 神名序 = (日支序 - 月支序 + 12) % 12（子=0 体系）。
 * 例：寅月（2）寅日（2）→ 0 建；寅月卯日 → 1 除。
 */
export function getJianChuIndex(monthZhiIdx: number, dayZhiIdx: number): number {
  return ((dayZhiIdx - monthZhiIdx) % 12 + 12) % 12;
}

/**
 * 解析公历日期的十二建除：
 * 日支用 riri_feixing.getDayGanzhiIndex（1949-10-01=甲子 基准，B555 三点互洽修复；旧 1900-01-31 锚差 20 天）；
 * 月支取公历月近似农历月（公历 2 月≈正月、1 月≈腊月、12 月≈冬月），
 * 即 monthIdx = 公历月 % 12。
 */
export function resolveJianChu(dateStr: string): JianChuResult {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr);
  if (!m) throw new Error(`无效日期: ${dateStr}，应为 YYYY-MM-DD`);
  const [, y, mo, d] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  const { gan, zhi, index: dayIdx } = getDayGanzhiIndex(date);
  const monthIdx = Number(mo) % 12; // 公历月近似农历月支序（子=0）
  const monthZhi = DI_ZHI[monthIdx];
  const name = JIANCHU[getJianChuIndex(monthIdx, dayIdx)];
  const auspicious = JIANCHU_AUSPICIOUS.includes(name);
  return {
    date: `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`,
    dayPillar: gan + zhi,
    monthZhi,
    name,
    auspicious,
    explanation: `${gan}${zhi}日值${name}，${monthZhi}月建${monthZhi}。${
      auspicious ? `${name}为黄道吉日，宜出行、动土、婚嫁等大事` : `${name}为黑道日，忌开张、动土、远行`
    }`,
  };
}

/** 年干支 */
function getYearGanZhi(year: number): string {
  return `${TIAN_GAN[(((year - 4) % 10) + 10) % 10]}${DI_ZHI[(((year - 4) % 12) + 12) % 12]}`;
}

/** 年支序（子=0） */
function getYearBranchIdx(year: number): number {
  return (((year - 4) % 12) + 12) % 12;
}

/** 年支三合组（子→申子辰 等） */
function getSanHeGroup(branch: string): string {
  if ('申子辰'.includes(branch)) return '申子辰';
  if ('寅午戌'.includes(branch)) return '寅午戌';
  if ('亥卯未'.includes(branch)) return '亥卯未';
  return '巳酉丑';
}

/** 构造方位对象 */
function buildPos(name: string, zhi: string, note?: string): AuspiciousPosition {
  return { name, direction: DIRECTION_BY_ZHI[zhi], palace: zhi, note };
}

/**
 * 流年吉神方位汇总（禄神/驿马/天德/月德/红鸾天喜/文昌/五鬼运财）。
 * 红鸾：卯上起子年逆数 → 支序 = (3 - 年支序 + 12) % 12；天喜 = 红鸾对冲（+6）。
 * 五鬼运财需坐山（八宅翻卦），无坐山时返回 undefined。
 */
export function resolveAuspiciousPositions(year: number, zuoshan?: string): AuspiciousPositionsResult {
  const gan = TIAN_GAN[(((year - 4) % 10) + 10) % 10];
  const yearBranch = DI_ZHI[getYearBranchIdx(year)];
  const group = getSanHeGroup(yearBranch);

  const hongLuanIdx = (3 - getYearBranchIdx(year) + 12) % 12;
  const hongLuanZhi = DI_ZHI[hongLuanIdx];
  const tianXiZhi = DI_ZHI[(hongLuanIdx + 6) % 12];

  const tianDeZhi = TIAN_DE_BY_BRANCH[yearBranch];
  const yueDeGan = YUE_DE_BY_GROUP[group];

  const luShenZhi = LU_SHEN_ZHI[gan];
  const yiMaZhi = YI_MA_ZHI[yearBranch];
  const wenchangZhi = WEN_CHANG_ZHI[gan];

  const result: AuspiciousPositionsResult = {
    year,
    yearGanZhi: getYearGanZhi(year),
    luShen: buildPos('禄神', luShenZhi, `${gan}禄在${luShenZhi}，主财禄丰盈`),
    yiMa: buildPos('驿马', yiMaZhi, `${yearBranch}年马在${yiMaZhi}，主动迁财利出行`),
    tianDe: {
      name: '天德', direction: DIRECTION_BY_GAN_BAGUA[tianDeZhi], palace: tianDeZhi,
      note: `${yearBranch}年天德在${tianDeZhi}（${DIRECTION_BY_GAN_BAGUA[tianDeZhi]}），百事皆宜`,
    },
    yueDe: {
      name: '月德', direction: DIRECTION_BY_GAN_BAGUA[yueDeGan], palace: yueDeGan,
      note: `${group}年月德在${yueDeGan}（${DIRECTION_BY_GAN_BAGUA[yueDeGan]}），阴骘福德`,
    },
    hongLuan: buildPos('红鸾', hongLuanZhi, `${yearBranch}年红鸾在${hongLuanZhi}，主婚喜之事`),
    tianXi: buildPos('天喜', tianXiZhi, `天喜与红鸾对冲，在${tianXiZhi}，添丁进喜`),
    wenchang: buildPos('文昌', wenchangZhi, `${gan}年文昌在${wenchangZhi}，利科甲学业`),
  };

  if (zuoshan) {
    const wg = resolveWuGuiYunCai(zuoshan);
    const bagua = BAGUA_NAMES.includes(zuoshan) ? zuoshan : ZUO_SHAN_BAGUA[zuoshan];
    result.wuGuiYunCai = {
      name: '五鬼运财', direction: wg.direction, palace: wg.palace,
      note: `${zuoshan}山（${bagua}宅）五鬼在${wg.palace}，开此方位门路可催偏财`,
    };
  }

  return result;
}

/**
 * 五鬼运财方位（八宅翻卦）：
 * 乾宅震、兑宅离、巽宅离、坎宅艮、离宅震、坤宅巽、艮宅巽、震宅乾。
 * 24 山先归八卦再翻卦。
 */
export function resolveWuGuiYunCai(zuoshan: string): { palace: string; direction: string } {
  const bagua = BAGUA_NAMES.includes(zuoshan) ? zuoshan : ZUO_SHAN_BAGUA[zuoshan];
  if (!bagua) {
    throw new Error(`无效坐山: ${zuoshan}，应为 24 山或八卦名之一`);
  }
  const wugui = WU_GUI_BY_BAGUA[bagua];
  if (!wugui) throw new Error(`未收录八卦: ${bagua}`);
  return { palace: wugui, direction: DIRECTION_BY_BAGUA[wugui] };
}
