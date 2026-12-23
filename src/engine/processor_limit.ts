/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * processor_limit.ts — 大限时间轴计算子引擎
 *
 * 从 processor.ts 提取：物理限行年法、洞微大限、并轨大限等。
 */

import { AstroChart, TimingPeriod } from "./types.ts";
import { MANSION_CONFIG, type MansionDetail } from "./mansion_config.ts";
import { BRANCHES } from "./constants.ts";
import { locatePalaceAndMansion } from "./processor_natal.ts";
import {
  ZHI_CANG_GAN,
  getTwelveChangsheng,
  getTenGod,
  calculatePillarShensha,
} from "./bazi/bazi_engine.ts";
import { calculateHighPrecisionOrbitalPositions, getJulianDayFromUtc, getUtcFromLocal } from "./astro_ephemeris.ts";
import { SiyuAlgorithmEngine } from "./siyu_algorithm_engine.ts";
import { getFeixianAtAge } from "./qizheng/dongwei_feixian.ts";

type FeixianAttach = { palace: string; enginePalace: string; group: string; flag?: string };

// ── 限行年限表 ────────────────────────────────────────────────────────

// 洞微大限十二宫分限年限——双古籍互证定案（2026-09 古籍采集轮）：
//   ① 《张果星宗》卷十六《洞微百六限说》：「命与禄数十有五，福与妻十有一，田宅子孙
//      各四年半而奴仆随之，财帛兄弟各五而相貌独管十年，疾厄迁移退以七八」；昼限
//      六十六年+夜限三十四年半=100.5 年（百六）。
//   ② 《星学大成》卷七《洞微百六限起例》：「命宫十五貌宫十，福德妻宫十一详，官禄
//      十五最高位，迁移止有八年粮，疾厄七兮共六六，财帛兄弟五年强，田宅子孙并
//      奴仆四年之半定毫芒」。
//   ③ 行度口径仍据《张果星宗·定行限度法》：相貌管十年（一年行三度）、官禄十五年
//      （一年行二度）、福德妻妾十一年、迁移八年、疾厄七年、奴仆男女田宅四年半、
//      兄弟财帛各五年。
//   ④ 命宫（童限）十五：两源正文均明文「命宫十五嵗」，原 developer_note 工程口径已获
//      古籍佐证；B86c（百六限无起法正文待善本）据此解除。
//   ⑤ 増减法（B641 校勘）：洞微歌逐字「限星若在旺庙处，必见贵人有遭遇；庙星増算
//      四五年，乐旺一二年为据；忌星若在庙旺宫，不为灾害福相逢」（bailiu_qili_
//      xingxue_dacheng.txt L71-72）——庙+4~5年/乐旺+1~2年/忌星在庙旺反吉；旧注记
//      「怒宫减半」无原文（臆记）已删；实施待真值命例标定增益边界（B521 精神，
//      限段年限变更传导流年归属全链）；空亡忌星应期、阳九限逐年原文仍在档待勘。
// 原文存档：docs/gj/extracts/bailiu_qili_xingxue_dacheng.txt、bailiu_shuo_zhangguo_xingzong.txt
const LIMIT_SPANS: Record<string, number> = {
  "命宫": 15, "相貌": 10, "福德": 11, "官禄": 15, "迁移": 8, "疾厄": 7,
  "夫妻": 11, "奴仆": 4.5, "男女": 4.5, "田宅": 4.5, "兄弟": 5, "财帛": 5
};

// ── 共享的十二宫描述模板 ──────────────────────────────────────────────

