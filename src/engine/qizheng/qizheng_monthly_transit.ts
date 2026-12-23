/**
 * 七政四余流月过宫事件引擎（P1）
 *
 * 逐月计算七政 + 四余真实黄经 → 过宫（落本命十二宫）→ 事件窗。
 * 复用 processor_natal.locatePalaceAndMansion 与 mansion_config。
 *
 * 【B307 口径修复（2026-09-08）】月中 15 日单点取样 → 月内逐日采样 + 同日汇聚门槛：
 * - 旧口径在每月 15 日 12:00 UTC 取单点，快星月内换宫导致整对漏检（探针：真实盘 187 对次/年，
 *   其中太阳/水/金各 12、火 8、木土罗计孛 1-3——即每年约 44 次非太阴过宫漏检/错记月份）；
 * - 新口径逐日扫描 + 月首校准：解析历（calculateAnalyticalPositions）误差平滑且月内准恒定，
 *   于每月 1 日采一次高精度历修正量（hp−analytical，仅七政）叠加到全月逐日解析黄经上，
 *   探针实测月内残差 p50=0.000°/max=0.020°（≤0.1° 引擎精度契约），成本 12 次高精度调用/年
 *   （与旧口径同量级），日扫描层零额外高精度开销；
 * - 汇聚判定收紧为「同日同宫 ≥2 颗流曜」——保持既有汇聚语义，仅修复采样漏检；
 * - 性能：41 年主轴全域重算 ≈9s（逐日解析+四余 1.6s + 月首校准 492×12ms≈6s）；
 * - 月界口径：维持公历月（流月仅作应期定位的容器月，与八字节气月/紫微农历月互不混同，
 *   跨体系月序对齐由融合层处理）；古籍无七政流月过宫月界的原文定则，按 developer_note 记录。
 */
import type { AstroChart, EventWindow, EventSystemDetail } from "../types.ts";
import { getJulianDayFromUtc, calculateHighPrecisionOrbitalPositions, calculateAnalyticalPositions } from "../astro_ephemeris.ts";
import { SiyuAlgorithmEngine } from "../siyu_algorithm_engine.ts";
import { locatePalaceAndMansion } from "../processor_natal.ts";
import { GAN_LU_STAR } from "./qizheng_bianyao.ts";
import { calculateXingnianXiaoxian } from "./qizheng_liunian_engine.ts";
import { solarToLunarAccurate } from "../utils/lunar_calendar.ts";
import { BRANCHES, CLASH_MAP } from "../constants.ts";
import { HONGLUAN_TABLE } from "./qizheng_liunian_helpers.ts";
import { getKemingStar, getKejiaStar, kemingMonthVerdict } from "./qizheng_keming_exam.ts"; // B1324 科名星 + B1413 科甲星考试判据
import type { EventType } from "../types.ts";

/** 吉星 / 凶星集合（果老口径） */
const BENEFIC = new Set(["太阳", "太阴", "木星", "金星", "紫气", "水星"]);
const MALEFIC = new Set(["火星", "土星", "罗睺", "计都", "月孛"]);

/** 重点宫位 → 事件类型映射 */
const HOUSE_EVENT: Record<string, EventType> = {
  "命宫": "REPUTATION_EVENT",
  "财帛": "WEALTH_GAIN",
  "官禄": "CAREER_RISE",
  "夫妻": "MARRIAGE_FORMATION",
  "疾厄": "HEALTH_EVENT",
  "迁移": "MIGRATION_EVENT",
  "田宅": "PROPERTY_EVENT",
  // 七政盘父荫宫规范名为「相貌」（PALACE_NAMES 末项，processor 宫-事件映射同用）；「父母」为俗称别名兼容
  "相貌": "PARENT_EVENT",
  "父母": "PARENT_EVENT",
  "福德": "REPUTATION_EVENT",
  // 七政盘宫名以 PALACE_NAMES 为准（「男女」）；「子女」为紫微系别名兼容
  "男女": "PREGNANCY_SIGNAL",
  "子女": "PREGNANCY_SIGNAL",
};

/** 四余星名（B307 逐日采样共用） */
const SIYU_NAMES = ["罗睺", "计都", "紫气", "月孛"] as const;

/** 七政星名（B307 月首校准修正量仅作用于解析历七政；四余无解析式，直接用 PULSATING_EPHEMERIS） */
const QIZHENG_STAR_NAMES = ["太阳", "太阴", "水星", "金星", "火星", "木星", "土星"] as const;

/**
 * 窗主星出池集合（B307 定则，developer_note 非古籍原文）：
 * 太阴月行约 13°/日（约 2.3 日过一宫），月内遍历十二宫——在流月（应期定位粒度=月）上
 * 「太阴在某宫」不具月度分辨力，作窗主会产出全宫域噪声窗（探针：真实盘月内过宫对 132/187
 * 漏检对次为太阴）。太阴仍参与同日汇聚判定的伴曜位；太阴应期另走行限/流日粒度（未实装，
 * 待后续批次）。果老以日月为主曜的流月太阴用法属行限体系，与流月过宫属不同层。
 */
const WINDOW_STAR_EXCLUDE = new Set<string>(["太阴"]);

interface MonthlyHit {
  star: string;
  house: string;
  effect: "auspicious" | "inauspicious" | "neutral";
  /** 过宫黄经（行运相位层计算用；B307 起取首触发日校准黄经） */
  longitude: number;
  /** B307：同日汇聚首触发日（月内日序，1-based；证据链定位用） */
  day: number;
  /** B307：同日同宫伴曜（含太阴；太阴仅可为伴曜不可为窗主） */
  companions: string[];
}

/**
 * 某月逐日全星校准黄经（B307）。
 *
 * 校准原理：解析历对高精度历的偏差由截断级数产生，时间上平滑且月内准恒定
 * （探针：逐月首采样修正量、月中残差 p50=0.000° max=0.020°，七政全部满足）。
 * 每月 1 日 12:00 UTC 采一次高精度修正量（7 星，1 次 calculateHighPrecisionOrbitalPositions，
 * 内部 LRU 缓存），叠加到全月逐日解析黄经；四余直接用 PULSATING_EPHEMERIS（与本命同算法，
 * 一致性即正确性）。日采样点统一取 12:00 UTC 正午。
 */
