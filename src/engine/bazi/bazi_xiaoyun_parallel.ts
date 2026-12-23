/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字小运与大运并行引擎（B3279）
 *
 * 语证锚（《三命通会》卷二·论小运，docs/gj/txt/sanming_tonghui.txt L357-358）：
 *   「夫大运司十年之休咎小运掌一嵗之灾祥是小运者补大运之不足而立名也。」（原文无句读，标点为引者所加）
 *   「今之谈命者只以大运为用，殊不知小运亦有紧关：大运虽吉，其小运不通，未可便言吉利；
 *    如大运虽凶，其小运却吉，未可便作凶推。此小运又名行年，不可不防。」
 *   「醉醒子以为男女小运皆由时生而行之，逆顺亦以年定，如阳命阳年甲子时生，堕地即行乙丑，
 *    二岁丙寅，一位一年，周而复始；阴命阳年逆行亦然。尝试用之屡验，亦要与大运及柱中用神
 *    日主较量吉凶。童限未交大运专用此法。行死絶煞旺之宫，必有危难。」
 * 语证锚（《三命通会》烛神经段 L349）：
 *   「若大运至吉乡，却遇逐年太嵗、小运到刑害之乡，亦主细累浮灾，但不为重害也。若大运行迍蹇
 *    凶祸之地，逐年太岁又见刑冲，小运不和冲击死絶，方主发祸。若小运与太嵗到生旺禄马贵人
 *    一切吉神，其年却有小庆。」
 *
 * 架构意义：旧实现（bazi_xiaoyun.ts）只覆盖童限（1 岁至起运前），本模块补足「小运与
 * 大运并行逐年」——一生每年皆有独立小运（时柱起、阳男阴女顺行、阴男阳女逆行、一位一年），
 * 与大运、太岁三方较量吉凶。
 *
 * 诚实化：纯注记不改评分（与 B2626/B2655 政策一致——赋文段无逐字权重依据，不臆造）。
 *
 * B3303 装机：吉会/凶会（《三命通会》「吉会凶会」段，docs/gj/txt/sanming_tonghui.txt L1911）：
 *   「窃详吉会凶会：如命喜财官印食禄马贵人，値大小运、歳君俱合会，决主大发富贵，谓之吉会；
 *    如命忌七煞、伤官、羊刃、亡劫，而大小运、流年俱合会，决主大发凶祸，谓之凶会。
 *    非专指三合会起一物言也。」（语料 OCR：句首作「吉防防防」、末句「防神」以形近辨读为
 *    「吉会凶会」「凶神」；标点为引者所加）
 *   口径：「俱合会」取**大运/小运/流年三支各出一支构成完整三合局或三会局**（原文
 *   明言「三合会起一物」），局气五行属命喜/命忌（取 `analyzeYongShen` 正用神与忌神）
 *   则判吉会/凶会；不属两者不注。六合/五合等「非专指三合」的其余形态登记未装。
 */

import {
  type BaziChart,
  get60Ganzhi,
  findGanzhiIndex,
  getTwelveChangsheng,
} from "./bazi_engine.ts";
import { getElement, generates, overcomes } from "./bazi_wuxing_utils.ts";
import { CLASH_MAP } from "../constants.ts";
import { LIU_HE } from "../constants.ts";

/** 小运并行注记 */
export interface XiaoyunParallelTag {
  /** 虚岁 */
  age: number;
  /** 小运干支 */
  xiaoyunGanzhi: string;
  /** 注记文本 */
  text: string;
}

/**
 * 计算指定虚岁的小运干支（三命通会·论小运：时柱起，阳男阴女顺行/阴男阳女逆行，一位一年）。
 * 与 bazi_xiaoyun.ts 童限序列同式，但不受起运年龄上限约束——一生每年皆有小运。
 */
export function xiaoyunGanzhiAtAge(chart: BaziChart, age: number): string {
  const hourIdx = findGanzhiIndex(chart.hour.ganzhi);
  const shift = chart.luckDirection === "顺" ? age : -age;
  return get60Ganzhi((hourIdx + shift + 60 * 10) % 60);
}

/** 日主死绝之位（论小运「行死绝煞旺之宫，必有危难」——取衰病墓绝四字从严，不含长生旺相） */
const SI_JUE_SET = new Set(["衰", "病", "死", "墓", "绝"]);

