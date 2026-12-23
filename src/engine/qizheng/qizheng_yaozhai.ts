/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余·要着诸星补全（B278，唐符/国印/天马/地驿/天嗣/岁殿/岁驾）
 *
 * 权威原文（《星学大成》卷二·诸星起例，docs/gj/txt/xingxue_dacheng.txt 已 grep 验证）：
 * 1) 唐符/国印（@9535「唐符禄前八位是国印禄前九位是【二星守照身命为奇】」）
 *    ——禄=年干禄位（甲禄寅…），顺数：禄前八位唐符（甲→戌）、九位国印（甲→亥）。
 * 2) 天马地驿（@14856「论天马地驿其法以驿马宫天元禄主为是：申子辰马居寅则遁甲禄在寅
 *    甲以火为天元禄故火为天马甲木为地驿也；寅午戌马居申遁庚禄在申庚以水为天元禄则水
 *    为天马庚金为地驿；己酉丑马居亥遁壬禄在亥壬以计为天元禄则计为天马壬水为地驿；
 *    亥卯未马在巳遁丙戊禄在己丙以木为天元禄戊以土为天元禄则木土为天马丙火戊土为地驿」）
 *    ——三合马宫起五虎遁至年干得遁干；天马=遁干之十干禄星（甲火/庚水/壬计/丙木/戊土，
 *    与 qizheng_bianyao GAN_LU_STAR 同源自证：「壬以计为天元禄」）；地驿=遁干本星
 *    （甲木/庚金/壬水/丙火/戊土）。
 * 3) 天嗣（@8439「论天嗣甲月乙水丙炁余丁计戊罗己火居庚孛辛木壬金宿癸人见土是天嗣」
 *    +「欲推天嗣者即其变曜中化贵者是也」——与变曜化贵互证同源）。
 * 4) 岁殿（@8708「论岁殿只看他命天元干神宫主是。且如丙辰生人从辰上起甲数至午见丙便是
 *    岁殿也余仿此」——年支宫起甲顺数十干至年干所在宫=岁殿宫；丙辰→辰起甲巳乙午丙→午宫）。
 * 5) 岁驾（@8740「论岁驾只看他命支神宫主是也。若是子年生子宫便是驾」——年支本宫）。
 *
 * defer 注记（B278 甄别不入；B282 更新）：
 * - 天厨：歌诀「甲乙巳午丙在子丁戊己午己申储庚落寅中辛寻午壬厨居酉癸居猪」第二句文字
 *   存讹（丁戊己午己申储不成表），指南食神禄说（甲食丙禄巳）与歌表有分歧，双解无法合校
 *   →不实装（B265 双本同讹校勘律）。
 * - 天经/地纬：《星学大成·步天经序》（@115999）「二十八宿天经也金木水火土五星也四余乃
 *   地纬也」——方法论术语（宫主度主之辨），非可安星曜→不实装。
 * - 职元/局主：@158755「一説身宫宫主为职元」仅为注解一说；限路吉凶语境反复引用
 *  「职元局主居上乃是卿相之格」而无正例起例明文→defer。
 * - 斗标/注受/玉堂：无起例明文→defer。
 * - 卦气（B282 实装）：@15271「定卦气：卦气者六十花甲俱纳于八卦之中也。如甲壬生人卦气
 *   在干乙癸生人卦气在坤六庚生人卦气在震六辛生人卦气在巽六丙生人卦气在艮六丁生人
 *   卦气在兊六戊生人卦气在坎六己生人卦气在离。凢星盘身命官福坐于卦气之上无不富贵
 *   是卦气耶律之最重者」——十干纳甲归卦；宫位取八卦正位（坎子离午震卯兑酉+
 *   乾戌亥坤未申艮丑寅巽辰巳），原文互证 @141383「如戊子生人卦气在子月临」（戊→坎→子）。
 */

import { GAN_LU_STAR } from "./qizheng_bianyao.ts";

/** 十干禄位（甲禄寅…癸禄子，禄前起数用） */
export const LU_POSITION: Record<string, string> = {
  "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳",
  "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子",
};