function scanMonthCalibratedLongitudes(year: number, month: number): Array<{ day: number; lons: Record<string, number>; retro: Record<string, boolean> }> {
  // B1324 缓存：同年月重复扫描（computeMonthlyHits 与科名星判读共用一次星历）
  // 命中免费；上限 300 个月帧，超出时淘汰最早条目（月帧 ~30 日 ×11 星，内存可忽略）。
  const cacheKey = `${year}-${month}`;
  const cached = SCAN_CACHE.get(cacheKey);
  if (cached) return cached;
  const dim = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // 月首校准（1 次高精度调用；LRU 缓存使年内重复区间调用免费）
  const jdCal = getJulianDayFromUtc(new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)));
  const hpCal = calculateHighPrecisionOrbitalPositions(jdCal);
  const corr: Record<string, number> = {};
  const anaCal = calculateAnalyticalPositions(jdCal);
  for (const name of QIZHENG_STAR_NAMES) {
    corr[name] = hpCal[name] ? hpCal[name].longitude - anaCal[name].longitude : 0;
  }
  const out: Array<{ day: number; lons: Record<string, number>; retro: Record<string, boolean> }> = [];
  for (let d = 1; d <= dim; d++) {
    const jd = getJulianDayFromUtc(new Date(Date.UTC(year, month - 1, d, 12, 0, 0)));
    const lons: Record<string, number> = {};
    const retro: Record<string, boolean> = {};
    const ana = calculateAnalyticalPositions(jd);
    for (const [name, p] of Object.entries(ana)) {
      lons[name] = p.longitude + (corr[name] ?? 0);
      retro[name] = !!p.isRetrograde; // B1324：科名星「顺段」判读需逆行标志（B100 同源字段）
    }
    for (const name of SIYU_NAMES) {
      lons[name] = SiyuAlgorithmEngine.calculateStar(name, jd, "PULSATING_EPHEMERIS").correctedLongitude;
    }
    out.push({ day: d, lons, retro });
  }
  if (SCAN_CACHE.size >= 300) {
    const oldest = SCAN_CACHE.keys().next().value;
    if (oldest) SCAN_CACHE.delete(oldest);
  }
  SCAN_CACHE.set(cacheKey, out);
  return out;
}

/** B1324 月扫描缓存（同月帧只算一次星历） */
const SCAN_CACHE = new Map<string, Array<{ day: number; lons: Record<string, number>; retro: Record<string, boolean> }>>();

/** 黄经 → 本命宫归属（事件宫限定；兄弟/奴仆等非事件宫不入池，与旧口径一致） */
function houseOfLon(chart: AstroChart, lon: number): string {
  if (!Number.isFinite(lon)) return "";
  for (const [palName, pal] of Object.entries(chart.palaces)) {
    const rel = ((lon - pal.startLongitude) % 360 + 360) % 360;
    if (rel < 30) return HOUSE_EVENT[palName] ? palName : "";
  }
  return "";
}

/** 按宫聚合当日星位：house -> star -> longitude */
function groupByHouse(chart: AstroChart, lons: Record<string, number>): Map<string, Map<string, number>> {
  const occ = new Map<string, Map<string, number>>();
  for (const [star, lon] of Object.entries(lons)) {
    const house = houseOfLon(chart, lon);
    if (!house) continue;
    if (!occ.has(house)) occ.set(house, new Map());
    occ.get(house)!.set(star, lon);
  }
  return occ;
}

/**
 * 某年某月（公历）逐日校准扫描 → 日占用快照（B307：月首校准 + 逐日解析，无需二次核验层）。
 */
function scanMonthVerifiedOccupancy(chart: AstroChart, year: number, month: number): Array<{ day: number; occupancy: Map<string, Map<string, number>> }> {
  return scanMonthCalibratedLongitudes(year, month).map(({ day, lons }) => ({
    day,
    occupancy: groupByHouse(chart, lons),
  }));
}

/** 计算某年某月（公历）流月过宫窗主 hit（B307：同日汇聚口径，每星-宫对去重取首触发日） */
export function computeMonthlyHits(chart: AstroChart, year: number, month: number): MonthlyHit[] {
  // 聚合：窗主星 × 宫 → 伴曜集合 + 首触发日（同星同宫多次触发合并为一条，伴曜并集）
  const agg = new Map<string, { house: string; star: string; day: number; companions: Set<string>; longitude: number }>();
  for (const v of scanMonthVerifiedOccupancy(chart, year, month)) {
    for (const [house, stars] of v.occupancy) {
      if (stars.size < 2) continue; // 同日汇聚门槛（B307：由「月内累计 ≥2」收紧为「同日 ≥2」）
      for (const [star, lon] of stars) {
        if (WINDOW_STAR_EXCLUDE.has(star)) continue; // 太阴出池：仅作伴曜
        const key = `${star}|${house}`;
        const cur = agg.get(key);
        if (cur) {
          for (const s of stars.keys()) if (s !== star) cur.companions.add(s);
        } else {
          agg.set(key, { house, star, day: v.day, companions: new Set([...stars.keys()].filter((s) => s !== star)), longitude: lon });
        }
      }
    }
  }
  const hits: MonthlyHit[] = [];
  for (const a of agg.values()) {
    let effect: MonthlyHit["effect"] = "neutral";
    if (BENEFIC.has(a.star)) effect = "auspicious";
    else if (MALEFIC.has(a.star)) effect = "inauspicious";
    hits.push({ star: a.star, house: a.house, effect, longitude: a.longitude, day: a.day, companions: [...a.companions].sort() });
  }
  return hits;
}

/** 星曜基础概率权重 */
function starWeight(star: string): number {
  if (star === "木星" || star === "太阳") return 0.42;
  if (star === "太阴" || star === "金星" || star === "紫气") return 0.36;
  if (star === "水星") return 0.3;
  if (star === "罗睺" || star === "计都") return 0.4;
  if (star === "火星" || star === "土星") return 0.38;
  return 0.28; // 月孛等
}

// ═══ 七政独立强度分层（三系主批算轴 2026-08-28）═══
// 【体系独立性声明】与八字 event_inference_engine 力量公式无关：不共享权重/门限/结构，
// 仅复用 EventWindow 结构约定。全部为七政原生概念：星曜庙旺尊严（chart.starPowers）、
// 昼夜强弱、流年过宫星与本命星的角距（拱/六合吉角 vs 刑冲凶角）。

