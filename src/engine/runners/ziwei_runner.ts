/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数引擎 Runner：排盘 + 全部子分析（格局/夹照/自化/飞化/飞星/转运等）
 */

import { perfStart, perfEnd } from "../utils/perf_logger.ts";
import logger from "../../utils/logger.ts";
import { calculateZiweiChart, generateZiweiDayunReports, generateEnhancedDayunReports } from "../ziwei/index.ts";
import { calculateOverallScoreBreakdown } from "../ziwei/ziwei_scoring.ts";
import type {
  DetectedPattern, JiazhaoAnalysis, ZiHuaResult, PalaceInteraction,
  FlyingStarLayer, PalaceTransformResult, TaiweiReadingResult, GusuiReading,
} from "../ziwei/index.ts";
import { getZiweiModeConfig } from "../ziwei/ziwei_mode_config.ts";
import { adjustLeapMonth } from "../ziwei/ziwei_engine.ts"; // B960：闰月策略全链一致
import { detectPatterns as detectZiweiPatterns } from "../ziwei/ziwei_patterns.ts";
import { assessSanqiLuquanke } from "../ziwei/ziwei_sanqi_luquanke.ts"; // B1875 三奇诸诀细目
import { assessCareerOracle } from "../ziwei/ziwei_career_oracle.ts"; // B1877 职业断诀
import { assessGukeZabo } from "../ziwei/ziwei_guke_zabo.ts"; // B2999 孤克三看+寿夭/残疾/破相
import { assessGeweiDingwei } from "../ziwei/ziwei_geju_dingwei.ts"; // B3157 卷二格局定位段矩阵
import { assessTianzhaiFenlun, assessFudeFenlun, assessFumuFenlun, assessXiongdiFenlun, assessQiqieFenlun, assessZinvFenlun, assessCaiboFenlun, assessJieFenlun, assessQianyiFenlun, assessNubuFenlun, assessGuanluFenlun, assessMingFenlun } from "../ziwei/ziwei_gongming_fenlun.ts"; // B3165-B3176 卷二十二宫分论
import { assessZhuxingRumen } from "../ziwei/ziwei_zhuxing_rumen.ts"; // B3113 诸星入门断后段缺口
import { assessRugeGaoxia, rugeGaoxiaSummary } from "../ziwei/ziwei_ruge_gaoxia.ts"; // B3109 入格五档+女命同异
import { analyzeNvmingGusui, nvmingGusuiSummary } from "../ziwei/ziwei_nvming_gusui.ts"; // B2648 女命骨髓赋
import { analyzeNanmingTianfu } from "../ziwei/ziwei_nanming_jue.ts"; // B2672 男命天府吉凶诀
import { assessXiaoShiSanduan } from "../ziwei/ziwei_xiaoshi_sanduan.ts"; // B2447 定小儿生时三段
import { assessBaiziQianjin } from "../ziwei/ziwei_baizi_qianjin.ts"; // B2451 百字千金诀
import { analyzeAllJiazhao } from "../ziwei/ziwei_jiazhao.ts";
import { detectZiHua } from "../ziwei/ziwei_zihua.ts";
import { analyzePalaceFlyings } from "../ziwei/ziwei_palace_flying.ts";
import { calcNatalFlyingStar } from "../ziwei/ziwei_flying_star.ts";
import { analyzeAllTransforms } from "../ziwei/ziwei_palace_transform.ts";
import { evaluateTaiweiReadings } from "../ziwei/ziwei_taiwei_readings.ts";
import { calcMultiLevelFlyingStar } from "../ziwei/ziwei_flying_star.ts";
import { calcTransit, getDaxianIndexByAge, getLiuyueGan } from "../ziwei/ziwei_transit.ts";
import { calculateXiaoxian } from "../ziwei/ziwei_xiaoxian.ts";
import { compareXiantianHoutian } from "../ziwei/ziwei_xiantian_houtian.ts";
import { getAllGusuiReadings } from "../ziwei/ziwei_gusui_readings.ts";
import { analyzeZiweiRelatives } from "../ziwei/ziwei_relatives.ts";
import type { ZiweiRelativesResult } from "../ziwei/ziwei_relatives.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";
import type { SystemVersionConfig } from "../types.ts";
import { solarToLunarAccurate } from "../utils/lunar_calendar.ts";

