/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * processor_natal.ts — 本命星盘计算子引擎
 *
 * 从 processor.ts 提取：天文定位、星曜状态、命盘排布、恩用仇难、化曜、相位等基础计算。
 */

import {
  SystemVersionConfig,
  AstroChart,
  StarPosition,
  PalacePosition,
  EnnYongChouNan,
  TenGanHuaYao,
  AspectRelation69,
  FertilityEvaluationResult,
} from "./types.ts";
import {
  MANSION_CONFIG,
  matchMansion,
  resolveMansionArc,
} from "./mansion_config.ts";
import { PALACE_CONFIG, PALACE_NAMES } from "./palace_config.ts";
import { calculateSiyu } from "./siyu_algorithms.ts";
import {
  getUtcFromLocal,
  getJulianDayFromUtc,
  calculateTrueSolarTime,
  calculateSolarAltitude,
  calculateHighPrecisionOrbitalPositions,
  calculateAscendantLongitude,
  calculateAnalyticalPositions
} from "./astro_ephemeris.ts";
import { solarToLunar } from "./date_selection_engine.ts"; // B2589：观星要诀辨阴阳双晦窗需农历日（精确历 LunarDate.day）
import {
  calculateBazi,
  evaluateFertilityProgression,
} from "./bazi/bazi_engine.ts";
import { calculateConjunctions, calculateAllStarPowers } from "./star_conjunction.ts";
import { evaluateQizhengChildrenGuan } from "./qizheng/qizheng_children_guan.ts";
import { assessGuanxingMifa } from "./qizheng/qizheng_guanxing_mifa.ts"; 
import { assessWangdouShangpian } from "./qizheng/qizheng_wangdou_shangpian.ts";
import { assessFandian, assessRangdian, assessTaiyinChuyuan } from "./qizheng/qizheng_fandian_shangsu.ts"; // B2219 犯殿伤宿 / B2221 让殿 / B2223 出垣
import { assessErbaiZhenjing } from "./qizheng/qizheng_erbai_zhenjing.ts"; // B2227 二百字真经首批
import { assessButianJingju } from "./qizheng/qizheng_butian_jingju.ts"; // B2237 步天经警句十二宫喜忌
import { assessButianYulun, assessButianGuijian } from "./qizheng/qizheng_butian_jingju.ts"; // B2239/B2241 步天经余论与富贵篇
import { assessAnmingLeiji } from "./qizheng/qizheng_anming_leiji.ts"; // B2251 十二宫安命论乐忌曜
import { assessDeling } from "./qizheng/qizheng_deling.ts"; // B2215 得令线
import { assessWangdouZhongxia } from "./qizheng/qizheng_wangdou_zhongxia.ts"; // B2185 望斗经中下篇判据
import { assessMinghaiWangdu, assessMinghaiQiaomiao } from "./qizheng/qizheng_miao_table.ts";
import { assessChenDuxianAnming } from "./qizheng/qizheng_chenduxian_anming_xingxue.ts"; // B2193 安命十二宫论 // B2189 度级旺度注记 // B2181 望斗经上篇宫星断语八线
// B1881：元妙经解四十二详论（本命盘十一线注记）
import { assessYuanmiao42 } from "./qizheng/qizheng_yuanmiao_42.ts";
// B1885：诸煞秘要赋（本命盘煞宫/灾期/组合判语）
import { assessZhushaMiyao } from "./qizheng/qizheng_zhusha_miyao.ts";
// B1889：诸煞倒限十忌+歌断（本命可判六线）
import { assessZhushaDaoxian } from "./qizheng/qizheng_zhusha_daoxian.ts";
// B1893：神煞位补全（天经地纬/注受/天乙玉堂/文昌）
import { assessShenshaWei } from "./qizheng/qizheng_shensha_wei.ts";// B1879 观星要诀二十四秘法
import { assessChanSuGe } from "./qizheng/qizheng_chanxu_ge.ts";// B3223 星曜躔宿歌断首片

// ── 儒略日 ──────────────────────────────────────────────────────────

export function getJulianDate(dateTimeStr: string): number {
  const d = new Date(dateTimeStr);
  if (isNaN(d.getTime())) {
    return 2451545.0;
  }
  const time = d.getTime();
  return (time / 86400000) + 2440587.5;
}

// ── 昼夜判定 ──────────────────────────────────────────────────────────

export function determineDayNight(decimalHour: number, longitude: number, latitude: number) {
  let isDaytime = decimalHour >= 6.0 && decimalHour < 18.0;
  let twilightStatus = "常规光线";

  if (decimalHour >= 5.0 && decimalHour < 6.0) {
    twilightStatus = "晨昏黎明微光 (Civil Twilight, 太阴移交太阳之时)";
    isDaytime = true;
  } else if (decimalHour >= 18.0 && decimalHour < 19.0) {
    twilightStatus = "晨昏暮色微光 (Civil Twilight, 太阳移交太阴之时)";
    isDaytime = false;
  } else if (decimalHour >= 19.0 && decimalHour < 19.5) {
    twilightStatus = "航海暮光 (Nautical Twilight)";
    isDaytime = false;
  } else if (isDaytime) {
    twilightStatus = "日光充沛 (晴天昼生，太阳执令)";
  } else {
    twilightStatus = "夜幕降临 (太阴执令)";
  }

  return { isDaytime, twilightStatus };
}

// ── 七政黄经（备用） ─────────────────────────────────────────────────