const PALACE_DESCRIPTIONS: Record<string, string> = {
  "命宫": "童限初开，百骸生华，体用祥润，多得父母家族庇佑栽培。",
  "相貌": "智识开泰，思维与个性塑造的初显阶段。",
  "福德": "福泽渐厚，多得师长引路，行运平和顺畅。",
  "官禄": "功名昭著，事业登峰造极，利于担当组织大任。",
  "迁移": "多动少静，异地高飞，涉洋或变动工作环境大有助益。",
  "疾厄": "元气需补，劳逸结合最宜，静养避守以防暗疾。",
  "夫妻": "红鸾高照，琴瑟和谐，宜婚嫁、合作及缔结长远盟约。",
  "奴仆": "结交同侪，合作中防口舌与琐碎牵绊。",
  "男女": "成孕求子良机显现，小家添喜，福禄连绵。",
  "田宅": "安居置业，家族资产或田宅有明显扩张之美。",
  "兄弟": "同侪相助，利于合伙及社会交往开展。",
  "财帛": "正财水涨，偏财入库，财源广进利于资产积累。",
};

// ── 共享的星曜碰撞计算 ────────────────────────────────────────────────

function computeHitStars(
  chart: AstroChart,
  limitBranch: string
): { starName: string; relation: "conjunction" | "clash" | "trine" }[] {
  const limitBranchIdx = BRANCHES.indexOf(limitBranch);
  const hitStars: { starName: string; relation: "conjunction" | "clash" | "trine" }[] = [];
  for (const [starName, star] of Object.entries(chart.stars)) {
    const starBranch = star.branchPalace || star.palaceName;
    const starBranchIdx = BRANCHES.indexOf(starBranch);
    if (starBranchIdx === -1) continue;
    const diff = (starBranchIdx - limitBranchIdx + 12) % 12;
    if (diff === 0) hitStars.push({ starName, relation: "conjunction" });
    else if (diff === 6) hitStars.push({ starName, relation: "clash" });
    else if (diff === 4 || diff === 8) hitStars.push({ starName, relation: "trine" });
  }
  return hitStars;
}

function buildCollisionDesc(hitStars: { starName: string; relation: string }[]): string {
  const conjStars = hitStars.filter(h => h.relation === "conjunction").map(h => h.starName);
  const clashStars = hitStars.filter(h => h.relation === "clash").map(h => h.starName);
  const trineStars = hitStars.filter(h => h.relation === "trine").map(h => h.starName);
  let desc = "";
  if (conjStars.length > 0) desc += `本命 [${conjStars.join("、")}] 入限值守；`;
  if (clashStars.length > 0) desc += `对宫 [${clashStars.join("、")}] 冲照引动；`;
  if (trineStars.length > 0) desc += `三合 [${trineStars.join("、")}] 拱护交感；`;
  return desc;
}

function evaluateLimitDirection(
  chart: AstroChart,
  palaceRulerGood: boolean,
  isLimitRulerGood: boolean,
  hitStars: { starName: string; relation: string }[]
): { direction: string; scoreDelta: number } {
  let goodCount = 0;
  let badCount = 0;
  if (palaceRulerGood) goodCount++;
  if (isLimitRulerGood) goodCount++;
  const benefics = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
  const malefics = ["火星", "土星", "罗睺", "计都", "月孛"];
  for (const hs of hitStars) {
    const isGood = benefics.includes(hs.starName);
    const isBad = malefics.includes(hs.starName);
    if (hs.relation === "conjunction" || hs.relation === "clash") {
      if (isGood) goodCount += 1.5;
      if (isBad) badCount += 1.5;
    } else if (hs.relation === "trine") {
      if (isGood) goodCount += 1.0;
      if (isBad) badCount += 0.5;
    }
  }
  if (goodCount - badCount >= 1.5) return { direction: "吉星照临，相扶有用", scoreDelta: 10 };
  if (goodCount - badCount <= -1.5) return { direction: "克泄交加，余气退沉", scoreDelta: -5 };
  return { direction: "限曜中和，平和运转", scoreDelta: 5 };
}

function computeLimitBaziData(chart: AstroChart, branchName: string) {
  const bz = chart.bazi;
  let limitTenDeity = "无";
  let limitTwelveChangsheng = "平";
  let limitShensha: string[] = [];
  if (bz) {
    const dayGan = bz.day.gan;
    limitTwelveChangsheng = getTwelveChangsheng(dayGan, branchName);
    const cangs = ZHI_CANG_GAN[branchName] || [];
    limitTenDeity = cangs.map(cg => getTenGod(dayGan, cg)).join('/');
    limitShensha = calculatePillarShensha(branchName, bz.year.zhi, bz.day.zhi, dayGan, bz.year.gan, bz.month.zhi);
  }
  return { limitTenDeity, limitTwelveChangsheng, limitShensha };
}