/** B3303：三合局 / 三会局（「合会」取三支成局，见《三命通会》吉会凶会段「三合会起一物」） */
const SANHE_JU: Array<{ name: string; branches: string[]; element: string }> = [
  { name: '申子辰水局', branches: ['申', '子', '辰'], element: '水' },
  { name: '亥卯未木局', branches: ['亥', '卯', '未'], element: '木' },
  { name: '寅午戌火局', branches: ['寅', '午', '戌'], element: '火' },
  { name: '巳酉丑金局', branches: ['巳', '酉', '丑'], element: '金' },
];
const SANHUI_JU: Array<{ name: string; branches: string[]; element: string }> = [
  { name: '寅卯辰东方木会', branches: ['寅', '卯', '辰'], element: '木' },
  { name: '巳午未南方火会', branches: ['巳', '午', '未'], element: '火' },
  { name: '申酉戌西方金会', branches: ['申', '酉', '戌'], element: '金' },
  { name: '亥子丑北方水会', branches: ['亥', '子', '丑'], element: '水' },
];

/** 命喜/命忌五行（外部传入——题注所说「命喜/命忌」，生产链取 `analyzeYongShen` 正用神与忌神） */
export interface XiJiElementPair {
  xi: string[];
  ji: string[];
}

/** 吉会/凶会命中（三柱成局摘要 + 注记） */
export interface JihuiXionghuiHit {
  kind: "吉会" | "凶会";
  /** 成局名（如「申子辰水局」） */
  ju: string;
  /** 局五行 */
  element: string;
  /** 大运/小运/流年三支 */
  branches: [string, string, string];
  text: string;
}

/** 三支是否恰好构成完整三合局或三会局（三支须各不相同且全集命中） */
function detectMovingJu(branches: [string, string, string]): { name: string; element: string } | null {
  const set = new Set(branches);
  if (set.size < 3) return null;
  for (const ju of [...SANHE_JU, ...SANHUI_JU]) {
    if (ju.branches.every((b) => set.has(b))) return { name: ju.name, element: ju.element };
  }
  return null;
}

/**
 * B3303：吉会/凶会判定——《三命通会》「吉会凶会」段（L1911）：
 * 「如命喜财官印食禄马贵人，値大小运、歳君俱合会，决主大发富贵，谓之吉会；如命忌七煞、
 *  伤官、羊刃、亡劫，而大小运、流年俱合会，决主大发凶祸，谓之凶会。非专指三合会起一物言也。」
 *
 * 判据（简化实装，登记见台账六九七条）：
 *  ①「俱合会」= 大运支、小运支、流年支三支**各出一支**构成完整三合局/三会局（三支互异）；
 *  ②局五行属命喜（`xi`）→ 吉会；属命忌（`ji`）→ 凶会；两不属于则不注（不臆断）。
 *  ③命喜/命忌缺省（无 scoring 或旺衰中和喜忌为空）时不判——不用「财官印食」通用名单滥报。
 * 纯注记：不改评分；起运前无大运不判（原文限定「大小运、歳君俱合会」）。
 */
export function analyzeJihuiXionghui(
  chart: BaziChart,
  dayunGanzhi: string | null,
  xiaoyunGanzhi: string,
  liunianGanzhi: string,
  xiJi?: XiJiElementPair | null,
): JihuiXionghuiHit[] {
  const hits: JihuiXionghuiHit[] = [];
  if (!xiJi || (xiJi.xi.length === 0 && xiJi.ji.length === 0)) return hits;
  if (!dayunGanzhi || dayunGanzhi.length < 2) return hits;
  if (!xiaoyunGanzhi || xiaoyunGanzhi.length < 2) return hits;
  if (!liunianGanzhi || liunianGanzhi.length < 2) return hits;

  const branches: [string, string, string] = [dayunGanzhi[1], xiaoyunGanzhi[1], liunianGanzhi[1]];
  const ju = detectMovingJu(branches);
  if (!ju) return hits;

  const detail = `大运${dayunGanzhi}、小运${xiaoyunGanzhi}、流年${liunianGanzhi}三支会${ju.name}`;
  if (xiJi.xi.includes(ju.element)) {
    hits.push({
      kind: "吉会", ju: ju.name, element: ju.element, branches,
      text: `${detail}（局气${ju.element}为命喜），大小运岁君俱合会，决主大发富贵（《三命通会》吉会凶会：如命喜财官印食禄马贵人，値大小运岁君俱合会，决主大发富贵，谓之吉会）`,
    });
  } else if (xiJi.ji.includes(ju.element)) {
    hits.push({
      kind: "凶会", ju: ju.name, element: ju.element, branches,
      text: `${detail}（局气${ju.element}为命忌），大小运流年俱合会，决主大发凶祸（《三命通会》吉会凶会：如命忌七煞伤官羊刃亡劫，而大小运流年俱合会，决主大发凶祸，谓之凶会）`,
    });
  }
  return hits;
}