export function calculateSevenRegulators(jd: number): Record<string, { longitude: number; speed: number; isRetrograde: boolean }> {
  const diffDays = jd - 2451545.0;
  const sunMean = (280.466 + 0.98564736 * diffDays) % 360;
  const sunCorrection = 1.915 * Math.sin((357.529 + 0.98560028 * diffDays) * Math.PI / 180);
  let sunLong = (sunMean + sunCorrection + 360) % 360;

  const moonMean = (218.316 + 13.176396 * diffDays) % 360;
  const moonCorrection = 6.289 * Math.sin((134.963 + 13.064993 * diffDays) * Math.PI / 180);
  let moonLong = (moonMean + moonCorrection + 360) % 360;

  const jupMean = (34.35 + 0.083085 * diffDays) % 360;
  const earthMean = (100.46 + 0.9856 * diffDays) % 360;
  const jupRetroGradeWave = 4.2 * Math.cos((earthMean - jupMean) * Math.PI / 180);
  const jupLong = (jupMean + jupRetroGradeWave + 360) % 360;
  const jupSpeed = 0.083 + 0.05 * Math.sin((earthMean - jupMean) * Math.PI / 180);

  const marsMean = (355.17 + 0.524032 * diffDays) % 360;
  const marsRetroGradeWave = 8.5 * Math.cos((earthMean - marsMean) * Math.PI / 180);
  const marsLong = (marsMean + marsRetroGradeWave + 360) % 360;
  const marsSpeed = 0.524 + 0.3 * Math.sin((earthMean - marsMean) * Math.PI / 180);

  const satMean = (50.07 + 0.033459 * diffDays) % 360;
  const satRetroGradeWave = 2.1 * Math.cos((earthMean - satMean) * Math.PI / 180);
  const satLong = (satMean + satRetroGradeWave + 360) % 360;
  const satSpeed = 0.033 + 0.015 * Math.sin((earthMean - satMean) * Math.PI / 180);

  const venMean = (181.97 + 1.602130 * diffDays) % 360;
  const venRetroGradeWave = 5.6 * Math.cos((earthMean - venMean) * Math.PI / 180);
  const venLong = (venMean + venRetroGradeWave + 360) % 360;
  const venSpeed = 1.62 + 1.1 * Math.sin((earthMean - venMean) * Math.PI / 180);

  const mercMean = (252.25 + 4.09233 * diffDays) % 360;
  const mercRetroGradeWave = 4.8 * Math.cos((earthMean - mercMean) * Math.PI / 180);
  const mercLong = (mercMean + mercRetroGradeWave + 360) % 360;
  const mercSpeed = 4.09 + 3.2 * Math.sin((earthMean - mercMean) * Math.PI / 180);

  return {
    "太阳": { longitude: sunLong, speed: 0.9856, isRetrograde: false },
    "太阴": { longitude: moonLong, speed: 13.176, isRetrograde: false },
    "木星": { longitude: jupLong, speed: jupSpeed, isRetrograde: jupSpeed < 0 },
    "火星": { longitude: marsLong, speed: marsSpeed, isRetrograde: marsSpeed < 0 },
    "土星": { longitude: satLong, speed: satSpeed, isRetrograde: satSpeed < 0 },
    "金星": { longitude: venLong, speed: venSpeed, isRetrograde: venSpeed < 0 },
    "水星": { longitude: mercLong, speed: mercSpeed, isRetrograde: mercSpeed < 0 }
  };
}

// ── 星曜明暗度 ────────────────────────────────────────────────────────

export function checkStarState(
  starName: string,
  longitude: number,
  isDaytime: boolean,
  palaceName: string,
  ruler: string,
  jd?: number,
  /* B950：宿度体系（可选取，缺省 CLASSICAL_LIMIT 保持向后兼容）——殿宿判定须与本命
     宿度框架一致，原硬编码 CLASSICAL_LIMIT 在非默认体系（MODERN_ECLIPTIC 等）下错宿 */
  mansionSystem?: string,
) {
  if (starName === "太阳") return isDaytime ? "明" : "暗";
  if (starName === "太阴") {
    // B2587 语证实装（XMSY_GL_002《果老星宗·观星要诀·明暗篇》）：
    // 「凡初一二三四五日，戌亥子丑时生人，日月俱晦」——朔后五日（农历初一至初五，
    // 天文口径=日月黄经差 elu<68°：月行日均≈12.2-13.5°（近地点更快），初五夜末 elu≈65°，68° 含尽初五、不含初六日末）夜间（!isDaytime
    // 近似原文戌亥子丑四夜时）太阴不「明」而判「晦/暗」——覆盖旧实现「夜太阴恒明」的 FN。
    // 太阳侧原文同判「晦」，但其夜间本就判暗，无增量。
    if (!isDaytime && jd != null) {
      try {
        const pos = calculateAnalyticalPositions(jd);
        const elu = ((pos["太阴"].longitude - pos["太阳"].longitude) % 360 + 360) % 360;
        // B2588 补第二晦窗：原文「二十六七八九三十日酉戌亥子丑时生人，亦谓日月俱晦」
        // ——月末残月窗 elu>292°（=360-68°，廿六夜末起 elu≈308°→朔前 360°，同 68° 镜像阈）；
        // 原文残月窗起于廿六（朔窗初一早一日），292° 镜像即含尽廿六~三十、不含廿五。
        if (elu < 68 || elu > 292) return "暗";
      } catch { /* 星历异常时回落旧口径（诚实回退，不阻断排盘） */ }
    }
    return isDaytime ? "暗" : "明";
  }
  if (starName === "罗睺" || starName === "计都" || starName === "月孛") return isDaytime ? "半" : "明";
  if (starName === ruler) return "明";
  // 入垣/升殿判定（批次69，定义层补全）：《张果星宗》「十一曜定格」原文表值
  // ——「岁星居垣：木在寅亥二宫。荧惑居垣：火在卯戌二宫。镇星居垣：土在
  // 子丑二宫。太白居垣：金在辰酉二宫。辰星居垣：水在巳申二宫」「木星升
  // 殿：木躔角斗奎井四宿。火星：尾室觜翼。土星：女胃柳氐。金星：亢牛娄
  // 鬼。水星：箕壁参轸」；「星辰入垣图」篇「凡入垣星辰，掌身命官福、田财
  // 妻嗣等，主者为合格」。五星落居垣宫或躔升殿宿 → 「明」（庙旺图/喜乐
  // 图表值原文缺图亡佚，维持简化实现）。
  const HENG_PALACE: Record<string, string[]> = {
    "木星": ["寅", "亥"], "火星": ["卯", "戌"], "土星": ["子", "丑"],
    "金星": ["辰", "酉"], "水星": ["巳", "申"],
  };
  const DIAN_MANSION: Record<string, string[]> = {
    "木星": ["角", "斗", "奎", "井"], "火星": ["尾", "室", "觜", "翼"],
    "土星": ["女", "胃", "柳", "氐"], "金星": ["亢", "牛", "娄", "鬼"],
    "水星": ["箕", "壁", "参", "轸"],
  };
  /**
   * B4496/B4497 —— **四余（尤其紫气）不参与庙/垣/殿判定**，一路落到末尾 `return "半"`：
   * `starPowers['紫气'].brightnessScore` 恒 40（实测在**申（其庙）**也判「半」）。
   *
   * 语证已备（`qizheng_miao_table.ts` 的 `rumiao` 卷，三源对拍：张果「紫气申宫总一同」/
   * 大成「紫气申宫」/ 命海「紫炁申宫總一同」），**但本批先不改判据**：
   * 实测把四余纳入庙判 ⇒ 紫气由「半(40)」变「明(75)」，连带 `getQizhengMonthlyEventWindows`
   * 的月限命中窗与"长驻星"触发判定变化（`b1142`/`b1145` 的真值基线随之失配）。
   * 那两条锁记录的是**引擎真实输出**，改判据等于改结论 ⇒ 需先有人裁定"月限/长驻星系是否应受四余亮度影响"，
   * 再连同基线一起重定。此处保留原行为 + 单一真源入口，避免下一个人再"顺便修一下"。
   * 现状登记：`audit:degenerate` 的 `KNOWN_GAPS`。
   */
  if (HENG_PALACE[starName]?.includes(palaceName)) return "明";
  // B396（B82d 修复）：DIAN_MANSION 殿宿判定与宿度表同框架——先经 Spica 移位
  //   转距星累计弧再查表（旧直配绝对黄经整体错位 ~193°）
  // B954：框架解析统一走 resolveMansionArc（含 CHINESE_EQUATORIAL 赤经分支——
  // 原实现仅做岁差移位，该体系用户在殿宿判定上会错宿）
  const mansionTable950 = (MANSION_CONFIG as Record<string, typeof MANSION_CONFIG.CLASSICAL_LIMIT>)[
    mansionSystem ?? 'CLASSICAL_LIMIT'
  ] ?? MANSION_CONFIG.CLASSICAL_LIMIT;
  const dianArc = resolveMansionArc(longitude, mansionTable950, jd);
  // B953：统一经 matchMansion（内部按表总跨归一 → SHOUSHI 365.25 / GUOLAO_SONG 359.50 不再错宿）
  const mansion = matchMansion(dianArc, mansionTable950);
  if (mansion && DIAN_MANSION[starName]?.includes(mansion.name)) return "明";
  return "半";
}