function buildNatalTheme(chart: AstroChart): string {
  let natalTheme = `命度主星 [${chart.mingDuRuler}] `;
  if (chart.stars[chart.mingDuRuler]?.brightness === "明") {
    natalTheme += "本气刚直吉旺，奠定坚实之体。";
  } else {
    natalTheme += "性质清纯温和，待限引动。";
  }
  return natalTheme;
}

function buildTimingSupport(
  palaceName: string, branchName: string, mansionName: string,
  rulerStar: string, limitRulerStar: string,
  palaceRulerGood: boolean, isLimitRulerGood: boolean
): string {
  let timingSupport = `行入 [${palaceName}] 宫垣（地支为 ${branchName}，限躔 ${mansionName}）。`;
  if (palaceRulerGood && isLimitRulerGood) {
    timingSupport += `宫主 [${rulerStar}] 与限度主 [${limitRulerStar}] 双吉齐明，运承载力极佳。`;
  } else if (palaceRulerGood || isLimitRulerGood) {
    timingSupport += `宫主 [${rulerStar}] 或限度主 [${limitRulerStar}] 得地明亮，行运有源。`;
  } else {
    timingSupport += `主曜 [${rulerStar}] 及限宿主 [${limitRulerStar}] 气力稍弱，凡事宜持重静守。`;
  }
  return timingSupport;
}

// ── 大限星曜位置重算 ─────────────────────────────────────────────────

function computeLimitStarPositions(
  chart: AstroChart,
  midYear: number,
  mansionList: MansionDetail[]
): Record<string, { longitude: number; palaceName: string; mansionName: string }> {
  try {
    // 取大限中年6月15日为代表时刻
    const utcDate = getUtcFromLocal(`${midYear}-06-15 12:00:00`, "Asia/Shanghai");
    const limitJd = getJulianDayFromUtc(utcDate);
    const limitPositions = calculateHighPrecisionOrbitalPositions(limitJd);
    const result: Record<string, { longitude: number; palaceName: string; mansionName: string }> = {};
    for (const [starName, pos] of Object.entries(limitPositions)) {
      const loc = locatePalaceAndMansion(pos.longitude, mansionList, limitJd);
      result[starName] = {
        longitude: Number(pos.longitude.toFixed(2)),
        palaceName: loc.palaceName,
        mansionName: loc.mansionName,
      };
    }
    // 四余星曜
    const siyuStars = ["罗睺", "计都", "紫气", "月孛"] as const;
    for (const starName of siyuStars) {
      try {
        const siyuPos = SiyuAlgorithmEngine.calculateStar(starName, limitJd, "GEOCENTRIC_CORRECTED");
        const loc = locatePalaceAndMansion(siyuPos.correctedLongitude, mansionList, limitJd);
        result[starName] = {
          longitude: Number(siyuPos.correctedLongitude.toFixed(2)),
          palaceName: loc.palaceName,
          mansionName: loc.mansionName,
        };
      } catch (_e) { /* 四余计算失败不影响主流程 */ }
    }
    return result;
  } catch (_e) {
    return {};
  }
}

// ── 方案B：星运并轨大限 ───────────────────────────────────────────────