/** 独立强度合成权重（developer_note：0.5×本命尊严 + 0.5×行运相位，与八字模型无关） */
export const QIZHENG_STRENGTH_WEIGHTS = { natal: 0.5, transit: 0.5 } as const;

/** 引动门槛：低于此强度不产出窗口（developer_note，B307 探针标定：FLOOR=0.65 → 男 41.5/女 34.5 条/年，
 *  同日汇聚日级应期定位口径；聚合主轴 rollup 年窗 ≈10/年。旧 12-20 标定为月中单点采样失真口径，已废弃） */
export const QIZHENG_STRENGTH_FLOOR = 0.65;

/** 关键门槛：达此值升 key 档（developer_note B307 标定：0.90 → 男 11.3/女 1.5 条/年；关键=结构强引动的应期月窗） */
export const QIZHENG_KEY_FLOOR = 0.90;

/** 本命层：星曜庙旺尊严（starPowers.totalPower 0-100 归一；缺数据时按昼夜退化，developer_note） */
function natalDignity(chart: AstroChart, star: string): { score: number; desc: string } {
  const sp = chart.starPowers?.[star];
  if (sp && Number.isFinite(sp.totalPower)) {
    const score = Math.max(0, Math.min(1, sp.totalPower / 100));
    return { score, desc: `${star}本命庙旺尊严 ${sp.totalPower} 分（亮度${sp.brightnessScore}·昼夜${sp.dayNightModifier}·时令${sp.seasonalModifier}·宫位${sp.palaceModifier}）` };
  }
  // 退化：昼夜强弱（太阳昼强夜弱、太阴夜强昼弱，果老口径）；其余中性 0.5
  if (star === "太阳") return { score: chart.isDaytime ? 0.65 : 0.4, desc: `太阳${chart.isDaytime ? "昼生得时" : "夜生失时"}` };
  if (star === "太阴") return { score: chart.isDaytime ? 0.4 : 0.65, desc: `太阴${chart.isDaytime ? "昼生失时" : "夜生得时"}` };
  return { score: 0.5, desc: `${star}无本命尊严数据，按中性计` };
}

/** 角距容差（度，developer_note） */
const ASPECT_ORB = 8;

/** 行运层：流年过宫星与本命诸星的角距交互（developer_note）
 *  吉角：三合 120°/六合 60° 各 +0.18；凶角：刑 90°/冲 180° 各 −0.15；合 0° 视星性；基线 0.5，clamp01 */
function transitAspectScore(chart: AstroChart, star: string, transitLon: number, adverse: boolean): { score: number; desc: string } {
  let 吉 = 0, 凶 = 0, 合 = 0;
  for (const [name, pos] of Object.entries(chart.stars)) {
    if (name === star || !Number.isFinite(pos.longitude)) continue;
    const d = Math.abs(((transitLon - pos.longitude) % 360 + 360) % 360);
    const ang = d > 180 ? 360 - d : d;
    if (Math.abs(ang - 120) <= ASPECT_ORB || Math.abs(ang - 60) <= ASPECT_ORB) 吉++;
    else if (Math.abs(ang - 90) <= ASPECT_ORB || Math.abs(ang - 180) <= ASPECT_ORB) 凶++;
    else if (ang <= ASPECT_ORB) 合++;
  }
  let score = 0.5 + 0.18 * 吉 - 0.15 * 凶;
  if (合 > 0) score += (adverse ? -0.1 : 0.08) * Math.min(2, 合); // 合星性叠加：凶曜合加重凶、吉曜合加分
  return {
    score: Math.max(0, Math.min(1, score)),
    desc: 吉 === 0 && 凶 === 0 && 合 === 0 ? "与本命星无显著角距" : `与本命星成角：吉角${吉}/凶角${凶}/同宫合${合}`,
  };
}

/** 单窗独立强度归因 */
interface QizhengStrengthLayer { strength: number; natal: number; transit: number; summary: string }

/** 主曜（果老口径：日月木），单曜照事项宫即可触发；其余星曜需同月同宫 ≥2 颗组合触发 */
const PRIMARY_STARS = new Set(["太阳", "太阴", "木星"]);

/**
 * B1142：长驻星月层重复窗降权系数（方向保持带内缩放）。
 * 古籍依据：《星学大成》卷八「流年流月诀」——流年判「原有何星聚照」（驻宫星属
 * 流年级判读对象），月限移宫判流曜（月层独立引动才属月限主）；「火头孛尾……
 * 木炁土计祸福稍迟却耐久，金月自始至末无改」——慢星驻宫为流年尺度耐久背景，
 * 非月内速应。0.85 与同质复现降权（annualRecurrence 0.85^n）同口级。
 */
export const RECURRING_STAR_DOWNWEIGHT = 0.85;

/** 单曜单月强度采样（含被 FLOOR 过滤前的全量，供诊断探针与单测标定） */
export interface QizhengStrengthSample {
  star: string;
  house: string;
  effect: "auspicious" | "inauspicious" | "neutral";
  strength: number;
  natal: number;
  transit: number;
  summary: string;
}

/**
 * 某年逐月流曜过宫强度采样（未过滤，诊断/测试用）。
 * 口径与 getQizhengMonthlyEventWindows 完全一致（同组合触发、同强度合成），仅不过滤。
 */
export function getQizhengMonthlyStrengthSamples(chart: AstroChart, year: number): QizhengStrengthSample[] {
  const samples: QizhengStrengthSample[] = [];
  for (let m = 1; m <= 12; m++) {
    const hits = computeMonthlyHits(chart, year, m);
    for (const h of hits) {
      // computeMonthlyHits 已内建同日汇聚门槛（companions 非空）；宫位池过滤与之等价冗余
      if (!HOUSE_EVENT[h.house] || h.companions.length === 0) continue;
      const adverse = h.effect === "inauspicious";
      const nat = natalDignity(chart, h.star);
      const tra = transitAspectScore(chart, h.star, h.longitude, adverse);
      samples.push({
        star: h.star, house: h.house, effect: h.effect,
        natal: Math.round(nat.score * 100) / 100,
        transit: Math.round(tra.score * 100) / 100,
        strength: Math.round((QIZHENG_STRENGTH_WEIGHTS.natal * nat.score + QIZHENG_STRENGTH_WEIGHTS.transit * tra.score) * 100) / 100,
        summary: `${nat.desc}；行运：${tra.desc}`,
      });
    }
  }
  return samples;
}