// ── 黄经→宫舍/宿度定位 ────────────────────────────────────────────────

/** 黄经 → 地支宫单源映射（B1324 导出：科名星庙旺判定复用，勿在他文件另立同表）。
 *  宫序为绝对黄经框架 30° 分段：0-30°=戌、30-60°=酉……（与 locatePalaceAndMansion 同源） */
export const PALACE_BRANCH_ORDER: readonly string[] = ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"];

/** 黄经（绝对黄经框架，春分点=0°）→ 地支宫名 */
export function branchPalaceOfLongitude(long: number): string {
  const normLong = (long % 360 + 360) % 360;
  return PALACE_BRANCH_ORDER[Math.floor(normLong / 30)];
}

export function locatePalaceAndMansion(
  long: number,
  mansionList: typeof MANSION_CONFIG.CLASSICAL_LIMIT,
  jd?: number
): { palaceIndex: number; palaceName: string; branchPalace: string; mansionName: string; mansionDegree: number; mansionDegreeIn宿: number; ruler: string } {
  const normLong = (long % 360 + 360) % 360;
  const palaceIndex = Math.floor(normLong / 30);
  const mapBranchesOrder = PALACE_BRANCH_ORDER;
  const palaceName = mapBranchesOrder[palaceIndex];

  // B396（B82d 修复）：宿度表 startArc 为「角宿距星=0°」距星累计弧，而行星解算
  //   产出标准天文黄经（春分点=0°，Meeus 月锚/b307 契约已验证）。两框架差一个
  //   岁差时变移位 K(t)（Spica J2000=203.841°+0.0139694°/yr，见 mansion_config
  //   溯源头注+《星学大成》过宫歌宋代闭合证据）。宿匹配与宿内度数用移位后弧；
  //   宫映射为绝对黄经框架，维持直配。
  // B397：CHINESE_EQUATORIAL 表为 J2000 赤经累计弧——黄经先经线性岁差回退到
  //   J2000 历元，再经 eclipticToRightAscension 黄赤变换、减 Spica 赤经锚后查表
  //   （详见 mansion_config.ts 赤道框架锚头注）。school 由表对象身份反解，
  //   外部传入匿名表时按黄道口径处理（与旧签名兼容）。
  // ⚠️ developer 操作化注记：jd 省缺时用 J2000 锚；jd 应传产生该黄经的历元
  //   （本命盘=出生 jd，行运盘=行运 jd）。线性岁差近似，1900-2100 年误差 <0.2°。
  // B954：框架解析统一走 resolveMansionArc（岁差移位 + CHINESE_EQUATORIAL 赤经分支合一）
  const lookupArc = resolveMansionArc(long, mansionList, jd);
  // B953：统一经 matchMansion（内部按表总跨归一）；未命中回落首宿保持旧兜底语义
  const matchedMansion = matchMansion(lookupArc, mansionList) ?? mansionList[0];

  const mansionDegreeIn宿 = lookupArc - matchedMansion.startArc;

  return {
    palaceIndex,
    palaceName,
    branchPalace: palaceName,
    mansionName: matchedMansion.name,
    mansionDegree: Number(normLong.toFixed(2)),
    mansionDegreeIn宿: Number(mansionDegreeIn宿.toFixed(2)),
    ruler: matchedMansion.ruler
  };
}

// ── 五行映射与生克（B3004 迁 qizheng/wuxing_constants.ts，此处 re-export 保 API） ──

export { STAR_ELEMENTS_MAP, ELEMENT_GENERATES_MAP, ELEMENT_OVERCOMES_MAP } from "./qizheng/wuxing_constants.ts";
import { STAR_ELEMENTS_MAP, ELEMENT_GENERATES_MAP, ELEMENT_OVERCOMES_MAP } from "./qizheng/wuxing_constants.ts";