export function calculateBaziLimitTimeline(chart: AstroChart): TimingPeriod[] {
  const timeline: TimingPeriod[] = [];
  const luckStartAge = chart.bazi?.luckStartAge || 1.0;
  let currentAgeStart = Math.round(luckStartAge);
  if (currentAgeStart < 1) currentAgeStart = 1;
  const palaceOrder = [
    "命宫", "相貌", "福德", "官禄", "迁移", "疾厄",
    "夫妻", "奴仆", "男女", "田宅", "兄弟", "财帛"
  ];
  const ascLong = chart.ascendantLongitude;
  const mansionList = MANSION_CONFIG[chart.mansionSystem || "CLASSICAL_LIMIT"] || MANSION_CONFIG.CLASSICAL_LIMIT;

  for (let i = 0; i < 12; i++) {
    const palaceName = palaceOrder[i];
    const palaceEntry = chart.palaces[palaceName];
    if (!palaceEntry) continue;
    const span = LIMIT_SPANS[palaceName] || 10;
    const endAge = currentAgeStart + span - 1;
    const branchName = palaceEntry.branchPalace || "";
    const rulerStar = palaceEntry.rulerStar || "";
    const rulerObj = chart.stars[rulerStar];
    const startLong = (ascLong + i * 30) % 360;
    const spaceLoc = locatePalaceAndMansion(startLong, mansionList, chart.jd);
    const mansionName = `${spaceLoc.mansionName}宿`;
    const limitRulerStar = spaceLoc.ruler;
    const limitRulerObj = chart.stars[limitRulerStar];
    const isLimitRulerGood = limitRulerObj?.brightness === "明" && !limitRulerObj?.isRetrograde;
    const limitBranch = palaceEntry.branchPalace || "";
    const hitStars = computeHitStars(chart, limitBranch);
    const ruleTriggers = [`LIMIT_${palaceName}_ACTIVE`];
    for (const hs of hitStars) ruleTriggers.push(`LIMIT_${hs.relation.toUpperCase()}_${hs.starName}`);

    let description = `限行${palaceName}。${PALACE_DESCRIPTIONS[palaceName] || ""}`;
    const collisionDesc = buildCollisionDesc(hitStars);
    if (collisionDesc) description += ` 岁运见：${collisionDesc}`;

    const natalTheme = buildNatalTheme(chart);
    const palaceRulerGood = rulerObj?.brightness === "明" && !rulerObj?.isRetrograde;
    const timingSupport = buildTimingSupport(palaceName, branchName, mansionName, rulerStar, limitRulerStar, palaceRulerGood, isLimitRulerGood);
    const { direction, scoreDelta } = evaluateLimitDirection(chart, palaceRulerGood, isLimitRulerGood, hitStars);
    const { limitTenDeity, limitTwelveChangsheng, limitShensha } = computeLimitBaziData(chart, branchName);

    const birthYear = parseInt(chart.birthTime.split('-')[0]) || new Date().getFullYear();
    const annualLimitDetails: { year: number; age: number; longitude: number; palaceName: string; mansionName: string; mansionDegree: number; feixian?: FeixianAttach | null }[] = [];
    for (let age = currentAgeStart; age < currentAgeStart + span; age++) {
      // B557：半开区间 [start, start+span)——小数 span（奴仆/男女/田宅 4.5）时覆盖尾年，
      // 整数 span 下与旧 endAge 逻辑等价，消除边界岁缺口。
      const year = birthYear + age - 1;
      const elapsedYearsInPalace = age - currentAgeStart;
      const yearLong = (startLong - elapsedYearsInPalace * (30 / span) + 360) % 360;
      const yLoc = locatePalaceAndMansion(yearLong, mansionList, chart.jd);
      annualLimitDetails.push({
        year, age, longitude: Number(yearLong.toFixed(2)), palaceName,
        mansionName: `${yLoc.mansionName}宿`, mansionDegree: Number(yLoc.mansionDegreeIn宿.toFixed(2)),
        feixian: ((): FeixianAttach | null => { const fx = getFeixianAtAge(age); return fx ? { palace: fx.palace, enginePalace: fx.enginePalace, group: fx.group, flag: fx.flag } : null; })(),
      });
    }

    // 大限星曜位置重算（取大限中间年份）
    const midAge = Math.round((currentAgeStart + endAge) / 2);
    const midYear = birthYear + midAge - 1;
    const limitStarPositions = computeLimitStarPositions(chart, midYear, mansionList);

    timeline.push({
      startAge: currentAgeStart, endAge, palaceName, mansionName,
      ruleTriggers, description,
      timing_trigger: { natal_theme: natalTheme, timing_support: timingSupport, direction, score_delta: scoreDelta, confidence: (palaceRulerGood || isLimitRulerGood) ? 0.90 : 0.80 },
      timelineType: "XMSY_LIMIT_V1_EXPERIMENTAL",
      usableForHighConfidencePrediction: false,
      limitTenDeity, limitTwelveChangsheng, limitShensha, annualLimitDetails,
      limitStarPositions
    });
    currentAgeStart = endAge + 1;
  }
  return timeline;
}

