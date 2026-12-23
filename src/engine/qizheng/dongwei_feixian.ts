/**
 * 洞微飞限详説 ——《星学大成》校勘实装（B158，2026-09-03）
 *
 * 来源与校勘记录：
 * - 语料：docs/gj/txt/xingxue_dacheng.txt（B149-B152 采集轮）
 *   【洞微飞限歌】行 ~1206-1210、【洞微飞限详説】行 ~1212-1214
 * - 飞限详説为洞微百六限的段内逐年飞宫细分：百六限定各宫总年数
 *   （processor_limit.ts LIMIT_SPANS，张果星宗+星学大成双源互证），
 *   本表给出每一段内逐年（含半岁）所飞宫位。
 * - 结构自洽性校验（本模块人工校勘核心）：
 *   十二组限段所飞宫位全部 ∈ 本宫+对冲+三合两宫（十二宫轮位差 0/±4/±8），
 *   与飞限歌「一二本限里，三四对照冲，三合五六载」全合，详见测试。
 *   特别地，末段「九十六福德」初看疑似抄讹，经轮位拓扑验证：福德(10)−兄弟(2)=8
 *   恰为兄弟段三合位——原文完全自洽，非抄讹（对拍测试确证）。
 * - 诚实化：
 *   ① 飞限歌方向诀「阳宫逆取顺行去，阴宫顺取逆行同」——详説正文只给单一序列，
 *      未演示按宫阴阳取逆顺的具体起法，本实现按详説序列为准，方向诀登记不臆测；
 *   ② 十二组总年数（共15/10/11/15/8/7/11/4.5/4/4.5/5/4 年，合计 99 岁）
 *      与百六限分宫年数（男女 4.5/财帛 5，合计 100.5 岁）在男女/财帛两宫差
 *      半岁~一岁——两属同源异传，各自忠实转录，不调和；
 *   ③ 半岁条目（82 岁财帛半年、91 岁疾厄半年）按原文照录；
 *
 * 体系独立性：洞微飞限属星命层限运系统，供洞微大限年度明细标注，
 * 不与八字大运、紫微流年模型交叉。
 */

/** 原文宫名 → 引擎十二宫名映射（飞限详説用古名：妻妾/游行） */
export const FEIXIAN_PALACE_MAP: Record<string, string> = {
  "命宫": "命宫",
  "妻妾": "夫妻",
  "男女": "男女",
  "游行": "迁移",
  "相貌": "相貌",
  "奴仆": "奴仆",
  "田宅": "田宅",
  "疾厄": "疾厄",
  "福德": "福德",
  "官禄": "官禄",
  "兄弟": "兄弟",
  "财帛": "财帛",
};

/** 飞限段条目（原文照录，半岁以 endAge 小数表示） */
export interface FeixianSegment {
  /** 起岁（含） */
  startAge: number;
  /** 止岁（含半岁边界，如 82.5） */
  endAge: number;
  /** 原文宫名（妻妾/游行等古名） */
  palace: string;
  /** 引擎十二宫名 */
  enginePalace: string;
  /** 所属限段宫（本段大限宫，原文古名） */
  group: string;
  /** 存疑标记 */
  flag?: "存疑";
  note?: string;
}

