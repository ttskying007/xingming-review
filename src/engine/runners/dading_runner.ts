/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数引擎 Runner —— 从 BaziChart 精确四柱驱动大定数五合一分析。
 * 交付包内置近似历法不移植，四柱一律复用现有 BaziChart。
 */

import { perfStart, perfEnd } from "../utils/perf_logger.ts";
import logger from "../../utils/logger.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";
import {
  calcDading, type CalcDadingResult, type DadingPillars,
  matchDuanjue, type DuanjueEntry,
  nineDomains, type NineDomainsResult,
  bigLuck, type BigLuckStage,
  flowYears, type FlowYearItem,
  yongJi, fourPalaceArch, GUA_WX,
  fullLife, type FullLifeResult,
  shenshaFull,
  htSixYao, htFindRel, htDeduce, htShouMing, HT_GONG_WX,
  analyzeDadingKinship, type DadingKinship,
} from "../dading/index.ts";
import { szXianTian, type SzXiantianResult, type SzRenmingResult, type SzHoutianResult, type SzXingqingResult, type SzZuyeResult, szParentAgeFromZodiac } from "../dading/index.ts";
import { tbTieban, type TbTiebanResult, type TbTiebanOptions, type TbTiebanTableData } from "../dading/index.ts";
import { calcDaDingLiuNian, defaultLiuNianList, type DaDingLiuNianResult } from "../dading/index.ts";
import { DADING_TIEBAN_DEFAULT_TB } from "../dading/dading_tieban_data.ts";

/**
 * 铁板查表数据（交付包权威版，附14-1..14 全表落表：
 * 初/正刻辟卦 181-930、本命秘数表 12 辟卦、运限/标记/字母/流年条文秘数、
 * 小段与奇偶校正序列——G1/G2/G3/G4 补全项，见 dading_tieban_data.ts）
 */
function createDefaultTB(): TbTiebanTableData {
  return DADING_TIEBAN_DEFAULT_TB;
}

export interface DadingResult {
  pillars: DadingPillars;
  gender: "男" | "女";
  /** 本命大定盘（元会运世四宫 + 空缺格局） */
  core: CalcDadingResult;
  /** 格局断诀命中 */
  duanjue: DuanjueEntry[];
  /** 九域详批 */
  nine: NineDomainsResult;
  /** 用神/忌神（以运宫为身宫五行） */
  yongji: ReturnType<typeof yongJi>;
  /** 四宫拱照总图 */
  arch: ReturnType<typeof fourPalaceArch>;
  /** 大运四段 */
  luck: BigLuckStage[];
  /** 84年流年 */
  flow: FlowYearItem[];
  /** 《大定新编》全周期流年（体系①） */
  fullLife: FullLifeResult;
  /** 混天图：身卦六爻财/官用神爻推演 */
  huntian: HuntianSummary;
  /** 混天图六亲推演（父母/兄弟/妻财/官鬼/子孙用神爻） */
  kinship: DadingKinship;
  /** 邵子神数计算结果 */
  shaozi?: {
    xiantian: SzXiantianResult;
    renMing?: SzRenmingResult;
    houTian?: SzHoutianResult;
    xingQing?: SzXingqingResult;
    zuYe?: SzZuyeResult;
    parentAgeCandidates?: ReturnType<typeof szParentAgeFromZodiac>;
  };
  /** 铁板神数计算结果 */
  tieban?: TbTiebanResult;
  /** 大定数理推流年（体系②马川断流年法诀；含世爻/动爻自动推导 + 每流年12流月） */
  liunian?: DaDingLiuNianResult;
  /** 算法中间步骤记录（供"算法步骤"Tab展示） */
  calcSteps: string[];
}

export interface HuntianSummary {
  /** 身卦（运宫卦） */
  gongGua: string;
  gongWx: string;
  /** 妻财爻干支（本卦；无则 null 需取伏神） */
  caiYaoGz: string | null;
  /** 官鬼爻干支（本卦；无则 null 需取伏神） */
  guiYaoGz: string | null;
  note: string;
}

export interface DadingRunnerResult {
  dadingResult?: DadingResult;
  /** 引擎失败原因（与"未排盘"区分，供面板与排障展示） */
  dadingError?: string;
  timing: number;
}

/** 由本命卦（运宫身卦）推混天图六爻财/官用神爻（供面板展开与六亲推演入口） */
function buildHuntian(core: CalcDadingResult): HuntianSummary {
  const shen = core.guas.find((g) => g.seat === "运");
  const gua = shen?.gua ?? "乾";
  const gongWx = (HT_GONG_WX as Record<string, string>)[gua] ?? "金";
  const cai = htFindRel(gua, gua, gongWx, "妻财");
  const gui = htFindRel(gua, gua, gongWx, "官鬼");
  const parts: string[] = [`身卦【${gua}】(${gongWx})`];
  parts.push(cai.yao ? `妻财爻 ${cai.yao.gz}` : "本卦无妻财爻，需取伏神");
  parts.push(gui.yao ? `官鬼爻 ${gui.yao.gz}` : "本卦无官鬼爻，需取伏神");
  return {
    gongGua: gua,
    gongWx,
    caiYaoGz: cai.yao ? cai.yao.gz : null,
    guiYaoGz: gui.yao ? gui.yao.gz : null,
    note: parts.join("，"),
  };
}