const ZHI_SEQ = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;

/**
 * 卦气（B282：《星学大成》@15271 定卦气）——十干纳甲归卦：
 * 甲壬→乾、乙癸→坤、丙→艮、丁→兑、戊→坎、己→离、庚→震、辛→巽
 * （与纳甲歌乾纳甲壬、坤纳乙癸、艮丙、兑丁、坎戊、离己、震庚、巽辛完全一致，同源自证）。
 * 卦气宫=八卦正位：乾戌亥、坤未申、艮丑寅、巽辰巳、坎子、离午、震卯、兑酉。
 */
export const GUAGQI_GUA: Record<string, string> = {
  "甲": "乾", "壬": "乾",
  "乙": "坤", "癸": "坤",
  "丙": "艮", "丁": "兑", "戊": "坎", "己": "离", "庚": "震", "辛": "巽",
};

export const GUA_ZHENGLI_PALACES: Record<string, string[]> = {
  "乾": ["戌", "亥"], "坤": ["未", "申"], "艮": ["丑", "寅"], "巽": ["辰", "巳"],
  "坎": ["子"], "离": ["午"], "震": ["卯"], "兑": ["酉"],
};

/** 十干卦气正位宫（戊→子原文互证；全表互斥无重、并集十二支无漏） */
export function getGuagiPalaces(yearGan: string): string[] {
  return GUA_ZHENGLI_PALACES[GUAGQI_GUA[yearGan] ?? ""] ?? [];
}

/** 判定某支宫是否为年干卦气位（身命官福坐之主贵：「无不富贵」） */
export function isGuagiPalace(yearGan: string, palaceZhi: string): boolean {
  return getGuagiPalaces(yearGan).includes(palaceZhi);
}

/** 三合局马宫（申子辰马在寅、寅午戌马在申、巳酉丑马在亥、亥卯未马在巳） */
export const MA_GONG: Record<string, string> = {
  "申": "寅", "子": "寅", "辰": "寅",
  "寅": "申", "午": "申", "戌": "申",
  "巳": "亥", "酉": "亥", "丑": "亥",
  "亥": "巳", "卯": "巳", "未": "巳",
};

/** 马宫遁干：禄位恰在马宫之干（原文例「申子辰马居寅则遁甲禄在寅」——甲禄在寅故遁甲；
 *  丙戊同禄巳，亥卯未系双干并行） */
export function getMaGongDunGan(_yearGan: string, yearZhi: string): string[] {
  const ma = MA_GONG[yearZhi] ?? "";
  const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
  return GANS.filter((g) => LU_POSITION[g] === ma);
}

export interface YaoZhaiEntry {
  label: string;
  star: string;        // 化神之星（天马/地驿/天嗣）；唐符国印为宫支
  palace?: string;     // 相关宫支
  note?: string;       // 原文摘句
}

export interface QizhengYaoZhaiTable {
  yearGan: string;
  yearZhi: string;
  items: YaoZhaiEntry[];
  /** 岁殿宫/岁驾宫（支） */
  suiDianGong?: string;
  suiJiaGong?: string;
  sourceText: string;
}

/**
 * 一步式：本命盘年干支 → 唐符/国印/天马/地驿/天嗣 + 岁殿/岁驾宫位
 */
