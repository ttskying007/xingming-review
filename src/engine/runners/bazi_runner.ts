/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字引擎 Runner：评分 + 大运详批 + 综合报告 + 女命/流年详批/六亲深化
 */

import { perfStart, perfEnd } from "../utils/perf_logger.ts";
import logger from "../../utils/logger.ts";
import { calculateBaziScoring } from "../bazi/bazi_scoring.ts";
import { generateDayunDetails } from "../bazi/bazi_dayun_detail.ts";
import type { DayunDetail } from "../bazi/bazi_dayun_detail.ts";
import { generateFullDayunReport } from "../bazi/bazi_dayun_full_report.ts";
import type { BaziDayunFullReport } from "../bazi/bazi_dayun_full_report.ts";
import { generateComprehensiveReport } from "../bazi/bazi_comprehensive_report.ts";
import { analyzeNuming } from "../bazi/bazi_numing.ts";
import { analyzeHourSensitivity } from "../bazi/bazi_hour_sensitivity.ts";
import type { NumingAnalysis } from "../bazi/bazi_numing.ts";
import type { HourSensitivityResult } from "../bazi/bazi_hour_sensitivity.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";
// ── M5 未激活模块集成 ──
import { analyzeFemaleDestiny } from "../bazi/bazi_female_analysis.ts";
import type { FemaleDestinyResult } from "../bazi/bazi_female_analysis.ts";
import { analyzeGufaFuming, analyzeGufaFemale } from "../bazi/gufa_fuming.ts";
import type { GufaFumingResult, GufaFemaleResult } from "../bazi/gufa_fuming.ts";
import { generateAnnualReadings } from "../bazi/bazi_annual_reading.ts";
import type { AnnualReadingResult } from "../bazi/bazi_annual_reading.ts";
import { analyzeLiuqinDeep } from "../bazi/bazi_liuqin_deep.ts";
import type { LiuqinDeepResult } from "../bazi/bazi_liuqin_deep.ts";
import { assessLiuqinShenfeng } from "../bazi/bazi_liuqin_shenfeng.ts";
import { assessLiuqinTonghui } from "../bazi/bazi_liuqin_tonghui.ts";
import type { LiuqinShenfengResult } from "../bazi/bazi_liuqin_shenfeng.ts";
import { assessShangguanShilun } from "../bazi/bazi_shangguan_shilun.ts";
import type { ShangguanShilunResult } from "../bazi/bazi_shangguan_shilun.ts";
import { assessShenruoLun } from "../bazi/bazi_shenruo_lun.ts";
import type { ShenruoResult } from "../bazi/bazi_shenruo_lun.ts";
import { assessJinbuhuanGusui } from "../bazi/bazi_jinbuhuan_gusui.ts";
import { assessJiechiQianlima } from "../bazi/bazi_jiechi_qianlima.ts";
import { assessLuoyiLiuqin } from "../bazi/bazi_luoyi_liuqin.ts";
import type { LuoyiResult } from "../bazi/bazi_luoyi_liuqin.ts";
import { assessBingyuanFu } from "../bazi/bazi_bingyuan_fu.ts";
import { assessJuan6Jibing } from "../bazi/bazi_juan6_jibing.ts"; // B3215 命海卷六五行所属疾病
import { assessXiongdiXingke } from "../bazi/bazi_xiongdi_xingke.ts"; // B3218 兄弟刑克+墓库积财
import type { BingyuanResult } from "../bazi/bazi_bingyuan_fu.ts";
import { assessDaijiGe } from "../bazi/bazi_daiji_ge.ts";
import { assessXingqiGe } from "../bazi/bazi_xingqi_ge.ts";
import { assessPiaodangGe } from "../bazi/bazi_piaodang_ge.ts";
import { assessWuyinGe } from "../bazi/bazi_wuyin_ge.ts";
import { assessNvmingGe } from "../bazi/bazi_nvming_ge.ts";
import { assessNvBafa } from "../bazi/bazi_nvming_bafa.ts";
import { assessYuejianGe } from "../bazi/bazi_yuejian_ge.ts";
import { assessSigongGe } from "../bazi/bazi_sigong_ge.ts";
import { assessYaquanNv } from "../bazi/bazi_yaquan_nv.ts";
import { assessYaquanNan } from "../bazi/bazi_yaquan_nan.ts";
import { assessJiangmingJiejing } from "../bazi/bazi_jiangming_jiejing.ts";
import { assessSiyanDubu } from "../bazi/bazi_siyan_dubu.ts";
import { assessJinshenSeries } from "../bazi/bazi_jinshen_series.ts";
import { assessSiyanDubu2 } from "../bazi/bazi_siyan_dubu2.ts";
import { assessSiyanDubu3 } from "../bazi/bazi_siyan_dubu3.ts";
import { assessCongshaShenruo } from "../bazi/bazi_congsha_shenruo.ts";
import { assessWuyanDubu } from "../bazi/bazi_wuyan_dubu.ts";
import { assessShishangGui } from "../bazi/bazi_shishang_gui.ts";
import { assessXijiPianRules } from "../bazi/bazi_xiji_pian1.ts"; // B3930 改名（与条文注记版区分）
import { assessGuiluGe } from "../bazi/bazi_guilu_ge.ts";
import type { DaijiResult } from "../bazi/bazi_daiji_ge.ts";
import type { JiechiResult } from "../bazi/bazi_jiechi_qianlima.ts";
import type { JinbuhuanResult } from "../bazi/bazi_jinbuhuan_gusui.ts";