export interface ZiweiRunnerResult {
  /** B3919：因缺年干支（或其它前置条件）而**未排盘**时写明原因；正常排盘时不出现 */
  ziweiSkippedReason?: string;
  ziweiChart?: ReturnType<typeof calculateZiweiChart>;
  ziweiDayunReports?: ReturnType<typeof generateZiweiDayunReports>;
  ziweiPatterns: DetectedPattern[];
  ziweiJiazhao: JiazhaoAnalysis[];
  ziweiZihua: ZiHuaResult[];
  ziweiPalaceFlying: PalaceInteraction[];
  ziweiFlyingStar: FlyingStarLayer | null;
  palaceTransforms: PalaceTransformResult[];
  taiweiReadings: TaiweiReadingResult[];
  multiLevelFlyingStar?: ReturnType<typeof calcMultiLevelFlyingStar>;
  ziweiTransit?: ReturnType<typeof calcTransit>;
  ziweiXiaoxian?: ReturnType<typeof calculateXiaoxian>;
  ziweiXiantianHoutian?: ReturnType<typeof compareXiantianHoutian>;
  ziweiGusuiReadings?: GusuiReading[];
  ziweiRelatives?: ZiweiRelativesResult;
  /** B1875 三奇禄权科诸诀细目（注记级，与 ziweiPatterns 格级互补） */
  ziweiSanqiNotes?: ReturnType<typeof assessSanqiLuquanke>;
  /** B1877 职业断诀（商贾/术艺/僧道，注记级） */
  ziweiCareerNotes?: ReturnType<typeof assessCareerOracle>;
  /** B2999 孤克三看+寿夭/残疾/破相杂断（注记级） */
  ziweiGukeZaboNotes?: ReturnType<typeof assessGukeZabo>;
  ziweiRugeGaoxiaNotes?: ReturnType<typeof assessRugeGaoxia>;
  ziweiZhuxingRumenNotes?: ReturnType<typeof assessZhuxingRumen>;
  ziweiGeweiDingweiNotes?: ReturnType<typeof assessGeweiDingwei>;
  ziweiTianzhaiFenlunNotes?: ReturnType<typeof assessTianzhaiFenlun>; // B3165
  ziweiFudeFenlunNotes?: ReturnType<typeof assessFudeFenlun>; // B3166
  ziweiFumuFenlunNotes?: ReturnType<typeof assessFumuFenlun>; // B3167
  ziweiXiongdiFenlunNotes?: ReturnType<typeof assessXiongdiFenlun>; // B3168
  ziweiQiqieFenlunNotes?: ReturnType<typeof assessQiqieFenlun>; // B3169
  ziweiZinvFenlunNotes?: ReturnType<typeof assessZinvFenlun>; // B3170
  ziweiCaiboFenlunNotes?: ReturnType<typeof assessCaiboFenlun>; // B3171
  ziweiJieFenlunNotes?: ReturnType<typeof assessJieFenlun>; // B3172
  ziweiQianyiFenlunNotes?: ReturnType<typeof assessQianyiFenlun>; // B3173
  ziweiNubuFenlunNotes?: ReturnType<typeof assessNubuFenlun>; // B3174
  ziweiGuanluFenlunNotes?: ReturnType<typeof assessGuanluFenlun>; // B3175
  ziweiMingFenlunNotes?: ReturnType<typeof assessMingFenlun>; // B3176
  ziweiXiaoshiNotes?: ReturnType<typeof assessXiaoShiSanduan>;
  ziweiBaiziNotes?: ReturnType<typeof assessBaiziQianjin>; // B2451 百字千金诀
  /** B2648 女命骨髓赋（性别=女时挂载，注记级） */
  ziweiNvmingGusui?: ReturnType<typeof analyzeNvmingGusui> & { summary: string };
  /** B2672 男命天府吉凶诀（性别=男时挂载，注记级） */
  ziweiNanmingJue?: ReturnType<typeof analyzeNanmingTianfu>;
  timing: number;
}