export function getQizhengYaoZhai(yearGan: string, yearZhi: string): QizhengYaoZhaiTable {
  const items: YaoZhaiEntry[] = [];
  // 唐符（禄前八位）/国印（禄前九位）
  // B3967：年干缺表 ⇒ **不落唐符/国印**（旧写法兜「寅」会让禄位整体错位，星与宫全按寅推）
  const luPos = LU_POSITION[yearGan] ?? '';
  if (luPos) {
    const li = ZHI_SEQ.indexOf(luPos as (typeof ZHI_SEQ)[number]);
    const tangfu = ZHI_SEQ[(li + 8) % 12];
    const guoyin = ZHI_SEQ[(li + 9) % 12];
    items.push({ label: "唐符", star: tangfu, palace: tangfu, note: "唐符禄前八位是，二星守照身命为奇" });
    items.push({ label: "国印", star: guoyin, palace: guoyin, note: "国印禄前九位是，二星守照身命为奇" });
  } else {
    items.push({
      label: "唐符/国印",
      star: "未判定",
      note: `年干「${yearGan}」不在十干禄位表内，唐符/国印不作判定`,
    });
  }
  // 天马/地驿（马宫遁干化禄主）：遁干=禄位恰在马宫之干（申子辰→甲/寅午戌→庚/
  //  巳酉丑→壬/亥卯未→丙戊双干）；天马=遁干之十干禄星（GAN_LU_STAR 同源自证
  //  「壬以计为天元禄」）；地驿=遁干本星。原文例四组全验证
  const dunGans = getMaGongDunGan(yearGan, yearZhi);
  const DIYI_GAN_STAR: Record<string, string> = {
    "甲": "木星", "乙": "木星", "丙": "火星", "丁": "火星", "戊": "土星",
    "己": "土星", "庚": "金星", "辛": "金星", "壬": "水星", "癸": "水星",
  };
  for (const dg of dunGans) {
    const tianma = GAN_LU_STAR[dg] ?? "未知";
    const diyis = DIYI_GAN_STAR[dg] ?? "未知";
    items.push({
      label: "天马", star: tianma, palace: MA_GONG[yearZhi],
      note: `驿马宫天元禄主：${yearZhi}年马居${MA_GONG[yearZhi] ?? "?"}遁${dg}禄在宫，${dg}以${tianma}为天元禄`,
    });
    items.push({
      label: "地驿", star: diyis, palace: MA_GONG[yearZhi],
      note: `遁干${dg}本星为地驿`,
    });
  }
  // 天嗣（十干表：甲月乙水丙气丁计戊罗己火庚孛辛木壬金癸土——即变曜化贵，互证同源）
  const TIANSHI_STAR: Record<string, string> = {
    "甲": "太阴", "乙": "水星", "丙": "紫气", "丁": "计都", "戊": "罗睺",
    "己": "火星", "庚": "月孛", "辛": "木星", "壬": "金星", "癸": "土星",
  };
  const tiansi = TIANSHI_STAR[yearGan] ?? "未知";
  items.push({ label: "天嗣", star: tiansi, note: "甲月乙水丙炁余…癸人见土是天嗣（即变曜中化贵）" });
  // 卦气（B282：十干纳甲归卦→八卦正位宫；原文互证例：戊→坎→子）
  const gua = GUAGQI_GUA[yearGan] ?? "未知";
  const guaqiPalaces = getGuagiPalaces(yearGan);
  if (guaqiPalaces.length) {
    items.push({
      label: "卦气", star: gua, palace: guaqiPalaces.join(""),
      note: `十干纳卦：${yearGan}生人卦气在${gua}（正位${guaqiPalaces.join("、")}）；身命官福坐之无不富贵`,
    });
  }
  // 岁殿宫（年支宫起甲顺数至年干）/岁驾宫（年支本宫）
  let suiDianGong: string | undefined;
  if (yearZhi) {
    const zi = ZHI_SEQ.indexOf(yearZhi as (typeof ZHI_SEQ)[number]);
    const ganSeq = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
    const gi = ganSeq.indexOf(yearGan);
    suiDianGong = ZHI_SEQ[(zi + gi) % 12]; // 自年支宫起甲，数至年干第 gi+1 位
  }
  return {
    yearGan,
    yearZhi,
    items,
    suiDianGong,
    suiJiaGong: yearZhi || undefined,
    sourceText: "《星学大成》卷二：唐符禄前八位是国印禄前九位是；天马地驿以驿马宫天元禄主为是；天嗣即其变曜中化贵者是也；岁殿从年支上起甲数至年干；岁驾只看支神宫主；定卦气：甲壬在干乙癸在坤六庚在震六辛在巽六丙在艮六丁在兊六戊在坎六己在离。",
  };
}