/**
 * 流月过宫事件窗口（单年，无跨年降权）
 * 组合触发门槛（B307 2026-09-08 采样口径修复）：
 * 同月同宫需 ≥2 颗流曜汇聚 → B307 收紧为「同日同宫 ≥2 颗」（旧口径为月内单点采样后
 * 的月内累计，快星月内换宫产生整月错位漏检，探针 187 对次/年）；
 * 主曜亦须有伴曜（原主曜单曜可触发的口径废弃——流月不独立判事件）；
 * 太阴不作窗主（月行 13°/日，月内遍历十二宫无月度分辨力，仅作伴曜参与汇聚）；
 * 同质复现降权见 getQizhengMonthlyEventWindowsRange。
 */
export function getQizhengMonthlyEventWindows(
  chart: AstroChart,
  birthYear: number,
  year: number,
): EventWindow[] {
  const windows: EventWindow[] = [];
  // B1111：长驻星月层重复标注（不降权）——与 windows 同序的组合键列表
  const comboKeys: string[] = [];
  // B1145：月限诀（《星学大成》卷八「小限宫中起生月名为月限诀」）——
  // 小限宫起生月逆数逐月移宫为月层判读主位；先算出生农历月与小限基宫
  let yueXianBaseIdx = -1;
  let birthLunarMonth = -1;
  try {
    const mingBranch = (chart.palaces as Record<string, { branchPalace?: string }> | undefined)?.["命宫"]?.branchPalace;
    if (mingBranch) {
      const xiaoxian = calculateXingnianXiaoxian(mingBranch, year - birthYear);
      yueXianBaseIdx = BRANCHES.indexOf(xiaoxian);
    }
    if (chart.birthTime) {
      const bl = solarToLunarAccurate(new Date(chart.birthTime));
      birthLunarMonth = bl.month; // 闰月按本序数（B963 split 同口径）
    }
  } catch { /* 月限标注为增益信号，任一环失败则不标注 */ }
  const palaceBranchOf = (name: string): string | undefined =>
    (chart.palaces as Record<string, { branchPalace?: string }> | undefined)?.[name]?.branchPalace;
  // B1324：科名星（生年干定，十干配天元）——月级考试判据主星
  const kemingStar = getKemingStar(chart);
  // B1413：科甲星（命宫对宫宫主，《星学大成·定科甲星》）——第二通道，与科名并列
  const kejiaStar = getKejiaStar(chart);
  for (let m = 1; m <= 12; m++) {
    const hits = computeMonthlyHits(chart, year, m);
    // B1324 科名星月判（《星学大成·定科名星》「庙旺之时第一仙…发荐连连」）：
    // 科名星当月多数采样日处入庙/乘旺宫且顺行 → EXAM_CERTIFICATION 月窗。
    // 判读细节与诚实化注记见 qizheng_keming_exam.ts 模块头。
    if (kemingStar) {
      const scanned = scanMonthCalibratedLongitudes(year, m); // 缓存命中：与 hits 同帧星历
      const verdict = kemingMonthVerdict(kemingStar, scanned.map((v) => ({ lon: v.lons[kemingStar] ?? NaN, retro: v.retro[kemingStar] ?? false })));
      // B1413 科甲星同型月判（《星学大成·定科甲星》「科甲文星对命宫…庙旺七强行顺段，状元高第必登龙」）：
      // 双星独立判读、任一触发即产窗（合并单窗防同月双计）；两者皆触时证据链双列。
      const kejiaVerdict = kejiaStar
        ? kemingMonthVerdict(kejiaStar, scanned.map((v) => ({ lon: v.lons[kejiaStar] ?? NaN, retro: v.retro[kejiaStar] ?? false })))
        : null;
      if (verdict.fire || kejiaVerdict?.fire) {
        const dualFire = verdict.fire && kejiaVerdict?.fire;
        const primary = dualFire ? `科名星【${kemingStar}】+科甲星【${kejiaStar}】` : verdict.fire ? `科名星【${kemingStar}】` : `科甲星【${kejiaStar!}】`;
        const v = verdict.fire ? verdict : kejiaVerdict!;
        windows.push({
          eventType: "EXAM_CERTIFICATION",
          year,
          month: m,
          probability: 0.6,
          confidence: 0.5,
          age: Math.max(0, year - birthYear),
          condition: `${primary}流月多数日处入庙/乘旺宫（${v.palaces.join("、")}）且顺行（得地 ${v.goodDays}/${v.totalDays} 日）`,
          evidence: dualFire ? [
            `《星学大成·定科名星》「科名十干配天元　庙旺之时第一仙　若居陷没及留逆　发荐连连不步蟾」（原注：科名星若在七强顺段旺庙则名位高也）`,
            `《星学大成·定科甲星》「科甲文星对命宫　逆留弱恶必难逢　庙旺七强行顺段　状元高第必登龙」`,
            `${kemingStar}（生年干所配）当月处 ${verdict.palaces.join("、")} 宫，得地 ${verdict.goodDays}/${verdict.totalDays} 采样日`,
            `${kejiaStar}（命宫对宫宫主）当月处 ${kejiaVerdict!.palaces.join("、")} 宫，得地 ${kejiaVerdict!.goodDays}/${kejiaVerdict!.totalDays} 采样日`,
          ] : verdict.fire ? [
            `《星学大成·定科名星》「科名十干配天元　庙旺之时第一仙　若居陷没及留逆　发荐连连不步蟾」（原注：科名星若在七强顺段旺庙则名位高也）`,
            `${kemingStar}（生年干所配）当月处 ${verdict.palaces.join("、")} 宫，得地 ${verdict.goodDays}/${verdict.totalDays} 采样日`,
          ] : [
            `《星学大成·定科甲星》「科甲文星对命宫　逆留弱恶必难逢　庙旺七强行顺段　状元高第必登龙」（原注：假令人马宫为命与阴阳宫相对即以水星为科甲星在七强顺段入庙必主高甲）`,
            `${kejiaStar}（命宫对宫宫主）当月处 ${kejiaVerdict!.palaces.join("、")} 宫，得地 ${kejiaVerdict!.goodDays}/${kejiaVerdict!.totalDays} 采样日`,
          ],
          sourceSystems: ["qizheng"],
          systemDetails: [{
            system: "qizheng",
            probability: 0.6,
            confidence: 0.5,
            basis: dualFire ? [
              "星学大成·定科名星 @7770（xingxue_dacheng.txt）十干科名歌+七强顺段旺庙原注",
              "星学大成·定科甲星（紧随定科名星节）科甲文星对命宫歌+人马命例原注",
              "庙旺宫位单源：qizheng_miao_table.ts 入庙/乘旺歌诀（张果/星学/命海三源 dual）",
              "操作化阈值多数日 ≥0.5 为 developer_note；无年龄/学籍门（语证无此门，诚实化注记）",
            ] : verdict.fire ? [
              "星学大成·定科名星 @7770（xingxue_dacheng.txt）十干科名歌+七强顺段旺庙原注",
              "庙旺宫位单源：qizheng_miao_table.ts 入庙/乘旺歌诀（张果/星学/命海三源 dual）",
              "操作化阈值多数日 ≥0.5 为 developer_note；无年龄/学籍门（语证无此门，诚实化注记）",
            ] : [
              "星学大成·定科甲星（xingxue_dacheng.txt 紧随定科名星节）科甲文星对命宫歌+人马命例原注",
              "科甲星求法单源：命宫对宫宫主（qizheng_bianyao.ts 同口径，张果星宗卷二互证）",
              "庙旺宫位单源：qizheng_miao_table.ts 入庙/乘旺歌诀（张果/星学/命海三源 dual）",
              "操作化阈值多数日 ≥0.5 为 developer_note；无年龄/学籍门（语证无此门，诚实化注记）",
            ],
            detail: dualFire ? `科名+科甲双星庙旺顺行月窗（双通道）` : verdict.fire ? `科名星庙旺顺行月窗（新判据）` : `科甲星庙旺顺行月窗（第二通道）`,
          }],
          tier: "manifestation",
          sourceQuality: "authored",
        });
      }
    }
    for (const h of hits) {
      // 同日汇聚门槛（B307）：computeMonthlyHits 已保证宫位在事件池，此处判伴曜非空
      if (h.companions.length === 0) continue;
      let et = HOUSE_EVENT[h.house];
      if (!et) continue;
      // B1129 太岁应期收窄（琴堂星法，《星学大成》流年应期总纲，归纳体例）：
      // 「各年太岁逐宫轮转…太岁所守之位有星并皆填起；太岁三合吊之…所得力之星一时皆动」。
      // B1290 逐字互证：《新刻星平总会命海全编》卷四·流星克应——「凡论流星，当看原守；
      // 原守有吉而流星亦吉，则能成其吉」「有以年月日时而应类者」（星应三合局年月日时）
      // ——流星须本命原守呼应方能成吉，与太岁填实/三合吊起同旨（应期双通道：年变引动+原守呼应）。
      // 月层流曜汇聚过男女宫产出 PREGNANCY_SIGNAL（含凶照 flip 为 PREGNANCY_LOSS 前）
      // 须流年太岁填实（流年支=宫支）或三合吊起（流年支与宫支同局，B923 组键同律：
      // 支序 %4 分组）——太岁为年变引动源（B368 判别），为月层过宫映射补年选择性，
      // 消除「流曜年年过宫→生育信号连发」的结构性伪窗（案例 B 2021-2025 5 连发真值仅 2024）。
      // 对冲不纳入：琴堂「合则喜冲则怒」，冲主凶动，吉向生育信号不以冲为应（B536 宁缺毋滥）。
      if (et === "PREGNANCY_SIGNAL") {
        const yearZhi = BRANCHES[(((year - 4) % 12) + 12) % 12]; // B514 整年聚合口径
        const pal = chart.palaces as Record<string, { branchPalace?: string }> | undefined;
        const nannvZhi = pal?.["男女"]?.branchPalace ?? pal?.["子女"]?.branchPalace;
        const nIdx = nannvZhi ? BRANCHES.indexOf(nannvZhi) : -1;
        const yIdx = BRANCHES.indexOf(yearZhi);
        const dianshi = nIdx >= 0 && yIdx % 12 === nIdx % 12; // 太岁填实
        const diaoqi = nIdx >= 0 && yIdx % 4 === nIdx % 4;   // 三合吊起（同局）
        if (!dianshi && !diaoqi) continue;
      }
      // B128 修复：孕信号限于女命（男命男女宫吉照不输出 PREGNANCY_SIGNAL）
      // ——processor 宫位映射同语义，男命男女宫主子女缘/家宅非受孕
      if (et === "PREGNANCY_SIGNAL" && chart.gender === "男") {
        // B543：男命子女宫不再借 CHILD_RISK 表达「子女缘弱信号」（B128 旧口径）——
        // CHILD_RISK 全局负型语义（融合标签「胎损育滞」，bazi B537 已定负型），
        // 吉照出 CHILD_RISK=0.72 正向与标签反向（B542 全算例扫出）。改为镜像 B536：
        // 凶照男女宫才出 CHILD_RISK（p<0.5，子女宫凶照主子息有损，果老家法通义）；
        // 吉照不产出（无正型子息事件可出，诚实化双向）。旧实现吉照出正向 CHILD_RISK
        // 而凶照反被 skip——完全反向。
        et = "CHILD_RISK";
      }
      // B1145：月限主位标注——当月月限宫 = 小限宫起生月逆数（月限(生月)=小限，此后每月逆移一宫）；
      // 窗落宫支 === 当月月限宫 → yueXianHit（原典「行一宫遇吉凶断之」，月限宫遇曜为该月主应）。
      // 标注诚实化（B1111 惯例）：不改概率/判定/排序，供融合层/AI 辨析应期强度。
      const winBranch = palaceBranchOf(h.house);
      const isYueXianHit = yueXianBaseIdx >= 0 && birthLunarMonth > 0 && winBranch !== undefined
        && winBranch === BRANCHES[((yueXianBaseIdx - (m - birthLunarMonth)) % 12 + 12) % 12];
      // 组合触发（多层同向口径）：主曜亦需同日同宫伴曜，不再单曜触发
      const isPrimary = PRIMARY_STARS.has(h.star);
      const adverse = h.effect === "inauspicious";
      // B381 官禄主例外（果老琅玕经语证，2026-09-10）：年干化禄星即官禄主（变曜所属：
      // 「凡当年星变为天禄者，即其星管官禄也」）。凶星本性为禄主者过官禄宫不作凶断——
      // 火官禄诀「若是变为官禄主，会看附凤与扳龙」；水午「设若变为官禄主，名高位显」；
      // 孛卯「那更化为官禄曜，少年金榜定标名」；金官禄「若为禄主居强位，文武双全佐圣明」。
      // 土/罗/计/孛官禄诀的「庙方」合判路径经 B382 评估：不同构，不实装——
      // 土需「庙方+禄主」双条件且为卯戌正庙宫位口径；罗无庙度表（判据为四正居强）；
      // 计注文明言「士庶少吉、居官多害」不构成普遍转吉；孛「庙方若作天元主」之
      // 天元禄=五虎遁至命宫干化禄（非年干化禄）且需庙度双条件（《登殿入庙》段）。
      // 无年干时不适用（fail-safe 回到原翻转行为）。
      const luStar = chart.bazi?.year?.gan ? GAN_LU_STAR[chart.bazi.year.gan] : undefined;
      const isGuanLuZhu = luStar !== undefined && h.star === luStar && h.house === "官禄";
      const adverseEffective = adverse && !isGuanLuZhu;
      // 方向反转：凶照宫位时，正事件转为对应的负事件（诚实化：不将凶照呈现为正事件）
      const ADVERSE_FLIP: Partial<Record<EventType, EventType>> = {
        WEALTH_GAIN: "WEALTH_LOSS",
        CAREER_RISE: "CAREER_BLOCK",
        MARRIAGE_FORMATION: "MARRIAGE_CONFLICT",
        PREGNANCY_SIGNAL: "PREGNANCY_LOSS",
      };
      // 凶照下：有对应负事件则反转输出；无对应负事件的正事件（置业/名望/迁移等）不输出
      // （诚实化：不将凶曜过宫呈现为正面事件；B381 官禄主例外除外）
      // B536：负向型事件（HEALTH_EVENT，疾厄宫唯一负型映射）方向修正——
      // 凶照引动才产出（p<0.5 负向，符合「凶曜过疾厄主疾」）；吉照不产出
      // （吉曜过疾厄=健康无碍，无正型对应事件可出；旧实现吉照出 HEALTH_EVENT
      // p=0.72 被融合层读作吉向健康事件——方向反转病灶，b531 守门 suffix 分类漏网）
      // B543：CHILD_RISK 同为固有负型（男命子女宫唯一产出路径，见上）
      // B1125：PARENT_EVENT 同为固有负型（父母/相貌宫引动，规则层
      // auspicious=false 尊长刑伤）——凶照引动才产出（p<0.5 凶向），
      // 吉照不产出（吉曜过父母宫主庇荫无事件型可出）
      const INHERENT_NEGATIVE = et === "HEALTH_EVENT" || et === "CHILD_RISK" || et === "PARENT_EVENT";
      if (adverseEffective && !ADVERSE_FLIP[et] && !INHERENT_NEGATIVE) continue;
      if (!adverseEffective && INHERENT_NEGATIVE) continue;
      const finalEt: EventType = adverseEffective ? (ADVERSE_FLIP[et] ?? et) : et;
      // 凶星于非损失域降权（B381：官禄主例外不降权，禄主过本垣非凶）
      // B531（P1）方向语义对齐：EventWindow.probability 在融合层（event_fusion
      // fuseCluster 方向判定）为「>0.5 吉向 / <0.5 凶向 / =0.5 中性」方向轴，
      // 八字 baseProbability（0.50-0.65）循此约定。旧实现 starWeight(≤0.42)×1.05
      // 使吉照正事件概率数学上恒 <0.441——吉照被编码为凶向（B531 探针实录：
      // 734 事件吉向占比 0%，三系融合 conflict 簇 40-53%，主系互证被系统性吞没）。
      // 现：吉照正事件 p = 0.5 + starWeight×1.05×0.5（木/日 0.72、水 0.66）；
      // 凶照负事件 p = 0.5 − starWeight×0.85×0.5（罗计 0.33）。相对强度排序不变。
      const probability = adverseEffective
        ? Math.max(0.05, 0.5 - starWeight(h.star) * 0.85 * 0.5)
        : Math.min(0.95, 0.5 + starWeight(h.star) * 1.05 * 0.5);
      // 七政独立强度分层（体系独立性红线：原生庙旺尊严 + 行运角距，与八字模型无关）
      const nat = natalDignity(chart, h.star);
      const tra = transitAspectScore(chart, h.star, h.longitude, adverseEffective);
      const strengthLayer: QizhengStrengthLayer = {
        natal: Math.round(nat.score * 100) / 100,
        transit: Math.round(tra.score * 100) / 100,
        strength: Math.round((QIZHENG_STRENGTH_WEIGHTS.natal * nat.score + QIZHENG_STRENGTH_WEIGHTS.transit * tra.score) * 100) / 100,
        summary: `${nat.desc}；行运：${tra.desc}`,
      };
      if (strengthLayer.strength < QIZHENG_STRENGTH_FLOOR) continue; // 引动门槛：多层同向把关，非硬砍单一层
      const tier: EventWindow["tier"] = strengthLayer.strength >= QIZHENG_KEY_FLOOR ? "key" : "manifestation";
      const dayStr = String(h.day).padStart(2, "0");
      const evidence = [
        `${h.star}过${h.house}（流月 ${year}-${String(m).padStart(2, "0")}-${dayStr} 首触发日，同日汇聚伴曜：${h.companions.join("、") || "无"}）`,
        strengthLayer.summary,
      ];
      const detail: EventSystemDetail = {
        system: "qizheng",
        probability,
        confidence: 0.55,
        basis: isGuanLuZhu
          ? [...evidence, `B381 官禄主例外：${h.star}为${chart.bazi?.year?.gan}年干化禄星即官禄主（变曜所属「凡当年星变为天禄者即其星管官禄」），过官禄宫不作凶断（果老琅玕经官禄诀语证）`]
          : evidence,
        detail: `${h.star}${adverseEffective ? "凶照" : "吉照"}${h.house}${isGuanLuZhu ? "（官禄主例外）" : ""}；七政独立强度 ${strengthLayer.strength}（本命尊严 ${strengthLayer.natal}/行运相位 ${strengthLayer.transit}）`,
      };
      // B1111：长驻星组合键（同回填标注用）
      comboKeys.push(`${h.star}|${h.house}|${finalEt}`);
      windows.push({
        eventType: finalEt,
        year,
        month: m,
        // B1093：首触发日结构化（此前仅 evidence 文本；monthDay 为既有日窗锚字段）
        monthDay: h.day,
        probability,
        confidence: detail.confidence,
        age: Math.max(0, year - birthYear),
        condition: `${h.star} 行至本命「${h.house}」宫界内（${adverse ? "凶" : "吉"}曜${isPrimary ? "·主曜" : "·汇聚"}，${year}-${String(m).padStart(2, "0")}-${dayStr} 同日汇聚）`,
        evidence,
        sourceSystems: ["qizheng"],
        systemDetails: [detail],
        // 七政独立强度分层（2026-08-28）：达 QIZHENG_KEY_FLOOR 升关键，否则引动
        tier,
        sourceQuality: "authored",
        // B1145：月限主位标注（《星学大成》卷八月限诀，原典「行一宫遇吉凶断之」）
        ...(isYueXianHit ? { yueXianHit: true as const } : {}),
      });
    }
  }

  // B1243：男命子息年锚（qz-birth-001）——流年天喜填实本命男女宫 + 男女宫坐吉曜。
  // 语证：①《星学大成》卷二红鸾天喜诀「红鸾子年加卯逆数，天喜子年加酉逆数……
  // 若限坐其上主有喜事动」——天喜所临（本表 HONGLUAN_TABLE 起法同源）即流年喜
  // 事引动位；填实本命男女宫 = 喜事临子女域。②《张果星宗》流年都天赋「红鸾
  // 遇木金气水于限程……添人进口」（原注「诸家之论姑并存之」，诚实标注出处限
  // 定）+ 男女宫歌（金星三男/日照贵子/月照三男富贵/木主少女多男）——吉曜坐
  // 守为吉应前提。③只收天喜不收红鸾（对拍：毛例男女宫酉，天喜填实触发集
  // {1900,1912,1924,1936}∩窗口 TP=1936/FP=3；红鸾并入则 FP 翻倍，宁缺毋滥）。
  // ④男命限定出口：月层男命男女宫吉照不产出 PREGNANCY_SIGNAL（B543 诚实化），
  // 本判据为神煞年锚独立窗（不依赖流曜汇聚月层——B1243 探针：填充年男女宫
  // 流曜月窗均未汇聚，汇聚∩填实口径在真值年零召回）。⑤年层锚不随流月变，
  // 12/12 月渲染（紫微 douJunInNatal B1242 同构先例），rollup 归并单年窗。
  if (chart.gender === "男") {
    const pal = chart.palaces as Record<string, { branchPalace?: string }> | undefined;
    const nannvZhi = pal?.["男女"]?.branchPalace ?? pal?.["子女"]?.branchPalace;
    const yearZhi = BRANCHES[(((year - 4) % 12) + 12) % 12]; // B514 整年聚合口径
    const hongluan = HONGLUAN_TABLE[yearZhi];
    const tianxi = hongluan ? CLASH_MAP[hongluan] : undefined; // 天喜 = 红鸾对冲（星学大成起法）
    if (nannvZhi && tianxi === nannvZhi) {
      // 男女宫坐吉曜（日月木金水紫气）：本命静态条件，任一吉曜即达标
      const AUSPICIOUS = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
      const seated = AUSPICIOUS.filter((s) => {
        const sp = chart.stars[s];
        return sp && houseOfLon(chart, sp.longitude) === "男女";
      });
      if (seated.length > 0) {
        const ageN = Math.max(0, year - birthYear);
        for (let m = 1; m <= 12; m++) {
          windows.push({
            eventType: "BIRTH_SIGNAL",
            year,
            month: m,
            probability: 0.55,
            confidence: 0.5,
            age: ageN,
            condition: `流年天喜（${tianxi}）填实本命男女宫（${nannvZhi}），宫坐吉曜（${seated.join("、")}）`,
            evidence: [
              `${year} 年（${yearZhi}）天喜在 ${tianxi}，与本命男女宫（${nannvZhi}）同支填实`,
              `男女宫坐本命吉曜：${seated.join("、")}`,
            ],
            sourceSystems: ["qizheng"],
            systemDetails: [{
              system: "qizheng",
              probability: 0.55,
              confidence: 0.5,
              basis: [
                "qz-birth-001（B1243）：《星学大成》卷二红鸾天喜诀「红鸾子年加卯逆数，天喜子年加酉逆数……若限坐其上主有喜事动」——天喜填实本命男女宫为子女域喜事年锚",
                "《张果星宗》流年都天赋「红鸾遇木金气水于限程……添人进口」（原注「诸家之论姑并存之」，出处限定诚实标注）+ 男女宫歌吉曜判据",
                "男命限定出口（B543 男命吉照不产出 PREGNANCY_SIGNAL 之补充）；神煞年锚独立窗，不依赖流曜汇聚",
              ],
              detail: `天喜填实男女宫+吉曜坐守（${seated.join("、")}）→男命子息年锚（年层 12/12 渲染，与紫微同构）`,
            }],
            tier: "manifestation",
            sourceQuality: "authored",
          });
        }
      }
    }
  }

  // B1111 标注回填：同年同（星,宫,事件型）窗数 ≥10 → 流年驻宫月度重复采样
  // （果老「镇星二十八月一宫」/星学大成「土星一年一宿」）。
  // B1142：升级为**有据降权**——《星学大成》卷八「流年流月诀」：流年判「原有何星聚照」
  // （原守/驻宫星属流年级判读对象）、月限移宫判流曜（月层独立引动才属月限主）;
  // 「火头孛尾……木炁土计祸福稍迟却耐久，金月自始至末无改」——星速分级明确
  // 慢星驻宫为耐久背景而非月内速应。降权口径：方向保持带内缩放（RECURRING_STAR_DOWNWEIGHT），
  // 不跨 0.5 边界（B531/B536 方向语义不变），非长驻窗零影响。
  const comboCount = new Map<string, number>();
  for (const k of comboKeys) comboCount.set(k, (comboCount.get(k) ?? 0) + 1);
  windows.forEach((w, i) => {
    if ((comboCount.get(comboKeys[i]) ?? 0) >= 10) {
      const pBefore = w.probability;
      w.probability = pBefore >= 0.5
        ? 0.5 + (pBefore - 0.5) * RECURRING_STAR_DOWNWEIGHT
        : 0.5 - (0.5 - pBefore) * RECURRING_STAR_DOWNWEIGHT;
      w.recurringStar = true;
      w.evidence = [...w.evidence, "B1111 长驻星月层重复标注：主曜本年长驻同宫（流年级状态月度采样，果老「镇星二十八月一宫」），非月度独立引动", `B1142 长驻星降权：《星学大成》卷八流年流月诀——流年判原守聚照、月限移宫判流曜；「火头孛尾……木炁土计祸福稍迟却耐久」星速分级，长驻星属流年级耐久背景；月层重复窗方向保持降权 ×${RECURRING_STAR_DOWNWEIGHT}（${pBefore.toFixed(3)}→${w.probability.toFixed(3)}）`];
    }
  });
  return windows;
}

