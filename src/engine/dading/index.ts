/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数引擎汇总导出（本命大定 + 大运流年 + 断流年法诀 + 神煞 + 混天图）。
 * ⚠️ 两套大定数表严禁混用：
 *   体系① dading_tables.ts 的 DADING_60（六十甲子单值表）→ 本命大定数取数；
 *   体系② dading_liunian_tables.ts 的 DADING_LIUNIAN_SHU（8卦×干支480格）→ 流年/流月起数。
 */

export * from "./dading_engine.ts";
export * from "./dading_yuncheng.ts";
export * from "./dading_clauses.ts";
export * from "./dading_shensha.ts";
export * from "./liunian_formula.ts";
export * from "./dading_liunian_runner.ts"; // 体系②数理推流年编排（世爻/动爻自动化 + 按流年逐级推算）
export * from "./huntianfu.ts";
export * from "./dading_kinship.ts";

// 邵子神数（显式重导出；B3935 起源函数已改名 houTianGua，此处保留旧别名 szHouTian 供外部调用）
export {
  xianTian as szXianTian,
  tianMing as szTianMing,
  diMing as szDiMing,
  renMing as szRenMing,
  houTianGua as szHouTian,
  xingQing as szXingQing,
  zuYe as szZuYe,
  parentAgeFromZodiac as szParentAgeFromZodiac,
  type XiantianResult as SzXiantianResult,
  type RenmingResult as SzRenmingResult,
  type HoutianResult as SzHoutianResult,
  type XingqingResult as SzXingqingResult,
  type ZuyeResult as SzZuyeResult,
  type ParentAgeCandidate as SzParentAgeCandidate,
} from "./dading_shaozi.ts";

// 铁板神数（显式重导出；B3934 起源函数已改名 tiebanBenMingShu，此处保留旧别名 tbBenMingShu 供外部调用）
export {
  tieban as tbTieban,
  xianTianMing as tbXianTianMing,
  wuYinMing as tbWuYinMing,
  kaoKe as tbKaoKe,
  tiebanBenMingShu as tbBenMingShu,
  benMingTiaoWen as tbBenMingTiaoWen,
  houTianMing as tbHouTianMing,
  tianSiSheng as tbTianSiSheng,
  flowYearsTB as tbFlowYearsTB,
  type TiebanTableData as TbTiebanTableData,
  type TiebanResult as TbTiebanResult,
  type TiebanOptions as TbTiebanOptions,
} from "./dading_tieban.ts";