const GAN_CHARS = '甲乙丙丁戊己庚辛壬癸';
const ZHI_CHARS = '子丑寅卯辰巳午未申酉戌亥';

/** B3919b：由农历年推导年干（(Y-4) mod 10） */
function deriveGan(lunarYear: number): string {
  if (!Number.isFinite(lunarYear)) return '';
  return GAN_CHARS[(((lunarYear - 4) % 10) + 10) % 10] ?? '';
}

/** B3919b：由农历年推导年支（(Y-4) mod 12） */
function deriveZhi(lunarYear: number): string {
  if (!Number.isFinite(lunarYear)) return '';
  return ZHI_CHARS[(((lunarYear - 4) % 12) + 12) % 12] ?? '';
}

export function runZiwei(
  birthDate: Date,
  baziChart: BaziChart | undefined,
  config: SystemVersionConfig,
  mappedGender: "male" | "female",
  lunarDate?: { year: number; month: number; day: number; isLeap?: boolean },
  /** B1048：真太阳时时辰索引（0-11）。传入则**优先**于钟表时推导，使紫微与八字/七政同基准。 */
  trueSolarHourIndex?: number,
): ZiweiRunnerResult {
  const start = performance.now();
  const result: ZiweiRunnerResult = {
    ziweiPatterns: [],
    ziweiJiazhao: [],
    ziweiZihua: [],
    ziweiPalaceFlying: [],
    ziweiFlyingStar: null,
    palaceTransforms: [],
    taiweiReadings: [],
    timing: 0,
  };

  // 1. 紫微排盘
  perfStart("[perf] 紫微斗数");
  try {
    // B605：兜底改单源精确农历（B589/B598 同类——原公历冒充农历残留于 _lunarDate 缺失路径）
    const ld = lunarDate ?? solarToLunarAccurate(birthDate);
    result.ziweiChart = calculateZiweiChart({
      lunarYear: ld.year,
      lunarMonth: ld.month,
      lunarDay: ld.day,
      // B1048【口径对齐】优先使用真太阳时时辰（与八字/七政一致）；缺省回退钟表时（原行为）。
      hour: typeof trueSolarHourIndex === 'number' && Number.isFinite(trueSolarHourIndex)
        ? Math.max(0, Math.min(11, Math.round(trueSolarHourIndex)))
        : Math.floor(((birthDate.getHours() + 1) % 24) / 2),
      // B597【口径统一】闰月标志透传：主链此前丢弃 isLeap，闰月生人（下半月）安星全错
      // （探针 2020-闰四廿四：命宫巳 vs 午）；split 策略与 B588 iztro 口径同源
      isLeapMonth: ld.isLeap ?? false,
      // B3919：年干支是安星根骨（命宫/身宫/五行局都挂它）——缺失时**不排盘**，
      // 旧写法 `?? "甲"`/`?? "子"` 会用甲子年生成一整张看起来正常的紫微盘。
      // B3919：年干支缺失时**不再用"甲子"**；B3919b：改为**从农历年推导**（紫微以农历年定干支：
      // gan = (Y-4)%10、zhi = (Y-4)%12），比默认值正确得多，也不必因此拒绝排盘。
      yearGan: baziChart?.year.gan ?? deriveGan(ld.year),
      yearZhi: baziChart?.year.zhi ?? deriveZhi(ld.year),
      gender: mappedGender,
      ziweiMode: config.ziweiMode,
    });
  } catch (err) {
    // B3998：**跳过必须可观测** —— 只写日志时，报告里只表现为“紫微板块缺失”，用户与排查者都不知道原因
    result.ziweiSkippedReason = String((err as Error)?.message ?? err).slice(0, 200);
    logger.warn("runner:ziwei", "紫微斗数引擎调用失败，已跳过：", err);
  }
  perfEnd("[perf] 紫微斗数");

  const ziweiChart = result.ziweiChart;
  if (!ziweiChart) {
    result.timing = performance.now() - start;
    return result;
  }

  /**
   * B4490 —— **`ziweiChart.score` 一直是 0**（引擎里写死 `score: 0`，注释说"评分由 ziwei_scoring 计算"，
   * 但**从没有人回填**）。它被 5 处消费：
   * ```
   * OverviewPanel      report.ziweiChart?.score ?? 50   → 0（?? 不兜 0）
   * VerificationPanel  scores.push(report.ziweiChart.score) → 0 参与交叉验证
   * cross_validation   { system:"紫微", score: 0 }
   * processor          synthesisScore = calculateSynthesisScore({ ziwei: 0, … })  → 综合分被系统性压低
   * ZiweiPanel         命盘综合分 {chartScore ?? overall.totalScore} → 显示 0
   * ```
   * ⇒ 紫微在"综合分/交叉验证/总览"里永远按 0 分算。这里用**既有评分模块**回填（不新写算法）：
   * `calculateOverallScoreBreakdown(chart).totalScore`，四舍五入；失败则保持 0 并留痕（不臆造）。
   */
  try {
    const breakdown = calculateOverallScoreBreakdown(ziweiChart);
    const filled = Math.max(0, Math.min(100, Math.round(breakdown.totalScore)));
    if (Number.isFinite(filled) && filled > 0) ziweiChart.score = filled;
    /**
     * B4518c —— **把构成随报告透出**（`scoreBreakdown.weightedScores`）。
     *
     * 起因：B4516 让导出直接 `import { calculateOverallScoreBreakdown }`，
     * 结果 `b3006` 断言失败 —— **ExportPanel 的 chunk 闭包不允许引入 `engine-ziwei`**
     * （报告重段的目的就是让导出面板不背引擎）。锁是对的，是我把依赖方向弄反了。
     * 正解：**引擎算、导出读**（与 `ziweiChart.score` 回填同一处），导出侧零引擎依赖。
     */
    if (breakdown?.weightedScores?.length) {
      (ziweiChart as unknown as { scoreBreakdown?: unknown }).scoreBreakdown = {
        totalScore: breakdown.totalScore,
        weightedScores: breakdown.weightedScores,
      };
    }
  } catch (err) {
    logger.warn("runner:ziwei", "紫微总分回填失败（保持 0，下游按 0 计）：", err);
  }

  // 2. 紫微大限详批报告
  try {
    perfStart("[perf] 紫微大限详批");
    result.ziweiDayunReports = generateEnhancedDayunReports(ziweiChart);
    perfEnd("[perf] 紫微大限详批");
  } catch (err) {
    logger.warn("runner:ziwei", "紫微大限详批引擎调用失败，已跳过：", err);
  }

  const modeConfig = getZiweiModeConfig(config.ziweiMode);

  // 3. 紫微格局检测
  // B2464：格局全集改为无条件执行（b1875 注记先例——古籍语证输出供参考，
  // 不参与评分；feixing 盘默认 usePatterns=false 导致 ziweiPatterns 全空、
  // 前端格局识别列表永远「暂未匹配」，引擎算了用户看不到）
  try {
    result.ziweiPatterns = detectZiweiPatterns(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "紫微格局检测引擎调用", String(e)); }

  // 3.1 B1875 三奇禄权科诸诀细目（注记级，无条件执行——纯注记无评分）
  try {
    result.ziweiSanqiNotes = assessSanqiLuquanke(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "sanqi notes failed", String(e)); }

  // 3.2 B1877 职业断诀（商贾/术艺/僧道，注记级）
  try {
    result.ziweiCareerNotes = assessCareerOracle(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "career notes failed", String(e)); }

  // 3.2b B2999 孤克三看+寿夭/残疾/破相杂断（卷三定命章余段，注记级）
  try {
    result.ziweiGukeZaboNotes = assessGukeZabo(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "guke zabo notes failed", String(e)); }

  // 3.2c B3109 入格五档分级+女命同异（卷三定命章余段收尾，注记级；女命句仅女盘触发语义已内置）
  try {
    result.ziweiRugeGaoxiaNotes = assessRugeGaoxia(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "ruge gaoxia notes failed", String(e)); }

  // 3.2d B3113 诸星入门断后段缺口（众水朝东/金舆捧栉/玉袖天香/皇殿朝班/蟾宫折桂/沿途乞食/终身鼠窃/沉困尪赢/枷扌难逃，注记级）
  try {
    result.ziweiZhuxingRumenNotes = assessZhuxingRumen(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "zhuxing rumen notes failed", String(e)); }

  // 3.2e B3157 卷二格局定位段矩阵首批（天机/武曲 年干生人×宫位定式，注记级）
  try {
    result.ziweiGeweiDingweiNotes = assessGeweiDingwei(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "gewei dingwei notes failed", String(e)); }

  // 3.2f B3165 卷二尾段十二宫分论·田宅宫（主星×宫名判据，注记级）
  try {
    result.ziweiTianzhaiFenlunNotes = assessTianzhaiFenlun(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "tianzhai fenlun notes failed", String(e)); }
  // 3.2g B3166 卷二尾段十二宫分论·福德宫（主星×宫名判据，注记级）
  try {
    result.ziweiFudeFenlunNotes = assessFudeFenlun(ziweiChart);
    result.ziweiFumuFenlunNotes = assessFumuFenlun(ziweiChart); // 3.2h B3167
    result.ziweiXiongdiFenlunNotes = assessXiongdiFenlun(ziweiChart); // 3.2i B3168
    result.ziweiQiqieFenlunNotes = assessQiqieFenlun(ziweiChart); // 3.2j B3169
    result.ziweiZinvFenlunNotes = assessZinvFenlun(ziweiChart); // 3.2k B3170
    result.ziweiCaiboFenlunNotes = assessCaiboFenlun(ziweiChart); // 3.2l B3171
    result.ziweiJieFenlunNotes = assessJieFenlun(ziweiChart); // 3.2m B3172
    result.ziweiQianyiFenlunNotes = assessQianyiFenlun(ziweiChart); // 3.2n B3173
    result.ziweiNubuFenlunNotes = assessNubuFenlun(ziweiChart); // 3.2o B3174
    result.ziweiGuanluFenlunNotes = assessGuanluFenlun(ziweiChart); // 3.2p B3175
    result.ziweiMingFenlunNotes = assessMingFenlun(ziweiChart); // 3.2q B3176
  } catch {
    /* 分论评估失败不阻塞主流程 */
  }

  // 3.3 B2447 定小儿生时诀·安命吉凶·小儿克亲（第348篇，注记级）
  try {
    const hourIdx = typeof trueSolarHourIndex === 'number' && Number.isFinite(trueSolarHourIndex)
      ? Math.max(0, Math.min(11, Math.round(trueSolarHourIndex)))
      : Math.floor(((birthDate.getHours() + 1) % 24) / 2);
    result.ziweiXiaoshiNotes = assessXiaoShiSanduan(ziweiChart, baziChart?.year.zhi ?? "", hourIdx);
  } catch (e) { logger.warn("runner:ziwei", "xiaoshi notes failed", String(e)); }

  // 3.5 B2451 百字千金诀（韵文 12 句注记级）
  try {
    result.ziweiBaiziNotes = assessBaiziQianjin(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "baizi qianjin notes failed", String(e)); }

  // 3.6 B2648 女命骨髓赋（卷三/卷四第十篇，性别=女时注记级挂载；男命不适用）
  if (mappedGender === 'female') {
    try {
      const nvming = analyzeNvmingGusui(ziweiChart);
      result.ziweiNvmingGusui = { ...nvming, summary: nvmingGusuiSummary(nvming) };
    } catch (e) { logger.warn("runner:ziwei", "nvming gusui notes failed", String(e)); }
  }

  // 3.7 B2672 男命天府吉凶诀（性别=男时注记级挂载；女命不适用——女命已由 B2663 天府全段覆盖）
  if (mappedGender === 'male') {
    try {
      result.ziweiNanmingJue = analyzeNanmingTianfu(ziweiChart);
    } catch (e) { logger.warn("runner:ziwei", "nanming jue notes failed", String(e)); }
  }

  /**
   * 4. 紫微夹照 / 三方四正分析
   *
   * B4473 —— **不再受 mode 门控**（此前 `useJiazhao`/`useSanFangSiZheng` 在**默认的飞星盘**里都是 false
   * ⇒ `ziweiJiazhao` 恒为 `[]`：实测 6 个生辰 **6/6 全空**，而《全书》明说「正照不如拱照，合照不如夹」，
   * 夹照恰恰是紫微**论证**里权重最高的一层。与 B2464 对格局的处理同口径：**古籍论证输出无条件产出**
   * （供参考/可解释），**是否计分仍由 mode 的 `scoringWeights.jiazhao/sanfangsizheng` 决定**
   * （飞星盘这两项为 0 ⇒ 只增论证、不改评分）。
   */
  try {
    result.ziweiJiazhao = analyzeAllJiazhao(ziweiChart) || [];
  } catch (e) { logger.warn("runner:ziwei", "紫微夹照分析引擎调用失败，已跳过：", e); }

  // 5. 紫微自化判定
  try {
    if (modeConfig.useZiHua) {
      result.ziweiZihua = detectZiHua(ziweiChart);
    }
  } catch (e) { logger.warn("runner:ziwei", "紫微自化判定引擎调用失败，已跳过：", e); }

  // 6. 紫微飞化互涉
  try {
    if (modeConfig.usePalaceFlying) {
      result.ziweiPalaceFlying = analyzePalaceFlyings(ziweiChart);
    }
  } catch (e) { logger.warn("runner:ziwei", "紫微飞化互涉引擎调用失败，已跳过：", e); }

  // 7. 本命飞星
  try {
    if (modeConfig.useFlyingStar) {
      result.ziweiFlyingStar = calcNatalFlyingStar(ziweiChart);
    }
  } catch (e) { logger.warn("runner:ziwei", "本命飞星引擎调用失败，已跳过：", e); }

  // 8. 宫位转换法
  try {
    if (modeConfig.usePalaceTransform) {
      result.palaceTransforms = analyzeAllTransforms(ziweiChart);
    }
  } catch (e) { logger.warn("runner:ziwei", "宫位转换法引擎调用失败，已跳过：", e); }

  // 9. 太微赋断语
  try {
    result.taiweiReadings = evaluateTaiweiReadings(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "太微赋断语引擎调用失败，已跳过：", e); }

  // 10. 多层飞星四化综合（本命+大限+流年+流月）
  try {
    if (modeConfig.sihuaLayers > 1) {
      const now = new Date();
      const currentYear = now.getFullYear();
      const birthYear = birthDate.getFullYear();
      const currentAge = Math.max(1, currentYear - birthYear + 1);
      const daxianIdx = getDaxianIndexByAge(ziweiChart, currentAge);
      const TIANGAN_ARR = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸"];
      const DIZHI_ARR = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
      const liunianGanIdx = ((currentYear - 4) % 10 + 10) % 10;
      const liunianZhiIdx = ((currentYear - 4) % 12 + 12) % 12;
      const liunianGan = TIANGAN_ARR[liunianGanIdx];
      // B606：原用公历月份取流月干（B589 同类残留）——改与第 11 节同源精确农历+闰月裸月编码
      const lunarNowMs = solarToLunarAccurate(now);
      // B960【闰月策略全链一致】：原硬编码「闰月 16 日起算下月」（split/solar_term 口径），
      //   `next` 策略（三合派/通行本：整月归下月）用户在流月层错月 → 改按图表记录的生效策略。
      const lunarMonth = Math.min(12, adjustLeapMonth(
        lunarNowMs.month, lunarNowMs.day, !!lunarNowMs.isLeap,
        ziweiChart.leapMonthStrategy ?? modeConfig.leapMonthStrategy ?? "split",
      ));
      const liuyueGan = getLiuyueGan(liunianGan, lunarMonth);
      result.multiLevelFlyingStar = calcMultiLevelFlyingStar(ziweiChart, daxianIdx, liunianGan, liuyueGan);
    }
  } catch (e) { logger.warn("runner:ziwei", "多层飞星四化引擎调用失败，已跳过：", e); }

  // 11. 流运推算（流年/流月/流日/流时四层）
  try {
    const now = new Date();
    const currentYear = now.getFullYear();
    const birthYear = birthDate.getFullYear();
    const currentAge = Math.max(1, currentYear - birthYear + 1);
    const TIANGAN_ARR = ["甲","乙","丙","丁","戊","己","庚","辛","壬","癸"];
    const DIZHI_ARR = ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"];
    const liunianGanIdx = ((currentYear - 4) % 10 + 10) % 10;
    const liunianZhiIdx = ((currentYear - 4) % 12 + 12) % 12;
    // B589 修复：原用公历月日冒充农历（getMonth()+1/getDate()），流月/流日命宫错位 1-2 宫；
    // 改用精确农历历表 solarToLunarAccurate（1900-2100 含闰月，与 B555 同精度框架）。
    // 闰月当月按 iztro dateLeapAddition 同构口径（闰后15天归下月）编码裸月数（B588 分野收口）。
    const lunarNow = solarToLunarAccurate(now);
    // B960：同上，流运推算层与主链同策略
    const lunarMonth = Math.min(12, adjustLeapMonth(
      lunarNow.month, lunarNow.day, !!lunarNow.isLeap,
      ziweiChart.leapMonthStrategy ?? modeConfig.leapMonthStrategy ?? "split",
    ));
    const lunarDay = lunarNow.day;
    const hour = Math.floor((now.getHours() + 1) % 24 / 2);
    result.ziweiTransit = calcTransit(ziweiChart, {
      liunianGan: TIANGAN_ARR[liunianGanIdx],
      liunianZhi: DIZHI_ARR[liunianZhiIdx],
      lunarMonth: Math.min(12, lunarMonth),
      lunarDay,
      hour,
      gender: ziweiChart.gender,
    }, currentAge);
  } catch (e) { logger.warn("runner:ziwei", "流运推算引擎调用失败，已跳过：", e); }

  // 12. 小限推算（全100年序列）
  try {
    result.ziweiXiaoxian = calculateXiaoxian(ziweiChart, 1, 100);
  } catch (e) { logger.warn("runner:ziwei", "小限推算引擎调用失败，已跳过：", e); }

  // 13. 先天/后天对比分析
  try {
    result.ziweiXiantianHoutian = compareXiantianHoutian(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "先天后天对比引擎调用失败，已跳过：", e); }

  // 14. 骨髓赋断语
  try {
    result.ziweiGusuiReadings = getAllGusuiReadings();
  } catch (e) { logger.warn("runner:ziwei", "骨髓赋断语引擎调用失败，已跳过：", e); }

  // 15. 紫微六亲分析
  try {
    result.ziweiRelatives = analyzeZiweiRelatives(ziweiChart);
  } catch (e) { logger.warn("runner:ziwei", "紫微六亲分析引擎调用失败，已跳过：", e); }

  result.timing = performance.now() - start;
  return result;
}