// ─────────────────────────────────────────────────────────────
// 洞微飞限详説全表（xingxue_dacheng.txt 1212-1214 行照录）
// 分段注释按原文「共X年」小计标注
// ─────────────────────────────────────────────────────────────
export const FEIXIAN_SEGMENTS: FeixianSegment[] = [
  // ── 命宫段（1-15 岁，共十五年）：命/妻妾/男女/游行 —— 命宫+对冲妻妾+三合男女游行 ──
  { startAge: 1, endAge: 2, palace: "命宫", enginePalace: "命宫", group: "命宫" },
  { startAge: 3, endAge: 4, palace: "妻妾", enginePalace: "夫妻", group: "命宫" },
  { startAge: 5, endAge: 5, palace: "男女", enginePalace: "男女", group: "命宫" },
  { startAge: 6, endAge: 6, palace: "游行", enginePalace: "迁移", group: "命宫" },
  { startAge: 7, endAge: 8, palace: "命宫", enginePalace: "命宫", group: "命宫" },
  { startAge: 9, endAge: 10, palace: "妻妾", enginePalace: "夫妻", group: "命宫" },
  { startAge: 11, endAge: 11, palace: "男女", enginePalace: "男女", group: "命宫" },
  { startAge: 12, endAge: 12, palace: "游行", enginePalace: "迁移", group: "命宫" },
  { startAge: 13, endAge: 14, palace: "命宫", enginePalace: "命宫", group: "命宫" },
  { startAge: 15, endAge: 15, palace: "妻妾", enginePalace: "夫妻", group: "命宫" },
  // ── 相貌段（16-25 岁，共十年）：相貌/奴仆/田宅/疾厄 ──
  { startAge: 16, endAge: 17, palace: "相貌", enginePalace: "相貌", group: "相貌" },
  { startAge: 18, endAge: 19, palace: "奴仆", enginePalace: "奴仆", group: "相貌" },
  { startAge: 20, endAge: 20, palace: "田宅", enginePalace: "田宅", group: "相貌" },
  { startAge: 21, endAge: 21, palace: "疾厄", enginePalace: "疾厄", group: "相貌" },
  { startAge: 22, endAge: 23, palace: "相貌", enginePalace: "相貌", group: "相貌" },
  { startAge: 24, endAge: 25, palace: "奴仆", enginePalace: "奴仆", group: "相貌" },
  // ── 福德段（26-36 岁，共十一年）：福德/男女/妻妾/兄弟 ──
  { startAge: 26, endAge: 27, palace: "福德", enginePalace: "福德", group: "福德" },
  { startAge: 28, endAge: 29, palace: "男女", enginePalace: "男女", group: "福德" },
  { startAge: 30, endAge: 30, palace: "妻妾", enginePalace: "夫妻", group: "福德" },
  { startAge: 31, endAge: 31, palace: "兄弟", enginePalace: "兄弟", group: "福德" },
  { startAge: 32, endAge: 33, palace: "福德", enginePalace: "福德", group: "福德" },
  { startAge: 34, endAge: 35, palace: "男女", enginePalace: "男女", group: "福德" },
  { startAge: 36, endAge: 36, palace: "妻妾", enginePalace: "夫妻", group: "福德" },
  // ── 官禄段（37-51 岁，共十五年）：官禄/田宅/财帛/奴仆 ──
  { startAge: 37, endAge: 38, palace: "官禄", enginePalace: "官禄", group: "官禄" },
  { startAge: 39, endAge: 40, palace: "田宅", enginePalace: "田宅", group: "官禄" },
  { startAge: 41, endAge: 41, palace: "财帛", enginePalace: "财帛", group: "官禄" },
  { startAge: 42, endAge: 42, palace: "奴仆", enginePalace: "奴仆", group: "官禄" },
  { startAge: 43, endAge: 44, palace: "官禄", enginePalace: "官禄", group: "官禄" },
  { startAge: 45, endAge: 46, palace: "田宅", enginePalace: "田宅", group: "官禄" },
  { startAge: 47, endAge: 47, palace: "财帛", enginePalace: "财帛", group: "官禄" },
  { startAge: 48, endAge: 48, palace: "奴仆", enginePalace: "奴仆", group: "官禄" },
  { startAge: 49, endAge: 50, palace: "官禄", enginePalace: "官禄", group: "官禄" },
  { startAge: 51, endAge: 51, palace: "田宅", enginePalace: "田宅", group: "官禄" },
  // ── 游行段（52-59 岁，共八年）：游行/兄弟/男女/命宫 ──
  { startAge: 52, endAge: 53, palace: "游行", enginePalace: "迁移", group: "游行" },
  { startAge: 54, endAge: 55, palace: "兄弟", enginePalace: "兄弟", group: "游行" },
  { startAge: 56, endAge: 56, palace: "男女", enginePalace: "男女", group: "游行" },
  { startAge: 57, endAge: 57, palace: "命宫", enginePalace: "命宫", group: "游行" },
  { startAge: 58, endAge: 59, palace: "游行", enginePalace: "迁移", group: "游行" },
  // ── 疾厄段（60-66 岁，共七年）：疾厄/财帛/田宅/相貌 ──
  { startAge: 60, endAge: 61, palace: "疾厄", enginePalace: "疾厄", group: "疾厄" },
  { startAge: 62, endAge: 63, palace: "财帛", enginePalace: "财帛", group: "疾厄" },
  { startAge: 64, endAge: 64, palace: "田宅", enginePalace: "田宅", group: "疾厄" },
  { startAge: 65, endAge: 65, palace: "相貌", enginePalace: "相貌", group: "疾厄" },
  { startAge: 66, endAge: 66, palace: "疾厄", enginePalace: "疾厄", group: "疾厄" },
  // ── 妻妾段（67-77 岁，共十一年）：妻妾/命宫/福德/兄弟 ──
  { startAge: 67, endAge: 68, palace: "妻妾", enginePalace: "夫妻", group: "妻妾" },
  { startAge: 69, endAge: 70, palace: "命宫", enginePalace: "命宫", group: "妻妾" },
  { startAge: 71, endAge: 71, palace: "福德", enginePalace: "福德", group: "妻妾" },
  { startAge: 72, endAge: 72, palace: "兄弟", enginePalace: "兄弟", group: "妻妾" },
  { startAge: 73, endAge: 74, palace: "妻妾", enginePalace: "夫妻", group: "妻妾" },
  { startAge: 75, endAge: 76, palace: "命宫", enginePalace: "命宫", group: "妻妾" },
  { startAge: 77, endAge: 77, palace: "福德", enginePalace: "福德", group: "妻妾" },
  // ── 奴仆段（78-82.5 岁，共四年半）：奴仆/相貌/财帛（半岁截） ──
  { startAge: 78, endAge: 79, palace: "奴仆", enginePalace: "奴仆", group: "奴仆" },
  { startAge: 80, endAge: 81, palace: "相貌", enginePalace: "相貌", group: "奴仆" },
  { startAge: 82, endAge: 82.5, palace: "财帛", enginePalace: "财帛", group: "奴仆", note: "原文「八十二财帛半年」" },
  // ── 男女段（83-86 岁，共四年）：男女/福德（三合位命/妻未及飞而段止） ──
  { startAge: 83, endAge: 84, palace: "男女", enginePalace: "男女", group: "男女" },
  { startAge: 85, endAge: 86, palace: "福德", enginePalace: "福德", group: "男女" },
  // ── 田宅段（87-91.5 岁，共四年半）：田宅/官禄/疾厄（半岁截） ──
  { startAge: 87, endAge: 88, palace: "田宅", enginePalace: "田宅", group: "田宅" },
  { startAge: 89, endAge: 90, palace: "官禄", enginePalace: "官禄", group: "田宅" },
  { startAge: 91, endAge: 91.5, palace: "疾厄", enginePalace: "疾厄", group: "田宅", note: "原文「九十一疾厄半年」" },
  // ── 兄弟段（92-96 岁，共五年）：兄弟/游行/福德（末岁存疑） ──
  { startAge: 92, endAge: 93, palace: "兄弟", enginePalace: "兄弟", group: "兄弟" },
  { startAge: 94, endAge: 95, palace: "游行", enginePalace: "迁移", group: "兄弟" },
  { startAge: 96, endAge: 96, palace: "福德", enginePalace: "福德", group: "兄弟" },
  // ── 财帛段（97-100 岁，共四年）：财帛/疾厄 ──
  { startAge: 97, endAge: 98, palace: "财帛", enginePalace: "财帛", group: "财帛" },
  { startAge: 99, endAge: 100, palace: "疾厄", enginePalace: "疾厄", group: "财帛" },
];