/**
 * 多年流月过宫事件窗口（含同质复现降权）
 *
 * 同质复现降权（2026-08-28 多层同向口径，developer_note 经验建模）：
 * 「太阳每年同月必过同一宫」类同质复现窗——同一 eventType 同公历月连续 ≥3 年重复出现时，
 * 自第 3 年起 probability 乘 0.85^(连续年数-2) 递减（复现越久，信息增量越低）。
 *
 * 面板应使用本函数替代逐年拼接调用，否则降权无法跨年生效。
 */
export function getQizhengMonthlyEventWindowsRange(
  chart: AstroChart,
  birthYear: number,
  fromYear: number,
  toYear: number,
): EventWindow[] {
  const all: EventWindow[] = [];
  for (let y = fromYear; y <= toYear; y++) {
    all.push(...getQizhengMonthlyEventWindows(chart, birthYear, y));
  }
  const streak = new Map<string, number>();
  const lastYear = new Map<string, number>();
  const out: EventWindow[] = [];
  const sorted = [...all].sort((a, b) => (a.month ?? 0) - (b.month ?? 0) || a.year - b.year);
  // B187 年回归本底标注（非破坏性：不改概率/档位/不过滤）：
  // 同 eventType 同公历月在窗域内重复出现的（复现降权 streak≥2 或跨年跨度≥3 年），
  // 即为「快星每年同月回归同宫」型同质复现窗，年层不携带区分信号。
  // 全量两遍统计（B187 探针③：太阳主导域 MF 22/23 年、REPUTATION 20/23、CHILD_RISK 19×M11），
  // 仅依赖降权 streak 会漏标间隔复现（如 2004/2007 MF 中断后 2008 恢复）。
  const recurrenceCount = new Map<string, Set<number>>();
  for (const w of sorted) {
    const key = `${w.eventType}|${w.month}`;
    if (!recurrenceCount.has(key)) recurrenceCount.set(key, new Set());
    recurrenceCount.get(key)!.add(w.year);
  }
  for (const w of sorted) {
    const key = `${w.eventType}|${w.month}`;
    const prev = lastYear.get(key);
    const s = prev != null && w.year === prev + 1 ? (streak.get(key) ?? 1) + 1 : 1;
    streak.set(key, s);
    lastYear.set(key, w.year);
    const isRecurrence = (recurrenceCount.get(key)?.size ?? 0) >= 3;
    if (s >= 3) {
      const factor = Math.pow(0.85, s - 2);
      // B531：降权向中性 0.5 收敛而非线性乘缩——线性 ×factor 会让吉向事件
      // 穿过 0.5 中性线变凶向（0.72×0.85^6≈0.272 实录），破坏融合层方向语义；
      // 「复现越久信息增量越低」的语义是幅度衰减而非方向反转。
      const p2 = Math.round((0.5 + (w.probability - 0.5) * factor) * 1000) / 1000;
      out.push({
        ...w,
        probability: p2,
        systemDetails: w.systemDetails.map(d => ({ ...d, probability: p2, annualRecurrenceBackground: isRecurrence })),
      });
    } else {
      out.push(isRecurrence
        ? { ...w, systemDetails: w.systemDetails.map(d => ({ ...d, annualRecurrenceBackground: true })) }
        : w);
    }
  }
  return out;
}