/**
 * 小运与大运/太岁并行较量注记（B3279）。
 *
 * @param chart 八字命盘
 * @param age 虚岁（小运位次）
 * @param dayunGanzhi 所在大运干支（起运前传 null/空——纯流年×小运较量）
 * @param liunianGanzhi 流年干支
 * @returns 注记列表（无命中返回空数组）
 */
export function analyzeXiaoyunParallel(
  chart: BaziChart,
  age: number,
  dayunGanzhi: string | null,
  liunianGanzhi: string,
  xiJi?: XiJiElementPair | null,
): XiaoyunParallelTag[] {
  const tags: XiaoyunParallelTag[] = [];
  if (!liunianGanzhi || liunianGanzhi.length < 2) return tags;
  const xyGanzhi = xiaoyunGanzhiAtAge(chart, age);
  const xyGan = xyGanzhi[0];
  const xyZhi = xyGanzhi[1];
  const lnGan = liunianGanzhi[0];
  const lnZhi = liunianGanzhi[1];
  const xyEl = getElement(xyGan);
  const lnEl = getElement(lnGan);

  // ── 一、小运×太岁生旺和合 → 其年却有小庆（L349 末句） ──
  const ganHarmony =
    xyEl === lnEl || generates(xyEl, lnEl) || generates(lnEl, xyEl);
  const zhiHarmony = xyZhi === lnZhi || LIU_HE[xyZhi] === lnZhi;
  const harmony = ganHarmony && zhiHarmony;

  // ── 二、天克地冲（干相克+支相冲）→ 细累浮灾；大运亦逢冲且小运临死绝 → 发祸 ──
  const ganKe = overcomes(xyEl, lnEl) || overcomes(lnEl, xyEl);
  const zhiChong = CLASH_MAP[xyZhi] === lnZhi;
  const tianKeDiChong = ganKe && zhiChong;

  // ── 三、小运临日主死绝之宫 → 必有危难（L358 末句） ──
  const cs = getTwelveChangsheng(chart.day.gan, xyZhi);
  const siJue = SI_JUE_SET.has(cs);

  if (harmony) {
    tags.push({
      age,
      xiaoyunGanzhi: xyGanzhi,
      text: `小运${xyGanzhi}与太岁${liunianGanzhi}生旺和合，其年却有小庆（《三命通会》烛神经段：若小运与太嵗到生旺禄马贵人一切吉神，其年却有小庆）`,
    });
  }

  if (tianKeDiChong) {
    const dayunChong =
      !!dayunGanzhi && dayunGanzhi.length >= 2 &&
      (CLASH_MAP[dayunGanzhi[1]] === lnZhi || CLASH_MAP[dayunGanzhi[1]] === xyZhi);
    const heavy = dayunChong && siJue;
    tags.push({
      age,
      xiaoyunGanzhi: xyGanzhi,
      text: heavy
        ? `小运${xyGanzhi}与太岁${liunianGanzhi}天克地冲，且大运${dayunGanzhi}同逢刑冲、小运临日主${cs}地，主发祸，须严防（《三命通会》烛神经段：若大运行迍蹇凶祸之地，逐年太岁又见刑冲，小运不和冲击死絶，方主发祸）`
        : `小运${xyGanzhi}与太岁${liunianGanzhi}天克地冲，主细累浮灾，不为重害（《三命通会》烛神经段：若大运至吉乡，却遇逐年太嵗小运到刑害之乡，亦主细累浮灾，但不为重害也）`,
    });
  }

  // 死绝之宫：未命中天克地冲时独立注记（避免与上式重复堆叠）
  if (siJue && !tianKeDiChong) {
    tags.push({
      age,
      xiaoyunGanzhi: xyGanzhi,
      text: `小运${xyGanzhi}临日主${cs}地（死绝之宫），行运至此必有危难，须加防范（《三命通会》论小运：行死絶煞旺之宫，必有危难）`,
    });
  }

  // ── 四、吉会/凶会（B3303，L1911）：大运+小运+流年三柱俱见命喜/命忌 ──
  for (const jh of analyzeJihuiXionghui(chart, dayunGanzhi, xyGanzhi, liunianGanzhi, xiJi)) {
    tags.push({ age, xiaoyunGanzhi: xyGanzhi, text: jh.text });
  }

  return tags;
}