/** 原文各段小计（共X年）——诚实照录，用于回归 */
export const FEIXIAN_GROUP_TOTALS: Record<string, number> = {
  "命宫": 15, "相貌": 10, "福德": 11, "官禄": 15, "游行": 8, "疾厄": 7,
  "妻妾": 11, "奴仆": 4.5, "男女": 4, "田宅": 4.5, "兄弟": 5, "财帛": 4,
};

/** 原文段序（飞限详説排列顺序） */
export const FEIXIAN_GROUP_ORDER: string[] = [
  "命宫", "相貌", "福德", "官禄", "游行", "疾厄", "妻妾", "奴仆", "男女", "田宅", "兄弟", "财帛",
];

/**
 * 按虚岁查飞限所飞宫位
 * @param age 虚岁（1-100）；半岁段（82-82.5/91-91.5）取整数岁入口
 * @returns 命中段（原文宫名+引擎宫名+所属段+引证），超出 1-100 返回 null
 */
export function getFeixianAtAge(age: number): FeixianSegment | null {
  if (!Number.isFinite(age)) return null;
  return FEIXIAN_SEGMENTS.find((s) => age >= s.startAge && age <= s.endAge) ?? null;
}

/** 飞限查询结果（带古籍引证） */
export interface FeixianYearDetail {
  age: number;
  /** 原文宫名 */
  feixianPalace: string;
  /** 引擎十二宫名 */
  palaceName: string;
  /** 所属限段宫（原文古名） */
  group: string;
  source: string;
  flag?: "存疑";
}

/** 带引证的年度飞限查询（供洞微大限年度明细标注） */
export function getFeixianYearDetail(age: number): FeixianYearDetail | null {
  const seg = getFeixianAtAge(age);
  if (!seg) return null;
  return {
    age,
    feixianPalace: seg.palace,
    palaceName: seg.enginePalace,
    group: seg.group,
    source: "《星学大成·洞微飞限详説》",
    flag: seg.flag,
  };
}