// ── 恩用仇难 ──────────────────────────────────────────────────────────

export function calculateEnnYongChouNan(mingDuRuler: string): EnnYongChouNan {
  const tiElement = STAR_ELEMENTS_MAP[mingDuRuler] || "木";
  const enStars: string[] = [];
  const yongStars: string[] = [];
  const xieStars: string[] = [];
  const chouStars: string[] = [];
  const nanStars: string[] = [];

  for (const [sName, el] of Object.entries(STAR_ELEMENTS_MAP)) {
    if (ELEMENT_GENERATES_MAP[el] === tiElement) enStars.push(sName);
    else if (el === tiElement) yongStars.push(sName);
    else if (ELEMENT_GENERATES_MAP[tiElement] === el) xieStars.push(sName);
    else if (ELEMENT_OVERCOMES_MAP[tiElement] === el) chouStars.push(sName);
    else if (ELEMENT_OVERCOMES_MAP[el] === tiElement) nanStars.push(sName);
  }

  /**
   * B4515 —— **逐星依据**（"论证不够"的直接补强，纯派生不评分）：
   * 每颗星给「五行 + 角色 + 凭什么」，七政面板与导出都能逐条核对，
   * 而不是只看到一排星名（B4411 同族：结论必须能回答"为什么"）。
   */
  const roleOf = (sName: string, el: string): { role: '体' | '恩' | '用' | '泄' | '仇' | '难'; reason: string } | null => {
    if (sName === mingDuRuler) return { role: '体', reason: `命度主（体星），五行属${el}` };
    if (ELEMENT_GENERATES_MAP[el] === tiElement) return { role: '恩', reason: `${el}生${tiElement}（生我者恩）` };
    if (el === tiElement) return { role: '用', reason: `${el}与体同气（同我者用）` };
    if (ELEMENT_GENERATES_MAP[tiElement] === el) return { role: '泄', reason: `${tiElement}生${el}（我生者泄）` };
    if (ELEMENT_OVERCOMES_MAP[tiElement] === el) return { role: '仇', reason: `${tiElement}克${el}（我克者仇）` };
    if (ELEMENT_OVERCOMES_MAP[el] === tiElement) return { role: '难', reason: `${el}克${tiElement}（克我者难）` };
    return null;
  };
  const basis = Object.entries(STAR_ELEMENTS_MAP)
    .map(([sName, el]) => {
      const r = roleOf(sName, el);
      return r ? { star: sName, element: el, role: r.role, reason: r.reason } : null;
    })
    .filter((x) => x !== null);

  return { tiStar: mingDuRuler, tiElement, enStars, yongStars, xieStars, chouStars, nanStars, basis };
}

// ── 四时旺衰 ──────────────────────────────────────────────────────────

export function getSeasonalStrength(monthZhi: string, starName: string): string {
  const el = STAR_ELEMENTS_MAP[starName];
  if (!el) return "平";
  let season = "春";
  if (["寅", "卯", "辰"].includes(monthZhi)) season = "春";
  else if (["巳", "午", "未"].includes(monthZhi)) season = "夏";
  else if (["申", "酉", "戌"].includes(monthZhi)) season = "秋";
  else if (["亥", "子", "丑"].includes(monthZhi)) season = "冬";
  // 通行五态「旺相休囚死」：当令旺、我生相、生我休、克我囚、我克死
  // （原表把「休」误写为十二长生的「胎」，2026-08-30 三系审计批次21修正）
  const matrix: Record<string, Record<string, string>> = {
    "春": { "木": "旺", "火": "相", "土": "死", "金": "囚", "水": "休" },
    "夏": { "火": "旺", "土": "相", "金": "死", "水": "囚", "木": "休" },
    "秋": { "金": "旺", "水": "相", "木": "死", "火": "囚", "土": "休" },
    "冬": { "水": "旺", "木": "相", "火": "死", "土": "囚", "金": "休" }
  };
  return matrix[season][el] || "平";
}

// ── 余奴犯主 ──────────────────────────────────────────────────────────

export function calculateYunuRelations(stars: Record<string, StarPosition>, eycn: EnnYongChouNan): string[] {
  const relations: string[] = [];
  const slaveMasterPairs = [
    { slave: "月孛", master: "水星" },
    { slave: "紫气", master: "木星" },
    { slave: "罗睺", master: "火星" },
    { slave: "计都", master: "土星" }
  ];
  for (const pair of slaveMasterPairs) {
    const sStar = stars[pair.slave];
    const mStar = stars[pair.master];
    if (sStar && mStar) {
      const isConjunction = sStar.palaceName === mStar.palaceName;
      const diff = Math.abs(sStar.longitude - mStar.longitude);
      const normDiff = Math.abs((diff + 180) % 360 - 180);
      const isOpposition = Math.abs(normDiff - 180) < 8.0;
      if (isConjunction || isOpposition) {
        relations.push(`${pair.slave}余奴犯主于[${sStar.derivedHouse || "命宫"}]宫（与${pair.master}${isConjunction ? "同宫" : "对冲"}）`);
      } else {
        const activeNan = eycn.nanStars.find(ns => stars[ns]);
        if (activeNan) {
          const nanEl = STAR_ELEMENTS_MAP[activeNan];
          const slaveEl = STAR_ELEMENTS_MAP[pair.slave];
          if (ELEMENT_OVERCOMES_MAP[slaveEl] === nanEl) {
            relations.push(`${pair.slave}作奴护主，制衡难星${activeNan}`);
          }
        }
      }
    }
  }
  return relations;
}

// ── 十干化曜 ──────────────────────────────────────────────────────────

const ELEVEN_STARS = [
  "罗睺", "计都", "紫气", "月孛", "金星", "木星",
  "水星", "火星", "土星", "太阳", "太阴"
];

/**
 * 十干化曜·禄星映射表
 * 来源古籍：《星命易学》卷四·天干化曜篇、《果老星宗》卷三·论十干化禄
 *
 * 甲禄在火星、乙禄在木星（乙寄木）、丙禄在太阳、丁禄在太阴、
 * 戊禄在土星、己禄在太阴（己寄水）、庚禄在水星、辛禄在金星、
 * 壬禄在罗睺（壬寄木→罗为火余）、癸禄在计都（癸寄水→计为土余）
 *
 * 索引对应 ELEVEN_STARS 数组位置。
 */