// ── 方案A：正统洞微大限 ──────────────────────────────────────────────

export function calculateDongweiLimitTimeline(chart: AstroChart): TimingPeriod[] {
  const timeline: TimingPeriod[] = [];
  let currentAgeStart = 1;
  const ascLong = chart.ascendantLongitude;
  const mansionList = MANSION_CONFIG[chart.mansionSystem || "CLASSICAL_LIMIT"] || MANSION_CONFIG.CLASSICAL_LIMIT;

  const years: { age: number; palaceName: string; branchPalace: string; mansionName: string; currentLong: number }[] = [];
  for (let age = currentAgeStart; age <= currentAgeStart + 90; age++) {
    const elapsedYears = age - currentAgeStart;
    const currentLong = (ascLong - elapsedYears + 360) % 360;
    const spaceLoc = locatePalaceAndMansion(currentLong, mansionList, chart.jd);
    let palaceName = "";
    for (const [palKey, palVal] of Object.entries(chart.palaces)) {
      if (palVal.branchPalace === spaceLoc.branchPalace) { palaceName = palKey; break; }
    }
    if (!palaceName) palaceName = "命宫";
    years.push({ age, palaceName, branchPalace: spaceLoc.branchPalace, mansionName: spaceLoc.mansionName, currentLong });
  }

  const segments: { startAge: number; endAge: number; palaceName: string; branchPalace: string; mansionName: string; startLong: number; endLong: number }[] = [];
  for (const y of years) {
    if (segments.length === 0) {
      segments.push({ startAge: y.age, endAge: y.age, palaceName: y.palaceName, branchPalace: y.branchPalace, mansionName: y.mansionName, startLong: y.currentLong, endLong: y.currentLong });
    } else {
      const last = segments[segments.length - 1];
      if (last.palaceName === y.palaceName && last.mansionName === y.mansionName) {
        last.endAge = y.age; last.endLong = y.currentLong;
      } else {
        segments.push({ startAge: y.age, endAge: y.age, palaceName: y.palaceName, branchPalace: y.branchPalace, mansionName: y.mansionName, startLong: y.currentLong, endLong: y.currentLong });
      }
    }
  }

  for (const seg of segments) {
    const palaceEntry = chart.palaces[seg.palaceName] || { rulerStar: "" };
    const rulerStar = palaceEntry.rulerStar || "";
    const rulerObj = chart.stars[rulerStar];
    const palaceRulerGood = rulerObj?.brightness === "明" && !rulerObj?.isRetrograde;
    const midLong = (seg.startLong + seg.endLong) / 2;
    const midLoc = locatePalaceAndMansion(midLong, mansionList, chart.jd);
    const limitRulerStar = midLoc.ruler;
    const limitRulerObj = chart.stars[limitRulerStar];
    const isLimitRulerGood = limitRulerObj?.brightness === "明" && !limitRulerObj?.isRetrograde;
    const hitStars = computeHitStars(chart, seg.branchPalace);
    const ruleTriggers = [`LIMIT_${seg.palaceName}_ACTIVE`];
    for (const hs of hitStars) ruleTriggers.push(`LIMIT_${hs.relation.toUpperCase()}_${hs.starName}`);

    let description = `大限行入[${seg.palaceName}]，躔[${seg.mansionName}宿] (${seg.startAge} 岁 - ${seg.endAge} 岁)。`;
    description += PALACE_DESCRIPTIONS[seg.palaceName] || "";
    const collisionDesc = buildCollisionDesc(hitStars);
    if (collisionDesc) description += ` 岁运见：${collisionDesc}`;

    const natalTheme = buildNatalTheme(chart);
    const timingSupport = buildTimingSupport(seg.palaceName, seg.branchPalace, seg.mansionName, rulerStar, limitRulerStar, palaceRulerGood, isLimitRulerGood);
    const { direction, scoreDelta } = evaluateLimitDirection(chart, palaceRulerGood, isLimitRulerGood, hitStars);
    const { limitTenDeity, limitTwelveChangsheng, limitShensha } = computeLimitBaziData(chart, seg.branchPalace);

    const birthYear = parseInt(chart.birthTime.split('-')[0]) || new Date().getFullYear();
    const annualLimitDetails = years.filter(y => y.age >= seg.startAge && y.age <= seg.endAge).map(y => {
      const year = birthYear + y.age - 1;
      const yLoc = locatePalaceAndMansion(y.currentLong, mansionList, chart.jd);
      const fx = getFeixianAtAge(y.age);
      return { year, age: y.age, longitude: Number(y.currentLong.toFixed(2)), palaceName: y.palaceName, mansionName: `${y.mansionName}宿`, mansionDegree: Number(yLoc.mansionDegreeIn宿.toFixed(2)), feixian: fx ? { palace: fx.palace, enginePalace: fx.enginePalace, group: fx.group, flag: fx.flag } : null };
    });

    // 大限星曜位置重算
    const midAge = Math.round((seg.startAge + seg.endAge) / 2);
    const midYear = birthYear + midAge - 1;
    const limitStarPositions = computeLimitStarPositions(chart, midYear, mansionList);

    timeline.push({
      startAge: seg.startAge, endAge: seg.endAge,
      palaceName: seg.palaceName, mansionName: `${seg.mansionName}宿`,
      ruleTriggers, description,
      timing_trigger: { natal_theme: natalTheme, timing_support: timingSupport, direction, score_delta: scoreDelta, confidence: (palaceRulerGood || isLimitRulerGood) ? 0.90 : 0.80 },
      timelineType: "XMSY_LIMIT_V1_EXPERIMENTAL",
      usableForHighConfidencePrediction: false,
      limitTenDeity, limitTwelveChangsheng, limitShensha, annualLimitDetails,
      limitStarPositions
    });
  }
  return timeline;
}