/**
 * 流月窗口 → 流年批算轴窗口归并（三系主批算轴口径，2026-08-28 用户拍板）。
 *
 * 口径：流月/流日永不独立判事件，只做应期定位——首页主轴与融合层只消费年窗。
 * 同年同 eventType 的多月窗归并为一个年窗：probability 取峰值、tier/confidence 取最高档，
 * 各触发月序并入「应期：x月、y月」叙述；流月归因细节保留在 systemDetails（「为什么」展开可见）。
 * 复现降权已在 Range 阶段作用，归并不重算概率。
 */
export function rollupQizhengYearlyWindows(monthly: EventWindow[]): EventWindow[] {
  const groups = new Map<string, EventWindow[]>();
  for (const w of monthly) {
    const k = `${w.year}|${w.eventType}`;
    const g = groups.get(k);
    if (g) g.push(w);
    else groups.set(k, [w]);
  }
  const out: EventWindow[] = [];
  for (const g of groups.values()) {
    const sorted = [...g].sort((a, b) => b.probability - a.probability);
    const peak = sorted[0];
    const months = [...new Set(g.map((w) => w.month).filter((m): m is number => m != null))].sort((a, b) => a - b);
    const tier: EventWindow["tier"] = g.some((w) => w.tier === "key") ? "key" : "manifestation";
    // B187 年回归本底标注透传（组内任一月窗携带即标注，峰值窗未标不代表组内无复现窗）
    const anyRecurrence = g.some((w) => w.systemDetails.some((d) => d.annualRecurrenceBackground));
    const yingqi = `应期：${months.map((m) => `${m}月`).join("、")}（流月过宫触发，流月仅作应期定位）`;
    const detail: EventSystemDetail = {
      ...peak.systemDetails[0],
      probability: peak.probability,
      annualRecurrenceBackground: anyRecurrence || peak.systemDetails[0].annualRecurrenceBackground,
      basis: [...peak.systemDetails[0].basis, yingqi],
      detail: `${peak.systemDetails[0].detail}；${yingqi}${anyRecurrence ? "；⚠ 年回归本底标注：本窗含「快星每年同月回归同宫」型同质复现触发（年层不携带区分信号，该矩阵量化），年层有效性待命例库标定" : ""}`,
    };
    out.push({
      ...peak,
      month: undefined,
      tier,
      confidence: Math.max(...g.map((w) => w.confidence)),
      evidence: [...peak.evidence, yingqi],
      systemDetails: [detail],
    });
  }
  out.sort((a, b) => a.year - b.year);
  return out;
}