export interface BaziRunnerResult {
  baziScoring?: ReturnType<typeof calculateBaziScoring>;
  comprehensiveBaziReport?: ReturnType<typeof generateComprehensiveReport>;
  numingResult: NumingAnalysis | null;
  hourSensitivity: HourSensitivityResult | null;
  /** M5: 女命专用分析结果 */
  femaleDestinyResult: FemaleDestinyResult | null;
  /** M5: 流年逐年详批结果 */
  annualReadings: AnnualReadingResult[] | null;
  /** M5: 六亲深化分析结果 */
  liuqinDeepResult: LiuqinDeepResult | null;
  /** B1601: 神峰通考·六亲说宫位判据 */
  liuqinShenfengResult: LiuqinShenfengResult | null;
  /** B2503: 三命通会·论六亲章注记（女命取用/子女星/宫位四柱/父母星居地） */
  liuqinTonghuiNotes: import("../bazi/bazi_liuqin_tonghui.ts").LiuqinTonghuiNote[] | null;
  /** B1605: 神峰通考·伤官十论喜忌判据 */
  shangguanShilunResult: ShangguanShilunResult | null;
  /** B1608: 神峰通考·身弱论日柱判据 */
  shenruoResult: ShenruoResult | null;
  /** B1610: 金不换骨髓歌断顺逆喜忌 */
  jinbuhuanResult: JinbuhuanResult | null;
  /** B1619: 捷驰千里马赋季月透干喜忌 */
  jiechiResult: JiechiResult | null;
  /** B1620: 络绎赋六亲宫位判据 */
  luoyiResult: LuoyiResult | null;
  /** B1624: 病源赋疾病域倾向 */
  bingyuanResult: BingyuanResult | null;
  /** B3215: 命海卷六五行所属疾病域倾向（非诊断） */
  juan6JibingResult: import("../bazi/bazi_juan6_jibing.ts").Juan6JibingResult | null;
  /** B3218: 命海卷六兄弟刑克+墓库积财域倾向 */
  juan6XiongdiResult: import("../bazi/bazi_xiongdi_xingke.ts").XiongdiResult | null;
  /** B1625: 带疾歌身体特征倾向 */
  daijiResult: DaijiResult | null;
  xingqiResult: import("../bazi/bazi_xingqi_ge.ts").XingqiResult | null;
  piaodangResult: import("../bazi/bazi_piaodang_ge.ts").PiaodangResult | null;
  wuyinResult: import("../bazi/bazi_wuyin_ge.ts").WuyinResult | null;
  nvmingResult: import("../bazi/bazi_nvming_ge.ts").NvmingResult | null;
  yuejianResult: import("../bazi/bazi_yuejian_ge.ts").YuejianResult | null;
  /** B1657: 四宫全格（万尚书琼玑三盘赋） */
  sigongResult: import("../bazi/bazi_sigong_ge.ts").SigongResult | null;
  /** B1658: 崖泉女命赋婚夫子域（仅女命） */
  yaquanNvResult: import("../bazi/bazi_yaquan_nv.ts").YaquanNvResult | null;
  /** B1659: 崖泉男命赋妻财子域（仅男命） */
  yaquanNanResult: import("../bazi/bazi_yaquan_nan.ts").YaquanNanResult | null;
  /** B1660: 讲命捷径赋六则（L1731，含性限域两则） */
  jiangmingResult: import("../bazi/bazi_jiangming_jiejing.ts").JiangmingResult | null;
  /** B1661: 四言独步六则（L1734 起） */
  siyanResult: import("../bazi/bazi_siyan_dubu.ts").SiyanDubuResult | null;
  /** B1662: 四言独步金神与特例格六则（L1746-1748） */
  jinshenResult: import("../bazi/bazi_jinshen_series.ts").JinshenSeriesResult | null;
  /** B1664: 四言独步续批五则（L1758-1760） */
  siyan2Result: import("../bazi/bazi_siyan_dubu2.ts").SiyanDubu2Result | null;
  /** B1665: 四言独步续批二六则（L1768-1770 身弱论小节） */
  siyan3Result: import("../bazi/bazi_siyan_dubu3.ts").SiyanDubu3Result | null;
  /** B1667: 身弱论补+弃命从杀格首段五则 */
  congshaResult: import("../bazi/bazi_congsha_shenruo.ts").CongshaShenruoResult | null;
  /** B1668: 五言独步首段六则 */
  wuyanResult: import("../bazi/bazi_wuyan_dubu.ts").WuyanDubuResult | null;
  /** B1670: 五言独步尾段+喜忌篇时上格三则 */
  shishangResult: import("../bazi/bazi_shishang_gui.ts").ShishangGuiResult | null;
  /** B1671: 喜忌篇续两则 */
  xijiPianResult: import("../bazi/bazi_xiji_pian1.ts").XijiPianResult | null;
  /** B1673: 归禄格（青云得路） */
  guiluResult: import("../bazi/bazi_guilu_ge.ts").GuiluResult | null;
  /** B154: 三车一览卷八古法断语（论富命，全性别） */
  gufaFumingResult: GufaFumingResult | null;
  /** B154: 三车一览卷八推阴人命吉凶（仅女命） */
  gufaFemaleResult: GufaFemaleResult | null;
  /** Task #307: 完整大运流年推算报告 */
  dayunFullReport?: BaziDayunFullReport;
  timing: number;
}

