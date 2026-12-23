/**
 * 阳宅理气引擎群 — 统一入口
 *
 * 导出所有流派插件实例，并提供 analyzeYangHouse 主函数。
 */

import type { YangHouseInput, FengshuiReport, SchoolResult, FengshuiSchoolPlugin } from '../types';
import { SCHOOL_NAMES } from '../constants';
import { bazhaiPlugin } from './bazhai';
import { xuankongPlugin } from './xuankong';
import { qimenFengshuiPlugin } from './qimen_fengshui';
import { heluoPlugin } from './heluo';
import { sanhePlugin } from './sanhe';
// B4144：三合 + 玄空「综合断」（此前该流派未注册 plugin）
import { sanyuansanhePlugin } from './sanyuansanhe';
import { fanguaPlugin } from './fangua';
import { jinsuoPlugin } from './jinsuo';
import { luantouPlugin } from './luantou';
import { mingliFengshuiPlugin } from './mingli_fengshui';
import { xingxiangPlugin } from './xingxiang';
import { xingfaPlugin } from './xingfa';
import { dayuanyuanPlugin } from './dayuanyuan';
import { yanggongPlugin } from './yanggong';
import { jiangxuankongPlugin } from './jiangxuankong';
import { zhengwuxingPlugin } from './zhengwuxing';
import { jiuxingfeipoPlugin } from './jiuxingfeipo';
import { nianshantouPlugin } from './nianshantou';
import { xingxiuPlugin } from './xingxiu';
import { xinsanhePlugin } from './xinsanhe';
import { xuankongdaguaPlugin } from './xuankongdagua';
import { baguaPlugin } from './bagua';
import { yangzhaiSanyaoPaiPlugin } from './yangzhai_sanyao_pai';
import { compileFengshuiReport } from './scoring';

// 流年引擎导出
export { analyzeLiunianShensha, analyzeLiunianShenshaByYear } from './liunian_shensha';
export { analyzeBussha, analyzeBusshaByYear } from './bussha';
export { analyzeLiunianFeixing, analyzeLiunianFeixingByYear } from './liunian_feixing';
export { getLiunianData, getLiunianDataRange, getGanZhiForYear, calcYearFlyingStar, LIUNIAN_60YEAR_TABLE } from './liunian_data';
export type { LiunianYearData, AuspiciousDirections, MonthlyAnjianShaEntry } from './liunian_data';

// 外煞识别+化解方法引擎导出
export { identifyWaisha, getWaishaTypes, getWaishaByName } from './waisha';
export { getHuajieMethod, getAllHuajieForShaList, getHuajieByElement, getAllShaNames, getHuajieDatabase } from './huajie';

// 月飞星引擎导出
// B3936：getPalaceName 起源函数已改名 yuefeixingPalaceName，此处保留旧别名（外部契约不变）
export { getMonthFlyingStar, flyMonthStars, analyzeMonthlySha, getYearGroup, yuefeixingPalaceName as getPalaceName, getStarJiXiong } from './yuefeixing';

// 门向/气口分析引擎导出
export { analyzeMenXiang } from './menxiang';

// 风水域事件验证引擎导出
export { validateEventsAgainstFengshui } from './event_validation';
export type { EventValidationResult, EvidenceStep } from './event_validation';

// 阳宅多维详细分析引擎导出
export { analyzeZhaiyun, analyzeRooms, analyzeFloors, analyzeResidentBazi } from './broad_analysis';
export type { ZhaiyunResult, RoomAnalysisResult, FloorAnalysisResult, ResidentBaziResult } from './broad_analysis';

// ===== 流派插件注册表 =====