const GAN_LU_INDEX: Record<string, number> = {
  "甲": 7, "乙": 5, "丙": 9, "丁": 10, "戊": 8,
  "己": 10, "庚": 6, "辛": 4, "壬": 0, "癸": 1,
};

/**
 * 十干化曜·衰星映射表
 * 来源古籍：《果老星宗》卷三·十干化曜、《星命易学》卷四·天干化曜
 *
 * "衰"取五行泄气之义：禄星所生之曜即为衰星。
 * 索引对应 ELEVEN_STARS：罗睺(0) 计都(1) 紫气(2) 月孛(3) 金星(4) 木星(5) 水星(6) 火星(7) 土星(8) 太阳(9) 太阴(10)
 *
 * 甲禄火→火生土→衰=土星(8)   乙禄木→木生火→衰=火星(7)
 * 丙禄日→日光泄于金→衰=金星(4)  丁禄月→月光泄于水→衰=水星(6)
 * 戊禄土→土生金→衰=金星(4)   己禄月→月火泄气→衰=火星(7)
 * 庚禄金→金生水→衰=水星(6)   辛禄金→金生水→衰=水星(6)
 * 壬禄罗(火余)→火生土→衰=土星(8)  癸禄计(土余)→土生金→衰=紫气(2)
 *
 * 校验：索引必须严格指向 ELEVEN_STARS 中正确的星曜名称，不可指向虚星（罗睺/计都/月孛）。
 */
const GAN_SHUAI_INDEX: Record<string, number> = {
  "甲": 8, "乙": 7, "丙": 4, "丁": 6, "戊": 4,
  "己": 7, "庚": 6, "辛": 6, "壬": 8, "癸": 2,
};

export function calculateTenGanHuaYao(gan: string): TenGanHuaYao {
  const N = ELEVEN_STARS.length;
  const lu = GAN_LU_INDEX[gan] ?? GAN_LU_INDEX["甲"];
  const shuai = GAN_SHUAI_INDEX[gan] ?? GAN_SHUAI_INDEX["甲"];
  const rev = (offset: number) => ELEVEN_STARS[(lu - offset + N) % N];
  const fwd = (offset: number) => ELEVEN_STARS[(lu + offset) % N];
  return {
    禄: ELEVEN_STARS[lu], 权: rev(2), 印: rev(4), 刑: rev(6), 囚: rev(8),
    科: fwd(2), 贵: fwd(4), 衰: ELEVEN_STARS[shuai], 福: fwd(6), 败: fwd(8),
  };
}

// ── 69组相位 ──────────────────────────────────────────────────────────

export function calculateAspects69(
  stars: Record<string, StarPosition>,
  ascLong: number,
  moonLong: number
): AspectRelation69[] {
  const subjects: { name: string; longitude: number }[] = [];
  for (const [name, star] of Object.entries(stars)) {
    subjects.push({ name, longitude: star.longitude });
  }
  subjects.push({ name: "命宫", longitude: ascLong });
  subjects.push({ name: "身宫", longitude: moonLong });

  const relations: AspectRelation69[] = [];
  for (let i = 0; i < subjects.length; i++) {
    for (let j = i + 1; j < subjects.length; j++) {
      const sA = subjects[i];
      const sB = subjects[j];
      const diff = Math.abs(sA.longitude - sB.longitude);
      const normDiff = Math.abs((diff + 180) % 360 - 180);

      let aspectType = "无";
      let description = "";
      if (normDiff < 8.0) { aspectType = "合相 (0°)"; description = "两曜同经合度，气场重叠。"; }
      else if (Math.abs(normDiff - 30) < 3.0) { aspectType = "半六合 (30°)"; description = "两曜相距一宫，气场微弱照应。"; }
      else if (Math.abs(normDiff - 60) < 6.0) { aspectType = "六合照 (60°)"; description = "两曜相生照应，吉庆相扶。"; }
      else if (Math.abs(normDiff - 90) < 6.0) { aspectType = "相刑 (90°)"; description = "两曜交叉战克，执拗阻碍。"; }
      else if (Math.abs(normDiff - 120) < 6.0) { aspectType = "三合拱 (120°)"; description = "两曜三方拱护，气通本源，大吉。"; }
      else if (Math.abs(normDiff - 180) < 8.0) { aspectType = "对冲 (180°)"; description = "两曜隔宫对照，冲战对峙。"; }

      if (aspectType !== "无") {
        // B3867：两侧各自兜底成「木」⇒ 缺数据判「同」（平行调和）。先判解析成功，缺数据写「未知」
        const elARaw = STAR_ELEMENTS_MAP[sA.name];
        const elBRaw = STAR_ELEMENTS_MAP[sB.name];
        const elA = elARaw ?? "木";
        const elB = elBRaw ?? "木";
        let elementRel = "平";
        if (!elARaw || !elBRaw) elementRel = "未知";
        else if (ELEMENT_OVERCOMES_MAP[elA] === elB) elementRel = "克";
        else if (ELEMENT_GENERATES_MAP[elA] === elB) elementRel = "生";
        else if (elA === elB) elementRel = "同";

        relations.push({
          starA: sA.name, starB: sB.name,
          angle: Number(normDiff.toFixed(2)),
          aspectType, elementRel,
          relationType: elementRel === "克" ? "相克战克" : elementRel === "生" ? "相生拱合" : "平行调和",
          description: `${sA.name}与${sB.name}呈 ${aspectType} 相位关系。${description}`
        });
      }
    }
  }

  const getAspectExactAngle = (type: string) => {
    if (type.includes("0°")) return 0;
    if (type.includes("30°")) return 30;
    if (type.includes("60°")) return 60;
    if (type.includes("90°")) return 90;
    if (type.includes("120°")) return 120;
    return 180;
  };
  relations.sort((a, b) => {
    const orbA = Math.abs(a.angle - getAspectExactAngle(a.aspectType));
    const orbB = Math.abs(b.angle - getAspectExactAngle(b.aspectType));
    return orbA - orbB;
  });
  return relations.slice(0, 69);
}

// ── 核心命盘排布 ──────────────────────────────────────────────────────