export function runBazi(
  baziChart: BaziChart | undefined,
  birthDate: Date,
  mappedGender: "male" | "female",
  longitude?: number,
  latitude?: number,
): BaziRunnerResult {
    const start = performance.now();
    const result: BaziRunnerResult = {
    numingResult: null,
    hourSensitivity: null,
    femaleDestinyResult: null,
    liuqinShenfengResult: null,
      liuqinTonghuiNotes: null,
    shangguanShilunResult: null,
    shenruoResult: null,
    jinbuhuanResult: null,
    jiechiResult: null,
    luoyiResult: null,
    bingyuanResult: null,
    juan6JibingResult: null,
    juan6XiongdiResult: null,
    daijiResult: null,
    xingqiResult: null,
    piaodangResult: null,
    wuyinResult: null,
    nvmingResult: null,
    yuejianResult: null,
    sigongResult: null,
    yaquanNvResult: null,
    yaquanNanResult: null,
    jiangmingResult: null,
    siyanResult: null,
    jinshenResult: null,
    siyan2Result: null,
    siyan3Result: null,
    congshaResult: null,
    wuyanResult: null,
    shishangResult: null,
    xijiPianResult: null,
    guiluResult: null,
    annualReadings: null,
    liuqinDeepResult: null,
    gufaFumingResult: null,
    gufaFemaleResult: null,
    timing: 0,
  };
  if (!baziChart) {
    result.timing = performance.now() - start;
    return result;
  }

  let baziScoring: ReturnType<typeof calculateBaziScoring> | undefined;

  perfStart("[perf] 八字评分");
  try {
    baziScoring = calculateBaziScoring(baziChart);
    if (baziScoring) {
      try {
        baziScoring.dayunDetails = generateDayunDetails(baziChart, baziScoring);
      } catch (dayunErr) {
        logger.warn("runner:bazi", "八字大运详批引擎调用失败，已跳过：", dayunErr);
      }
      // Task #307: 完整大运流年推算报告
      try {
        result.dayunFullReport = generateFullDayunReport(baziChart, baziScoring);
      } catch (fullErr) {
        logger.warn("runner:bazi", "八字大运流年深化引擎调用失败，已跳过：", fullErr);
      }
    }
  } catch (err) {
    logger.warn("runner:bazi", "八字五维评分引擎调用失败，已跳过：", err);
  }
  perfEnd("[perf] 八字评分");

  result.baziScoring = baziScoring;

  // B1140：综合报告分段计时（runBazi 2-4.8s 波动归因）
  perfStart("[perf] bazi综合报告");
  let comprehensiveBaziReport: ReturnType<typeof generateComprehensiveReport> | undefined;
  try {
    if (baziChart && baziScoring) {
      comprehensiveBaziReport = generateComprehensiveReport(baziChart, baziScoring);
    }
  } catch {
    // 综合报告非关键
  }
  perfEnd("[perf] bazi综合报告");
  result.comprehensiveBaziReport = comprehensiveBaziReport;

  // 女命分析（原有 numing）
  try {
    perfStart("[perf] bazi女命分析");
    if (mappedGender === "female" && baziChart && baziScoring) {
      result.numingResult = analyzeNuming(baziChart, baziScoring);
    }
    perfEnd("[perf] bazi女命分析");
  } catch (e) { logger.warn("runner:bazi", "女命分析引擎调用失败，已跳过：", e); }

  // ── M5: 女命专用深度分析 ──
  try {
    perfStart("[perf] bazi女命深度");
    if (mappedGender === "female" && baziChart) {
      result.femaleDestinyResult = analyzeFemaleDestiny(baziChart, baziScoring);
    }
    perfEnd("[perf] bazi女命深度");
  } catch (e) { logger.warn("runner:bazi", "女命专用深度分析引擎调用失败，已跳过：", e); }

  // ── M5: 流年逐年详批 ──
  try {
    if (baziChart) {
      perfStart("[perf] bazi流年详批");
      result.annualReadings = comprehensiveBaziReport?.annualReadings ?? generateAnnualReadings(baziChart, baziScoring);
      perfEnd("[perf] bazi流年详批");
    }
  } catch (e) { logger.warn("runner:bazi", "流年逐年详批引擎调用失败，已跳过：", e); }

  // ── M5: 六亲深化分析 ──
  try {
    if (baziChart) {
      perfStart("[perf] bazi六亲深化");
      result.liuqinDeepResult = analyzeLiuqinDeep(
        baziChart,
        mappedGender === "female" ? "女" : "男",
        baziScoring,
      );
      perfEnd("[perf] bazi六亲深化");
    }
  } catch (e) { logger.warn("runner:bazi", "六亲深化分析引擎调用失败，已跳过：", e); }

  // ── B1601: 神峰通考·六亲说宫位判据
  try {
    if (baziChart) {
      perfStart("[perf] bazi六亲说判据");
      result.liuqinShenfengResult = assessLiuqinShenfeng(baziChart);
      perfEnd("[perf] bazi六亲说判据");
    }
  } catch (e) { logger.warn("runner:bazi", "六亲说判据调用失败，已跳过：", e); }

  // ── B2503: 三命通会·论六亲章注记
  try {
    if (baziChart) {
      result.liuqinTonghuiNotes = assessLiuqinTonghui(
        [baziChart.year, baziChart.month, baziChart.day, baziChart.hour].map((p) => ({ gan: p.gan, zhi: p.zhi })),
        mappedGender,
      );
    }
  } catch (e) { logger.warn("runner:bazi", "论六亲章注记调用失败，已跳过：", e); }

  // ── B1605: 神峰通考·伤官十论喜忌判据
  try {
    if (baziChart) {
      perfStart("[perf] bazi伤官十论");
      result.shangguanShilunResult = assessShangguanShilun(baziChart);
      perfEnd("[perf] bazi伤官十论");
    }
  } catch (e) { logger.warn("runner:bazi", "伤官十论调用失败，已跳过：", e); }

  // ── B1608: 神峰通考·身弱论日柱判据
  try {
    if (baziChart) {
      perfStart("[perf] bazi身弱论");
      result.shenruoResult = assessShenruoLun(baziChart);
      perfEnd("[perf] bazi身弱论");
    }
  } catch (e) { logger.warn("runner:bazi", "身弱论调用失败，已跳过：", e); }

  // ── B1610: 金不换骨髓歌断顺逆喜忌
  try {
    if (baziChart) {
      perfStart("[perf] bazi金不换骨髓歌");
      result.jinbuhuanResult = assessJinbuhuanGusui(baziChart);
      perfEnd("[perf] bazi金不换骨髓歌");
    }
  } catch (e) { logger.warn("runner:bazi", "金不换骨髓歌调用失败，已跳过：", e); }

  // ── B1619: 捷驰千里马赋（季月×日干×透干喜忌）
  try {
    if (baziChart) {
      perfStart("[perf] bazi捷驰千里马赋");
      result.jiechiResult = assessJiechiQianlima(baziChart);
      perfEnd("[perf] bazi捷驰千里马赋");
    }
  } catch (e) { logger.warn("runner:bazi", "捷驰千里马赋调用失败，已跳过：", e); }

  // ── B1620: 络绎赋六亲宫位判据
  try {
    if (baziChart) {
      perfStart("[perf] bazi络绎赋六亲");
      result.luoyiResult = assessLuoyiLiuqin(baziChart);
      perfEnd("[perf] bazi络绎赋六亲");
    }
  } catch (e) { logger.warn("runner:bazi", "络绎赋六亲调用失败，已跳过：", e); }

  // ── B1624: 病源赋疾病域倾向
  try {
    if (baziChart) {
      perfStart("[perf] bazi病源赋");
      result.bingyuanResult = assessBingyuanFu(baziChart);
      perfEnd("[perf] bazi病源赋");
    }
  } catch (e) { logger.warn("runner:bazi", "病源赋调用失败，已跳过：", e); }

  // ── B3215: 命海卷六五行所属疾病域倾向（非诊断；土段/水段余文登记不装）
  try {
    if (baziChart) {
      perfStart("[perf] bazi命海疾病域");
      result.juan6JibingResult = assessJuan6Jibing(baziChart);
      perfEnd("[perf] bazi命海疾病域");
    }
  } catch (e) { logger.warn("runner:bazi", "命海疾病域调用失败，已跳过：", e); }

  // ── B3218: 命海卷六兄弟刑克+墓库积财域（非诊断；寿元句照录不装）
  try {
    if (baziChart) {
      perfStart("[perf] bazi兄弟刑克");
      result.juan6XiongdiResult = assessXiongdiXingke(baziChart);
      perfEnd("[perf] bazi兄弟刑克");
    }
  } catch (e) { logger.warn("runner:bazi", "兄弟刑克域调用失败，已跳过：", e); }

  // ── B1625: 带疾歌身体特征倾向
  try {
    if (baziChart) {
      perfStart("[perf] bazi带疾歌");
      result.daijiResult = assessDaijiGe(baziChart);
      perfEnd("[perf] bazi带疾歌");
    }
  } catch (e) { logger.warn("runner:bazi", "带疾歌调用失败，已跳过：", e); }

  // ── B1627: 刑妻歌/克子歌婚偶子息域
  try {
    if (baziChart) {
      perfStart("[perf] bazi刑妻歌");
      result.xingqiResult = assessXingqiGe(baziChart);
      perfEnd("[perf] bazi刑妻歌");
    }
  } catch (e) { logger.warn("runner:bazi", "刑妻歌调用失败，已跳过：", e); }

  // ── B1636: 飘荡歌迁居/家业/婚妾域
  try {
    if (baziChart) {
      perfStart("[perf] bazi飘荡歌");
      result.piaodangResult = assessPiaodangGe(baziChart);
      perfEnd("[perf] bazi飘荡歌");
    }
  } catch (e) { logger.warn("runner:bazi", "飘荡歌调用失败，已跳过：", e); }

  // ── B1637: 五阴歌福德秀气/官禄/名利/从革域
  try {
    if (baziChart) {
      perfStart("[perf] bazi五阴歌");
      result.wuyinResult = assessWuyinGe(baziChart);
      perfEnd("[perf] bazi五阴歌");
    }
  } catch (e) { logger.warn("runner:bazi", "五阴歌调用失败，已跳过：", e); }

  // ── B1640: 女命歌婚域（仅女命生效，男命 genderScoped=false 不评）
  try {
    if (baziChart) {
      perfStart("[perf] bazi女命歌");
      result.nvmingResult = assessNvmingGe(baziChart, mappedGender);
      // B2499: 女命八法·正四法（纯/和/清/贵）——同 genderScoped，负四法诚实不装
      result.nvmingResult.bafaNotes = assessNvBafa(
        [baziChart.year, baziChart.month, baziChart.day, baziChart.hour].map((p) => ({ gan: p.gan, zhi: p.zhi })),
        mappedGender,
      );
      perfEnd("[perf] bazi女命歌");
    }
  } catch (e) { logger.warn("runner:bazi", "女命歌调用失败，已跳过：", e); }

  // ── B1642: 月建生克歌命局级三条（大运域句子登记不判）
  try {
    if (baziChart) {
      perfStart("[perf] bazi月建生克歌");
      result.yuejianResult = assessYuejianGe(baziChart);
      perfEnd("[perf] bazi月建生克歌");
    }
  } catch (e) { logger.warn("runner:bazi", "月建生克歌调用失败，已跳过：", e); }

  // ── B1657: 四宫全格（万尚书琼玑三盘赋：寅申巳亥兼全/子午卯酉全备）
  try {
    if (baziChart) {
      perfStart("[perf] bazi四宫全格");
      result.sigongResult = assessSigongGe(baziChart);
      perfEnd("[perf] bazi四宫全格");
    }
  } catch (e) { logger.warn("runner:bazi", "四宫全格调用失败，已跳过：", e); }

  // ── B1658: 崖泉女命赋婚夫子域（仅女命）
  try {
    if (baziChart && mappedGender === "female") {
      perfStart("[perf] bazi崖泉女命赋");
      result.yaquanNvResult = assessYaquanNv(baziChart, mappedGender);
      perfEnd("[perf] bazi崖泉女命赋");
    }
  } catch (e) { logger.warn("runner:bazi", "崖泉女命赋调用失败，已跳过：", e); }

  // ── B1659: 崖泉男命赋妻财子域（仅男命）
  try {
    if (baziChart && mappedGender === "male") {
      perfStart("[perf] bazi崖泉男命赋");
      result.yaquanNanResult = assessYaquanNan(baziChart, mappedGender);
      perfEnd("[perf] bazi崖泉男命赋");
    }
  } catch (e) { logger.warn("runner:bazi", "崖泉男命赋调用失败，已跳过：", e); }

  // ── B1660: 讲命捷径赋六则（全性别，含性限域两则）
  try {
    if (baziChart && mappedGender) {
      perfStart("[perf] bazi讲命捷径赋");
      result.jiangmingResult = assessJiangmingJiejing(baziChart, mappedGender);
      perfEnd("[perf] bazi讲命捷径赋");
    }
  } catch (e) { logger.warn("runner:bazi", "讲命捷径赋调用失败，已跳过：", e); }

  // ── B1661: 四言独步六则（全性别）
  try {
    if (baziChart) {
      perfStart("[perf] bazi四言独步");
      result.siyanResult = assessSiyanDubu(baziChart);
      perfEnd("[perf] bazi四言独步");
    }
  } catch (e) { logger.warn("runner:bazi", "四言独步调用失败，已跳过：", e); }

  // ── B1662: 四言独步金神与特例格六则（全性别）
  try {
    if (baziChart) {
      perfStart("[perf] bazi金神特例格");
      result.jinshenResult = assessJinshenSeries(baziChart);
      perfEnd("[perf] bazi金神特例格");
    }
  } catch (e) { logger.warn("runner:bazi", "金神特例格调用失败，已跳过：", e); }

  // ── B1664: 四言独步续批五则（全性别）
  try {
    if (baziChart) {
      perfStart("[perf] bazi四言独步续批");
      result.siyan2Result = assessSiyanDubu2(baziChart);
      perfEnd("[perf] bazi四言独步续批");
    }
  } catch (e) { logger.warn("runner:bazi", "四言独步续批调用失败，已跳过：", e); }

  // ── B1665: 四言独步续批二六则（含身弱论小节）
  try {
    if (baziChart) {
      perfStart("[perf] bazi四言独步续批二");
      result.siyan3Result = assessSiyanDubu3(baziChart, mappedGender);
      perfEnd("[perf] bazi四言独步续批二");
    }
  } catch (e) { logger.warn("runner:bazi", "四言独步续批二调用失败，已跳过：", e); }

  // ── B1667: 身弱论补三日柱+弃命从杀格首段五则
  try {
    if (baziChart) {
      perfStart("[perf] bazi弃命从杀身弱补");
      result.congshaResult = assessCongshaShenruo(baziChart);
      perfEnd("[perf] bazi弃命从杀身弱补");
    }
  } catch (e) { logger.warn("runner:bazi", "弃命从杀身弱补调用失败，已跳过：", e); }

  // ── B1668: 五言独步首段六则
  try {
    if (baziChart) {
      perfStart("[perf] bazi五言独步首段");
      result.wuyanResult = assessWuyanDubu(baziChart);
      perfEnd("[perf] bazi五言独步首段");
    }
  } catch (e) { logger.warn("runner:bazi", "五言独步首段调用失败，已跳过：", e); }

  // ── B1670: 五言独步尾段+喜忌篇时上格三则
  try {
    if (baziChart) {
      perfStart("[perf] bazi时上格增量");
      result.shishangResult = assessShishangGui(baziChart);
      perfEnd("[perf] bazi时上格增量");
      perfStart("[perf] bazi喜忌篇续");
      result.xijiPianResult = assessXijiPianRules(baziChart);
      perfEnd("[perf] bazi喜忌篇续");
      perfStart("[perf] bazi归禄格");
      result.guiluResult = assessGuiluGe(baziChart);
      perfEnd("[perf] bazi归禄格");
    }
  } catch (e) { logger.warn("runner:bazi", "时上格增量调用失败，已跳过：", e); }

  // ── B154: 三车一览卷八古法断语（论富命全性别 + 推阴人命仅女命） ──
  try {
    if (baziChart) {
      perfStart("[perf] bazi古法断语");
      result.gufaFumingResult = analyzeGufaFuming(baziChart);
      if (mappedGender === "female") {
        result.gufaFemaleResult = analyzeGufaFemale(baziChart);
      }
    }
  } catch (e) { logger.warn("runner:bazi", "三车古法断语引擎调用失败，已跳过：", e); }

  // 时辰敏感性分析
  try {
    perfEnd("[perf] bazi古法断语");
    perfStart("[perf] bazi时辰敏感");
    result.hourSensitivity = analyzeHourSensitivity(
      birthDate.getFullYear(), birthDate.getMonth() + 1, birthDate.getDate(),
      Math.floor(((birthDate.getHours() + 1) % 24) / 2),
      mappedGender,
      undefined, undefined,
      longitude, latitude,
    );
    perfEnd("[perf] bazi时辰敏感");
  } catch (e) { logger.warn("runner:bazi", "时辰敏感性分析引擎调用失败，已跳过：", e); }

  result.timing = performance.now() - start;
  return result;
}