/** 所有可用流派插件 */
export const ALL_PLUGINS: ReadonlyArray<FengshuiSchoolPlugin> = [
  bazhaiPlugin,
  xuankongPlugin,
  qimenFengshuiPlugin,
  heluoPlugin,
  sanhePlugin,
  fanguaPlugin,
  jinsuoPlugin,
  luantouPlugin,
  sanyuansanhePlugin,
  mingliFengshuiPlugin,
  xingxiangPlugin,
  xingfaPlugin,
  dayuanyuanPlugin,
  yanggongPlugin,
  jiangxuankongPlugin,
  zhengwuxingPlugin,
  jiuxingfeipoPlugin,
  nianshantouPlugin,
  xingxiuPlugin,
  xinsanhePlugin,
  xuankongdaguaPlugin,
  baguaPlugin,
  yangzhaiSanyaoPaiPlugin,
];

/** 按流派名称查找插件 */
const PLUGIN_MAP: Record<string, FengshuiSchoolPlugin> = Object.fromEntries(
  ALL_PLUGINS.map(p => [p.school, p]),
);

// ===== 单独导出各插件 =====
export {
  bazhaiPlugin,
  xuankongPlugin,
  qimenFengshuiPlugin,
  heluoPlugin,
  sanhePlugin,
  fanguaPlugin,
  jinsuoPlugin,
  luantouPlugin,
  mingliFengshuiPlugin,
  xingxiangPlugin,
  xingfaPlugin,
  dayuanyuanPlugin,
  yanggongPlugin,
  jiangxuankongPlugin,
  zhengwuxingPlugin,
  jiuxingfeipoPlugin,
  nianshantouPlugin,
  xingxiuPlugin,
  xinsanhePlugin,
  xuankongdaguaPlugin,
  baguaPlugin,
  yangzhaiSanyaoPaiPlugin,
};

// ===== 评分融合导出 =====
export {
  calculateWeightedScore,
  detectConflicts,
  compileFengshuiReport,
  calculateLiunianScore,
  LIUNIAN_WEIGHTS,
} from './scoring';

// ===== 主函数 =====

/**
 * 阳宅风水综合分析
 *
 * @param input 阳宅输入参数
 * @param weights 可选的流派权重覆盖
 * @returns 完整风水报告
 */
export function analyzeYangHouse(
  input: YangHouseInput,
  weights?: Record<string, number>,
): FengshuiReport {
  // 确定要分析的流派
  const requestedSchools = input.schools && input.schools.length > 0
    ? input.schools
    : ALL_PLUGINS.map(p => p.school);

  // 逐流派分析
  const results: SchoolResult[] = [];
  for (const school of requestedSchools) {
    const plugin = PLUGIN_MAP[school];
    if (plugin) {
      try {
        results.push(plugin.analyze(input));
      } catch (err) {
        // 单流派失败不影响整体
        results.push({
          school,
          schoolName: plugin.name,
          score: 0,
          details: { error: String(err) },
          auspicious: [],
          inauspicious: [],
          recommendations: [`${plugin.name}分析出错：${String(err)}`],
        });
      }
    } else {
      /**
       * B2466：未实装学派不再静默吞掉 —— 诚实占位结果明示「未实装」。
       *
       * **B4144 现状：23/23 全覆盖**（`sanyuansanhe` 在 B4144 实装后，`ALL_PLUGINS` 已覆盖
       * `FengshuiSchool` 的全部 23 个取值）⇒ 本分支目前**不可达**，作为**防御**保留：
       * 若将来给 `FengshuiSchool` 加了新取值却忘了注册 plugin，这里会如实说"未实装"
       * 而不是静默少一块（比零分更清楚）。锁 `b4144` 锁7 会断言这个 23/23。
       */
      results.push({
        school,
        schoolName: SCHOOL_NAMES[school] ?? school,
        score: 0,
        details: { notImplemented: true, note: '该流派引擎未实装，本轮无计算结果' },
        auspicious: [],
        inauspicious: [],
        recommendations: [`${SCHOOL_NAMES[school] ?? school}尚未实装计算引擎，结果不可用（诚实占位，非零分真实评级）`],
      });
    }
  }

  return compileFengshuiReport(input, results, weights);
}
