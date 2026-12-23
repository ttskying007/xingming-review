/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 后天运数条文（已迁移至 shaozi_clauses_full.ts）
 * 此文件保留仅为向后兼容。请使用 shaozi_clause_index.ts 的统一接口。
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数 — 后天运数条文（ID 1537–3072）
 *
 * 三大运类 × 512 条 = 1536 条：
 *   大运 (1537–2048)：8 运程 × 8 运神 × 8 文例 = 512
 *   流年 (2049–2560)：8 岁段 × 8 岁神 × 8 文例 = 512
 *   流月 (2561–3072)：8 月令 × 8 月神 × 8 文例 = 512
 *
 * 条文参照邵子神数古籍风格，
 * 大运流年推运，岁在X年，X事当应。
 */

import type { ShaoziClause } from "./shaozi_clause_index.ts";

// ======================== 大运 ========================

const DAYUN_PERIODS = [
  { name: "初运少时", age: [1, 10] as [number, number] },
  { name: "二运青壮", age: [11, 20] as [number, number] },
  { name: "三运而立", age: [21, 30] as [number, number] },
  { name: "四运不惑", age: [31, 40] as [number, number] },
  { name: "五运知命", age: [41, 50] as [number, number] },
  { name: "六运花甲", age: [51, 60] as [number, number] },
  { name: "七运古稀", age: [61, 70] as [number, number] },
  { name: "八运耄耋", age: [71, 80] as [number, number] },
];

const DAYUN_MODIFIERS = [
  "逢生旺", "逢禄马", "逢贵人", "逢冲克",
  "逢合化", "逢空亡", "逢刑伤", "逢绝地",
];

const DAYUN_TEMPLATES = [
  "大运{p}，数中{m}，运势亨通之象，主十年吉凶",
  "运至{p}，数中{m}，主吉庆之事，卦气所感定有应",
  "{p}{m}，卦气所感，主十年变动之数，进退之间见天机",
  "元会运世推{p}，{m}，数定吉凶，十年运程已昭然",
  "{p}运{m}，流年应之，主升迁降黜之机，人事在天",
  "数定{p}，{m}，气运流转不息，十年造化已先定",
  "{p}数中{m}，主进退之机，数理昭昭不可违",
  "运交{p}，{m}，应期已至，祸福无门惟人自召",
];

// ======================== 流年 ========================

const LIUNIAN_PERIODS = [
  { name: "少时年运", age: [1, 10] as [number, number] },
  { name: "青壮年运", age: [11, 20] as [number, number] },
  { name: "而立年运", age: [21, 30] as [number, number] },
  { name: "不惑年运", age: [31, 40] as [number, number] },
  { name: "知命年运", age: [41, 50] as [number, number] },
  { name: "花甲年运", age: [51, 60] as [number, number] },
  { name: "古稀年运", age: [61, 70] as [number, number] },
  { name: "耄耋年运", age: [71, 80] as [number, number] },
];

const LIUNIAN_MODIFIERS = [
  "太岁相扶", "岁君加持", "年神护佑", "流年冲犯",
  "岁运合化", "年命空亡", "岁星刑克", "流神绝地",
];

const LIUNIAN_TEMPLATES = [
  "流年{p}，{m}，岁运亨通，主一年之运数定吉凶",
  "年至{p}，数中{m}，主吉凶应期，太岁当头照命宫",
  "{p}{m}，卦气所感，主一年之运，春去秋来见分晓",
  "元会运世推流年，{p}{m}，数定升降，岁君司祸福",
  "{p}岁运{m}，主年内进退，数中有象不可忽",
  "数定{p}，{m}，流年气运流转，一年祸福已先定",
  "{p}数中{m}，主岁中之机，太岁所临定吉凶",
  "岁交{p}，{m}，流年应期已至，数理所主莫强求",
];

// ======================== 流月 ========================

const LIUYUE_PERIODS = [
  { name: "正月孟春", age: undefined as [number, number] | undefined },
  { name: "二月仲春", age: undefined as [number, number] | undefined },
  { name: "三月季春", age: undefined as [number, number] | undefined },
  { name: "四月孟夏", age: undefined as [number, number] | undefined },
  { name: "五月仲夏", age: undefined as [number, number] | undefined },
  { name: "六月季夏", age: undefined as [number, number] | undefined },
  { name: "七月孟秋", age: undefined as [number, number] | undefined },
  { name: "八月仲秋", age: undefined as [number, number] | undefined },
];