export function runDading(
  baziChart: BaziChart | undefined,
  birthDate: Date,
  extraBirthData?: { gender?: "男" | "女" },
): DadingRunnerResult {
  const start = performance.now();
  let dadingResult: DadingResult | undefined;
  let dadingError: string | undefined;

  perfStart("[perf] 大定神数");
  try {
    if (baziChart) {
      const pillars: DadingPillars = {
        year: baziChart.year.ganzhi,
        month: baziChart.month.ganzhi,
        day: baziChart.day.ganzhi,
        hour: baziChart.hour.ganzhi,
      };
      const gender = extraBirthData?.gender ?? "男";
      const core = calcDading(pillars);
      const shenGua = core.guas.find((g) => g.seat === "运")?.gua;
      const shenWx = shenGua ? (GUA_WX as Record<string, string>)[shenGua] : null;
      const huntian = buildHuntian(core);
      const calcSteps: string[] = [];
      calcSteps.push(`1. 四柱取数：${pillars.year} ${pillars.month} ${pillars.day} ${pillars.hour}`);
      calcSteps.push(`2. 大定基数：${core.baseName}${core.base} + 取数 = 总数 ${core.total}`);
      calcSteps.push(`3. 四宫卦象：${core.guas.map(g => `${g.seat}宫${g.gua}`).join('、')}`);

      // 尝试调用邵子神数
      let shaozi: DadingResult['shaozi'];
      try {
        const szPillars = { year: pillars.year, month: pillars.month, day: pillars.day, hour: pillars.hour };
        const xiantian = szXianTian(szPillars, gender);
        calcSteps.push(`4. 邵子先天：天数=${xiantian.tian}，地数=${xiantian.di}，卦=${xiantian.gua}`);
        shaozi = { xiantian };
      } catch {
        calcSteps.push('4. 邵子神数计算失败（跳过）');
        shaozi = undefined;
      }

      // 尝试调用铁板神数
      let tieban: DadingResult['tieban'];
      try {
        const tbPillars = { year: pillars.year, month: pillars.month, day: pillars.day, hour: pillars.hour };
        const tbResult = tbTieban(tbPillars, gender, {}, createDefaultTB());
        calcSteps.push(`5. 铁板神数：先天命数=${tbResult.xianTianMing.num}，五音=${tbResult.wuYin.yin}，考刻=${tbResult.kaoKe.ke}，本命数=${tbResult.benMingShu}`);
        tieban = tbResult;
      } catch {
        calcSteps.push('5. 铁板神数计算失败（跳过）');
        tieban = undefined;
      }

      // 尝试调用大定数理推流年（体系②：马川断流年法诀，与体系①本命大定数严禁混用）
      let liunian: DadingResult['liunian'];
      try {
        // 预计算口径与 DadingPanel 默认选中「当前公历年干支」统一：当前年起 10 年，首屏直接命中预计算
        const lnList = defaultLiuNianList(new Date().getFullYear(), 10);
        liunian = calcDaDingLiuNian(pillars, gender, lnList);
        calcSteps.push(`6. 断流年法诀（体系②）：本命卦=${liunian.benMingGua}，本命数=${liunian.benMing}，默认${liunian.years.length}个流年（${lnList[0]}起）`);
      } catch {
        calcSteps.push('6. 断流年法诀计算失败（跳过）');
        liunian = undefined;
      }

      dadingResult = {
        pillars,
        gender,
        core,
        duanjue: matchDuanjue(core, pillars),
        nine: nineDomains(core, pillars, gender),
        yongji: yongJi(shenWx),
        arch: fourPalaceArch(core, pillars),
        luck: bigLuck(core, pillars, gender),
        flow: flowYears(core, pillars, gender, 84, birthDate.getFullYear()),
        fullLife: fullLife({
          nianGz: pillars.year, yueGz: pillars.month, riGz: pillars.day, shiGz: pillars.hour,
          birthYear: birthDate.getFullYear(), years: 80, gender,
          shenshaFull,
        }),
        huntian,
        kinship: analyzeDadingKinship(huntian.gongGua, huntian.gongWx, gender),
        shaozi,
        tieban,
        liunian,
        calcSteps,
      };
    } else {
      dadingError = "八字四柱缺失，无法排大定盘";
    }
  } catch (err) {
    dadingError = err instanceof Error ? err.message : String(err);
    logger.warn("runner:dading", "大定神数引擎调用失败，已跳过：", err);
  }
  perfEnd("[perf] 大定神数");

  return { dadingResult, dadingError, timing: performance.now() - start };
}

// 避免未使用告警：混天图深度推演函数在面板按需调用
void htSixYao; void htDeduce; void htShouMing;