// ── 洞微宫限大限 ──────────────────────────────────────────────────────

export function calculateDongweiPalaceLimitTimeline(chart: AstroChart): TimingPeriod[] {
  const timeline: TimingPeriod[] = [];
  let currentAgeStart = 1;
  const palaceOrder = [
    "命宫", "相貌", "福德", "官禄", "迁移", "疾厄",
    "夫妻", "奴仆", "男女", "田宅", "兄弟", "财帛"
  ];
  const ascLong = chart.ascendantLongitude;
  const mansionList = MANSION_CONFIG[chart.mansionSystem || "CLASSICAL_LIMIT"] || MANSION_CONFIG.CLASSICAL_LIMIT;

  for (let i = 0; i < 12; i++) {
    const palaceName = palaceOrder[i];
    const palaceEntry = chart.palaces[palaceName];
    if (!palaceEntry) continue;
    const span = LIMIT_SPANS[palaceName] || 10;
    const endAge = currentAgeStart + span - 1;
    const branchName = palaceEntry.branchPalace || "";
    const rulerStar = palaceEntry.rulerStar || "";
    const rulerObj = chart.stars[rulerStar];
    const startLong = (ascLong + i * 30) % 360;
    const spaceLoc = locatePalaceAndMansion(startLong, mansionList, chart.jd);
    const mansionName = `${spaceLoc.mansionName}宿`;
    const limitRulerStar = spaceLoc.ruler;
    const limitRulerObj = chart.stars[limitRulerStar];
    const isLimitRulerGood = limitRulerObj?.brightness === "明" && !limitRulerObj?.isRetrograde;
    const limitBranch = palaceEntry.branchPalace || "";
    const hitStars = computeHitStars(chart, limitBranch);
    const ruleTriggers = [`LIMIT_${palaceName}_ACTIVE`];
    for (const hs of hitStars) ruleTriggers.push(`LIMIT_${hs.relation.toUpperCase()}_${hs.starName}`);

    let description = `大限行至本命[${palaceName}]宫，躔[${mansionName}] (${currentAgeStart} 岁 - ${endAge} 岁)，行非匀速步长年限。`;
    description += PALACE_DESCRIPTIONS[palaceName] || "";
    const collisionDesc = buildCollisionDesc(hitStars);
    if (collisionDesc) description += ` 岁运见：${collisionDesc}`;

    const natalTheme = buildNatalTheme(chart);
    const palaceRulerGood = rulerObj?.brightness === "明" && !rulerObj?.isRetrograde;
    const timingSupport = buildTimingSupport(palaceName, branchName, mansionName, rulerStar, limitRulerStar, palaceRulerGood, isLimitRulerGood);
    const { direction, scoreDelta } = evaluateLimitDirection(chart, palaceRulerGood, isLimitRulerGood, hitStars);
    const { limitTenDeity, limitTwelveChangsheng, limitShensha } = computeLimitBaziData(chart, branchName);

    const birthYear = parseInt(chart.birthTime.split('-')[0]) || new Date().getFullYear();
    const annualLimitDetails: { year: number; age: number; longitude: number; palaceName: string; mansionName: string; mansionDegree: number; feixian?: FeixianAttach | null }[] = [];
    for (let age = currentAgeStart; age < currentAgeStart + span; age++) {
      // B557：半开区间 [start, start+span)——小数 span（奴仆/男女/田宅 4.5）时覆盖尾年，
      // 整数 span 下与旧 endAge 逻辑等价，消除边界岁缺口。
      const year = birthYear + age - 1;
      const elapsedYearsInPalace = age - currentAgeStart;
      const yearLong = (startLong - elapsedYearsInPalace * (30 / span) + 360) % 360;
      const yLoc = locatePalaceAndMansion(yearLong, mansionList, chart.jd);
      annualLimitDetails.push({ year, age, longitude: Number(yearLong.toFixed(2)), palaceName, mansionName: `${yLoc.mansionName}宿`, mansionDegree: Number(yLoc.mansionDegreeIn宿.toFixed(2)), feixian: ((): FeixianAttach | null => { const fx = getFeixianAtAge(age); return fx ? { palace: fx.palace, enginePalace: fx.enginePalace, group: fx.group, flag: fx.flag } : null; })() });
    }

    // 大限星曜位置重算
    const midAge = Math.round((currentAgeStart + endAge) / 2);
    const midYear = birthYear + midAge - 1;
    const limitStarPositions = computeLimitStarPositions(chart, midYear, mansionList);

    timeline.push({
      startAge: currentAgeStart, endAge, palaceName, mansionName,
      ruleTriggers, description,
      timing_trigger: { natal_theme: natalTheme, timing_support: timingSupport, direction, score_delta: scoreDelta, confidence: (palaceRulerGood || isLimitRulerGood) ? 0.90 : 0.80 },
      timelineType: "XMSY_LIMIT_V2_CALIBRATED",
      usableForHighConfidencePrediction: true,
      limitTenDeity, limitTwelveChangsheng, limitShensha, annualLimitDetails,
      limitStarPositions
    });
    currentAgeStart = endAge + 1;
  }
  return timeline;
}

// ── 统一入口 ──────────────────────────────────────────────────────────

export function calculateSimulatedTimeline(chart: AstroChart, limitMode?: "DONGWEI_DEGREE" | "DONGWEI_PALACE"): TimingPeriod[] {
  if (limitMode === "DONGWEI_PALACE") return calculateDongweiPalaceLimitTimeline(chart);
  return calculateDongweiLimitTimeline(chart);
}