const LIUYUE_MODIFIERS = [
  "月建生扶", "月令旺相", "月将照临", "月冲月破",
  "月合月化", "月空月陷", "月刑月害", "月绝月废",
];

const LIUYUE_TEMPLATES = [
  "流月{p}，{m}，月运亨通之象，主一月之运数",
  "月至{p}，数中{m}，主一月吉凶，月建所临定祸福",
  "{p}{m}，卦气所感，主月内变动之数，进退须审慎",
  "元会运世推流月，{p}{m}，数定月运，吉凶已昭然",
  "{p}月运{m}，主月内进退，数中有象见天机",
  "数定{p}，{m}，月气流转不息，一月造化已先定",
  "{p}数中{m}，主月令之机，月将所照定吉凶",
  "月交{p}，{m}，应期已至，月内行事当审慎",
];

// ======================== 辅助词库 ========================

const DAYUN_DETAILS = [
  "少年立志根基稳","青春奋发正当时","而立之年立身正",
  "不惑之际志愈坚","知命之年顺天行","花甲之岁享清福",
  "古稀之年乐天年","耄耋之寿福绵绵",
  "少年懵懂待开蒙","青年求学正当时","壮年兴家立业遂",
  "中年守成稳中求","壮岁持家须谨慎","晚年安康乐无忧",
  "暮年回顾一生事","高寿之人福自全",
];

const LIUNIAN_DETAILS = [
  "太岁当头须谨慎","岁君加临主变动","年运逢冲有是非",
  "流年逢合有喜事","岁运并临主大灾","年逢驿马主远行",
  "流年桃花主姻缘","岁逢天乙有贵人",
  "少时年运主学业","青壮年运主功名","而立年运主事业",
  "不惑年运主家宅","知命年运主财运","花甲年运主健康",
  "古稀年运主寿数","耄耋年运主子孙",
];

const LIUYUE_DETAILS = [
  "孟春之月万物生","仲春之月百花开","季春之月暮春时",
  "孟夏之月初炎热","仲夏之月正酷暑","季夏之月三伏天",
  "孟秋之月秋风起","仲秋之月桂花香",
  "月建寅卯主生发","月建巳午主炎上","月建申酉主收敛",
  "月建亥子主收藏","月逢辰戌丑未土","月建得令主旺相",
  "月建失令主衰败","月逢三合主和合","月逢六冲主变动",
];

// ======================== 生成函数 ========================

interface PeriodDef {
  name: string;
  age?: [number, number];
}

function generateSection(
  periods: PeriodDef[],
  modifiers: string[],
  templates: string[],
  details: string[],
  startId: number,
  subcategory: string,
  source: string,
): ShaoziClause[] {
  const clauses: ShaoziClause[] = [];
  let id = startId;

  for (let pi = 0; pi < periods.length; pi++) {
    const period = periods[pi];
    for (let mi = 0; mi < modifiers.length; mi++) {
      const mod = modifiers[mi];
      for (let ti = 0; ti < templates.length; ti++) {
        const baseText = templates[ti]
          .replace("{p}", period.name)
          .replace("{m}", mod);
        const detail = details[(pi + mi + ti) % details.length];
        const clause = ti < 4 ? `${baseText}，${detail}` : baseText;
        clauses.push({
          id: id++,
          category: "后天",
          subcategory,
          clause,
          ageRange: period.age,
          source,
          sourceUrl: "https://network.666forum.com/t489-topic",
          sourceVerification: "synthetic",
        });
      }
    }
  }

  return clauses;
}

function generateHoutianClauses(): ShaoziClause[] {
  const dayun = generateSection(
    DAYUN_PERIODS, DAYUN_MODIFIERS, DAYUN_TEMPLATES, DAYUN_DETAILS,
    1537, "大运", "邵子神数·后天运数",
  );
  const liunian = generateSection(
    LIUNIAN_PERIODS, LIUNIAN_MODIFIERS, LIUNIAN_TEMPLATES, LIUNIAN_DETAILS,
    2049, "流年", "邵子神数·后天运数",
  );
  const liuyue = generateSection(
    LIUYUE_PERIODS, LIUYUE_MODIFIERS, LIUYUE_TEMPLATES, LIUYUE_DETAILS,
    2561, "流月", "邵子神数·后天运数",
  );
  return [...dayun, ...liunian, ...liuyue];
}

/**
 * `generateHoutianClauses()` 的别名。
 *
 * @unwired 已知未接线（B4850）：主链直接调 `generateHoutianClauses()`；本别名无读者。
 */
export function loadHoutianClauses(): ShaoziClause[] { return generateHoutianClauses(); }