export function generateAstroChart(
  dateTimeStr: string,
  longitude: number,
  latitude: number,
  config: SystemVersionConfig,
  timeZone: string = "Asia/Shanghai",
  gender: string = "男",
  maritalStatus: string = "未婚"
): AstroChart {
  const configDefaults: Partial<SystemVersionConfig> = {
    sourceEdition: "XMSY_V1_GUJI",
    siyuAlgorithm: "GEOCENTRIC_CORRECTED",
    mansionSystem: "CLASSICAL_LIMIT",
    dayNightPrecision: true,
  };
  const activeConfig = { ...configDefaults, ...(config || {}) } as SystemVersionConfig;

  const utcDate = getUtcFromLocal(dateTimeStr, timeZone);
  const jd = getJulianDayFromUtc(utcDate);
  const { trueSolarClockDecimal, trueSolarLocalIsoNoZone } = calculateTrueSolarTime(utcDate, longitude);
  // B594【语义修复】昼夜判据升级天文地平主源：太阳高度角（依出生地经纬+时刻）> −0.833°（含大气折射
  // 的天文日出定义）为昼——果老昼夜分盘/「昼生忌火罗夜生忌土计」均以太阳在地平线上下为准；
  // 原 determineDayNight 固定地方钟面 6-18 且收经纬不使用，乌鲁木齐/高纬冬季可错 1-2 小时。
  // determineDayNight 保留作回退与向后兼容（processor 重导出）。
  let isDaytime: boolean;
  let twilightStatus: string;
  // B958：昼夜判据**接入配置开关** `dayNightPrecision`（SystemVersionConfig，界面「晨昏及微光
  //   精密判定」）。此前该开关**写而不读**（引擎恒走天文判据）→ 用户关闭亦无变化（诚实化缺陷）。
  //   · true（默认）：天文地平主源——太阳高度角 > −0.833°（含大气折射的天文日出定义）为昼；
  //   · false：传统钟点判据——真太阳时钟面 6-18 时（含晨昏微光带），与古籍「日出卯、日入酉」
  //     一脉相承，作为可复现的存量口径。
  //   两条路径均以**真太阳时**为准（不回落钟表时），异常时仍回退钟点判据。
  if (activeConfig.dayNightPrecision) {
    try {
      const sunAlt = calculateSolarAltitude(jd, longitude, latitude);
      isDaytime = sunAlt > -0.833;
      twilightStatus = `天文地平判据（太阳高度 ${sunAlt.toFixed(2)}°，${isDaytime ? "昼" : "夜"}）`;
    } catch {
      ({ isDaytime, twilightStatus } = determineDayNight(trueSolarClockDecimal, longitude, latitude));
    }
  } else {
    ({ isDaytime, twilightStatus } = determineDayNight(trueSolarClockDecimal, longitude, latitude));
  }
  const mansionList = MANSION_CONFIG[activeConfig.mansionSystem] || MANSION_CONFIG.CLASSICAL_LIMIT;
  const highPrecisionPlanets = calculateHighPrecisionOrbitalPositions(jd, longitude, latitude);

  const siyuRes = calculateSiyu(jd, activeConfig.siyuAlgorithm, {
    ziqi: activeConfig.ziqiAlgorithm,
    yuebo: activeConfig.yueboAlgorithm,
    rahu: activeConfig.rahuAlgorithm,
    ketu: activeConfig.ketuAlgorithm
  });

  const starObj: Record<string, StarPosition> = {};
  const mergeStars: Record<string, { longitude: number; speed: number; isRetrograde: boolean }> = {
    "太阳": highPrecisionPlanets["太阳"],
    "太阴": highPrecisionPlanets["太阴"],
    "水星": highPrecisionPlanets["水星"],
    "金星": highPrecisionPlanets["金星"],
    "火星": highPrecisionPlanets["火星"],
    "木星": highPrecisionPlanets["木星"],
    "土星": highPrecisionPlanets["土星"],
    "罗睺": { longitude: siyuRes["罗睺"].correctedLongitude, speed: siyuRes["罗睺"].speed, isRetrograde: siyuRes["罗睺"].speed < 0 },
    "计都": { longitude: siyuRes["计都"].correctedLongitude, speed: siyuRes["计都"].speed, isRetrograde: siyuRes["计都"].speed < 0 },
    "紫气": { longitude: siyuRes["紫气"].correctedLongitude, speed: siyuRes["紫气"].speed, isRetrograde: siyuRes["紫气"].speed < 0 },
    "月孛": { longitude: siyuRes["月孛"].correctedLongitude, speed: siyuRes["月孛"].speed, isRetrograde: siyuRes["月孛"].speed < 0 }
  };

  for (const [starName, starData] of Object.entries(mergeStars)) {
    const spaceLoc = locatePalaceAndMansion(starData.longitude, mansionList, jd);
    const brightness = checkStarState(starName, starData.longitude, isDaytime, spaceLoc.palaceName, spaceLoc.ruler, jd, activeConfig.mansionSystem);
    starObj[starName] = {
      name: starName,
      longitude: Number(starData.longitude.toFixed(2)),
      speed: Number(starData.speed.toFixed(5)),
      isRetrograde: starData.isRetrograde,
      palaceIndex: spaceLoc.palaceIndex,
      palaceName: spaceLoc.palaceName,
      branchPalace: spaceLoc.branchPalace,
      derivedHouse: "",
      mansionName: spaceLoc.mansionName,
      mansionDegree: spaceLoc.mansionDegree,
      mansionDegreeIn宿: spaceLoc.mansionDegreeIn宿,
      brightness
    };
  }

  const ascendantLongitude = calculateAscendantLongitude(jd, longitude, latitude);
  const ascendantLoc = locatePalaceAndMansion(ascendantLongitude, mansionList, jd);
  const mingGongName = ascendantLoc.palaceName;
  const mingDuName = ascendantLoc.mansionName;
  const mingDuRuler = ascendantLoc.ruler;

  const moonData = starObj["太阴"];
  const shenGongName = moonData.palaceName;
  const shenDuName = moonData.mansionName;
  const shenDuRuler = locatePalaceAndMansion(moonData.longitude, mansionList, jd).ruler;

  const mingGongObj = PALACE_CONFIG[mingGongName];
  const shenGongObj = PALACE_CONFIG[shenGongName];

  const palaces: Record<string, PalacePosition> = {};
  const branchIdxArr = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const mingGongBranchIdx = branchIdxArr.indexOf(mingGongName);
  for (let i = 0; i < 12; i++) {
    const curBranchIdx = (mingGongBranchIdx - i + 12) % 12;
    const branchName = branchIdxArr[curBranchIdx];
    const palName = PALACE_NAMES[i];
    const fileIndex = PALACE_BRANCH_ORDER.indexOf(branchName);
    const startLong = fileIndex * 30;
    const endLong = (fileIndex + 1) * 30;
    palaces[palName] = {
      name: palName, index: i,
      startLongitude: startLong, endLongitude: endLong,
      rulerStar: PALACE_CONFIG[branchName].traditionalRuler,
      branchPalace: branchName
    };
  }

  const mapBranches = ["戌", "酉", "申", "未", "午", "巳", "辰", "卯", "寅", "丑", "子", "亥"];
  const mingIndex = mapBranches.indexOf(mingGongName);
  for (const [starName, star] of Object.entries(starObj)) {
    const targetIndex = mapBranches.indexOf(star.palaceName);
    const offset = (targetIndex - mingIndex + 12) % 12;
    const derivedHouse = PALACE_NAMES[offset];
    star.branchPalace = star.palaceName;
    star.derivedHouse = derivedHouse;
    star.lifePalaceName = derivedHouse;
  }

  const bazi = calculateBazi(dateTimeStr, longitude, latitude, timeZone, gender, activeConfig.useTrueSolarTime !== false);
  const fertility = evaluateFertilityProgression(bazi, bazi);

  const ennYongChouNan = calculateEnnYongChouNan(mingDuRuler);
  const seasonalStrength: Record<string, string> = {};
  const monthZhi = bazi.month.zhi;
  for (const starName of Object.keys(starObj)) {
    seasonalStrength[starName] = getSeasonalStrength(monthZhi, starName);
  }
  const yunuRelations = calculateYunuRelations(starObj, ennYongChouNan);
  const moonLong = starObj["太阴"].longitude;
  const aspects69 = calculateAspects69(starObj, ascendantLongitude, moonLong);
  const yearGan = bazi.year.gan;
  const huaYao = calculateTenGanHuaYao(yearGan);

  const conjunctions = calculateConjunctions(starObj);
  const starPowers = calculateAllStarPowers({
    stars: starObj, isDaytime, bazi,
  } as unknown as AstroChart);
  // B1300：七政域小儿关（安命宫+季节忌宫，命海卷二语证；纯标注不参与评分）
  const qizhengChildrenGuan = evaluateQizhengChildrenGuan(mingGongName, bazi.month.zhi);
  // B1879：观星要诀二十四秘法（本命盘八线，张果星宗语证；注记级不评分）
  // B2589：补传农历日（solarToLunar 精确历）激活「辨阴阳」双晦窗判定——旧调用不传
  //   lunarDay 导致农历 26-30 酉戌亥子丑时/初一初五戌亥子丑时生人恒不触发（死代码 FN）
  const birthDate = new Date(dateTimeStr);
  // B2757：1857-01-26 前（B1188 农历查表基准外）solarToLunar 抛 RangeError → 捕获降级
  //   undefined（观星秘法双晦窗跳过，同 B2589 未传语义）——否则整个七政/跨系统链对
  //   历史命例（B408 果老 1419 双案等）文件级不可算（engine 全量扫描 35 失败中的
  //   6 个 (0 test) 文件传染源）。诚实化：超表日期不硬造农历，秘法晦窗不判。
  let lunarDayForMifa: number | undefined;
  if (!isNaN(birthDate.getTime())) {
    try {
      lunarDayForMifa = solarToLunar(birthDate).day;
    } catch {
      lunarDayForMifa = undefined; // B1188 基准外（<1857-01-26）：秘法晦窗诚实跳过
    }
  }
  const qizhengMifaNotes = assessGuanxingMifa(
    {
      stars: starObj, isDaytime, bazi,
      palaces, // B2952：值难枵「难」线取疾厄宫主（八杀宫主=疾厄之宫主）——旧调用缺 palaces 恒 undefined（FN 修复）
      mingGongName, mingDuName, shenGongName, shenDuName,
      mingDuRuler, shenDuRuler,
      mingGongRuler: mingGongObj.traditionalRuler,
      shenGongRuler: shenGongObj.traditionalRuler,
    } as unknown as AstroChart,
    lunarDayForMifa,
  );
  // B1881：元妙经解四十二详论（同上下文就地 assess）
  const qizhengYuanmiaoNotes = assessYuanmiao42({
    stars: starObj, isDaytime, bazi,
    mingGongName, mingDuName, shenGongName, shenDuName,
    mingDuRuler, shenDuRuler,
    mingGongRuler: mingGongObj.traditionalRuler,
    shenGongRuler: shenGongObj.traditionalRuler,
  } as unknown as AstroChart);
  // B1885：诸煞秘要赋（同上下文就地 assess）
  const qizhengZhushaNotes = assessZhushaMiyao({
    stars: starObj, isDaytime, bazi,
    mingGongName, mingDuName, shenGongName, shenDuName,
  } as unknown as AstroChart);
  // B1889：诸煞倒限十忌+歌断
  const qizhengDaoxianNotes = assessZhushaDaoxian({
    stars: starObj, isDaytime, bazi,
    mingGongName, mingDuName, shenGongName, shenDuName,
  } as unknown as AstroChart);
  // B1893：神煞位补全
  const qizhengShenshaNotes = assessShenshaWei({
    stars: starObj, isDaytime, bazi,
    mingGongName, mingDuName, shenGongName, shenDuName,
  } as unknown as AstroChart);
  // B3223：星曜躔宿歌断首片（命海卷二房宿11+氐宿10）
  const qizhengChanSuNotes = assessChanSuGe({ stars: starObj } as unknown as AstroChart);
  // B2181：望斗经上篇宫星断语八线（命海卷三语证；注记级不评分）
  const qizhengWangdouNotes = assessWangdouShangpian({
    stars: starObj, isDaytime, bazi,
    mingGongName, mingDuName, shenGongName, shenDuName,
  } as unknown as AstroChart);
  // B2185：望斗经中下篇判据（命主受克/金谷陋巷/日阴月阳/金孛火罗；注记级不评分）
  const qizhengWangdouZhongxiaNotes = assessWangdouZhongxia({
    stars: starObj, isDaytime, bazi,
    mingGongName, mingDuName, shenGongName, shenDuName,
    mingGongRuler: mingGongObj.traditionalRuler,
  } as unknown as AstroChart);
  // B2189：命海度级旺度注记（旺处逢一星断然莫作常人视；注记级不评分）
  const qizhengWangduNotes = assessMinghaiWangdu({ stars: starObj });
  // B2191：命海二星喬庙宿位注记（昼火参轸箕壁/夜土角斗井奎；注记级不评分）
  const qizhengQiaomiaoNotes = assessMinghaiQiaomiao({ stars: starObj, isDaytime });
  // B2223：太阴出垣入垣（L1719；注记级不评分）
  const qizhengChuyuanNotes = assessTaiyinChuyuan({
    stars: starObj, isDaytime,
  });

  // B2227：二百字真经首批（主居退留/母居退留/日月争权/禄嫌冲破；注记级不评分）
  const qizhengErbaiNotes = assessErbaiZhenjing({
    stars: starObj, mingDuRuler, isDaytime, mingGongName, yearGan, yearZhi: bazi.year.zhi,
  });

  const qizhengButianNotes = assessButianJingju({
    stars: starObj, mingGongName,
  });
  const qizhengButianYulunNotes = assessButianYulun({
    stars: starObj, mingGongName,
  });
  const qizhengButianGuijianNotes = assessButianGuijian({
    stars: starObj, mingGongName, mingDuRuler, isDaytime, yearGan, yearZhi: bazi.year.zhi,
  }); // B2241 步天经富贵篇

  // B2251：十二宫安命论乐忌曜（L1960/L1962；注记级不评分）
  const qizhengAnmingLeijiNotes = assessAnmingLeiji({
    stars: starObj, mingGongName,
  });

  // B2221：太阴让殿（L1717；注记级不评分）
  const qizhengRangdianNotes = assessRangdian({
    stars: starObj, mingGongName,
  });

  // B2219：星学大成犯殿伤宿（L1715；注记级不评分）
  const qizhengFandianNotes = assessFandian({
    stars: starObj, mingGongName,
  });

  // B2215：星学大成得令线四季判据（L644；注记级不评分）
  const qizhengDelingNotes = assessDeling({
    stars: starObj, isDaytime, bazi, mingGongName,
  });

  // B2193：辰度限安命十二宫论注记（命宫支查表逐度论；注记级不评分）
  const chenDuxianAnmingNotes = assessChenDuxianAnming({ mingGongName });

  return {
    birthTime: dateTimeStr, solarTime: trueSolarLocalIsoNoZone, jd, latitude, longitude,
    isDaytime, twilightStatus, stars: starObj, palaces,
    ephemerisMeta: {
      timeScale: 'UTC->JD, internal TT (deltaT)',
      frame: 'geocentric apparent ecliptic (tropical)',
      epoch: 'J2000',
      longitudeUnit: 'degrees [0,360)',
      // 内置 Moshier 解析历表（若加载失败会走兜底路径，误差口径见 tests/engine/qizheng_jpl_anchors）
      source: 'builtin Moshier analytical ephemeris (getAllPlanets, apparent longitude)',
      toleranceDeg: 0.1,
      siyuAlgorithm: activeConfig.siyuAlgorithm,
      mansionSystem: activeConfig.mansionSystem,
      dayNightPrecision: activeConfig.dayNightPrecision,
    },
    ascendantLongitude: Number(ascendantLongitude.toFixed(2)),
    moonIndex: moonData.palaceIndex,
    mingGongName, mingDuName, shenGongName, shenDuName,
    mingDuRuler, shenDuRuler,
    mingGongRuler: mingGongObj.traditionalRuler,
    shenGongRuler: shenGongObj.traditionalRuler,
    gender, timeZone, bazi,
    fertility: fertility as unknown as FertilityEvaluationResult,
    mansionSystem: activeConfig.mansionSystem,
    siyuAlgorithm: activeConfig.siyuAlgorithm, // B951：记录本命所用四余算法，下游一致口径
    limitMode: activeConfig.limitMode ?? "DONGWEI_DEGREE", // B964：记录实际限法（缺省一岁一度）
    ennYongChouNan, seasonalStrength, yunuRelations, aspects69,
    conjunctions, starPowers, huaYao, qizhengChildrenGuan,
    qizhengMifaNotes, // B1879 观星要诀二十四秘法注记
    qizhengYuanmiaoNotes, // B1881 元妙经解四十二详论注记
    qizhengZhushaNotes, // B1885 诸煞秘要赋注记
    qizhengDaoxianNotes, // B1889 诸煞倒限十忌+歌断注记
    qizhengShenshaNotes, // B1893 神煞位补全注记
    qizhengChanSuNotes, // B3223 星曜躔宿歌断注记
    qizhengWangdouNotes, // B2181 望斗经上篇宫星断语八线注记
    qizhengWangdouZhongxiaNotes, // B2185 望斗经中下篇判据注记
    qizhengWangduNotes, // B2189 命海度级旺度注记
    qizhengQiaomiaoNotes, // B2191 命海二星喬庙注记
    qizhengDelingNotes, // B2215 得令线四季判据注记
    qizhengFandianNotes, // B2219 犯殿伤宿注记
    qizhengRangdianNotes, // B2221 太阴让殿注记
    qizhengChuyuanNotes, // B2223 太阴出垣注记
    qizhengErbaiNotes, // B2227 二百字真经首批注记
    qizhengButianNotes, // B2237 步天经警句十二宫喜忌注记
    qizhengButianYulunNotes, // B2239
    qizhengButianGuijianNotes, // B2241 步天经富贵篇注记 步天经余论注记
    qizhengAnmingLeijiNotes, // B2251 十二宫安命论乐忌曜注记
    chenDuxianAnmingNotes, // B2193 辰度限安命十二宫论注记
  };
}
