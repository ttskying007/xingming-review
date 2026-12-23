/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B2648 紫微女命骨髓赋判定引擎（A 方向·古籍语证实装）
 *
 * 语证锚：《紫微斗数全书》卷三/卷四【女命骨髓赋第十】全篇 26 句
 * （docs/gj/txt/ziwei_quanshu_nvming_ruge.txt，B224 批次采集自古文岛《紫微斗数》原文页）。
 * 核心原文（逐句收录）：
 *   「府相之星女命躔，必当子贵与夫贤」「廉贞清白能相守，更有天同理亦然」
 *   「端正紫微太阳星，早遇贤夫性可凭」「太阳寅到午，遇吉终是福」
 *   「左辅天魁为福寿，左弼天相福相临」「禄存厚重多衣食，府相朝垣命必荣」
 *   「紫府巳亥相互辅，左右扶持福必生」「巨门天机为破荡」「天梁月曜女命贫」
 *   「擎羊火星为下贱」「文昌文曲福不全」「武曲之宿为寡宿」「破军一曜性难明」
 *   「贪狼内狠多淫佚」「七杀沉吟福不荣」「十干化禄最荣昌，女命逢之大吉昌」
 *   「更得禄存相凑合，旺夫益子受恩光」「火铃羊陀及巨门，天空地劫又相临」
 *   「贪狼七杀廉贞宿，武曲加临克害侵」「三方四正嫌逢杀，更在夫宫祸患深」
 *   「若是本宫无正曜，必主生离克害真」
 *
 * 诚实化说明：
 * - 判词为古籍原文语境（明代社会伦理），引擎只作「赋文注记」呈现，不改评分、
 *   不作现代价值观判断；modernNote 明示「古籍原文语境，仅供参考」。
 * - 「本宫」指女命命宫；「三方四正」按紫微标准三方四正（命宫+官禄+财帛+迁移）。
 * - 「十干化禄」= 生年干四化之禄星入命宫三方四正；「月曜」=太阴。
 * - 星曜庙陷不计（赋文无庙陷限定，诚实保持原文口径）。
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";

/** 女命骨髓赋单条判定 */
export interface NvmingGusuiHit {
  /** 赋文原句 */
  quote: string;
  /** 触发星曜 */
  stars: string[];
  /** 触发位置：命宫本宫 / 三方四正 / 化禄 / 禄存 */
  where: string;
  /** 判词方向：吉 / 凶 / 平（注记级） */
  verdict: "吉" | "凶";
  /** 古籍语境现代说明（含诚实化标注） */
  note: string;
}

export interface NvmingGusuiResult {
  hits: NvmingGusuiHit[];
  /** 命宫本宫主星（空=借对宫或无正曜） */
  mingStars: string[];
  /** 命宫无正曜（「若是本宫无正曜」条） */
  mingEmpty: boolean;
  /** 三方四正宫位名 */
  sanfangPalaces: string[];
}

const MODERN_NOTE = "古籍原文语境（明代伦理观），仅作赋文注记参考，非现代价值判断";

/** 命宫索引（本命盘固定宫序，palaces[i].name === "命宫"） */
function findPalace(chart: ZiweiChart, name: string) {
  return chart.palaces.find((p) => p.name === name);
}

function palaceAllStars(p: ZiweiPalace | undefined): string[] {
  if (!p) return [];
  return [...p.mainStars, ...p.auxStars, ...p.miscStars, ...p.shaStars];
}

/** 三方四正宫名：命宫 + 官禄（事业） + 财帛 + 迁移 */
const SANFANG = ["命宫", "官禄", "财帛", "迁移"];

export function analyzeNvmingGusui(chart: ZiweiChart): NvmingGusuiResult {
  const hits: NvmingGusuiHit[] = [];
  const ming = findPalace(chart, "命宫");
  const mingStars = ming ? (ming.mainStars ?? []) : [];
  const mingEmpty = mingStars.length === 0;
  const sanfangPalaces = SANFANG;

  // 三方四正四宫星曜并集
  const sanfangStars = new Set<string>();
  const sanfangPalaceObjs = SANFANG.map((n) => findPalace(chart, n)).filter((p): p is ZiweiPalace => !!p);
  for (const p of sanfangPalaceObjs) for (const s of palaceAllStars(p)) sanfangStars.add(s);
  const has = (...stars: string[]) => stars.some((s) => sanfangStars.has(s));

  // —— 吉判 ——
  if (has("天府", "天相")) hits.push({ quote: "府相之星女命躔，必当子贵与夫贤", stars: ["天府", "天相"].filter((s) => sanfangStars.has(s)), where: "三方四正", verdict: "吉", note: `府相朝垣，主子贵夫贤（${MODERN_NOTE}）` });
  if (has("廉贞")) hits.push({ quote: "廉贞清白能相守", stars: ["廉贞"], where: "三方四正", verdict: "吉", note: `廉贞清白能相守（${MODERN_NOTE}）` });
  if (has("天同")) hits.push({ quote: "更有天同理亦然", stars: ["天同"], where: "三方四正", verdict: "吉", note: `天同福星同主清白（${MODERN_NOTE}）` });
  if (has("紫微", "太阳")) {
    const st = ["紫微", "太阳"].filter((s) => sanfangStars.has(s));
    // 太阳寅到午（寅卯辰巳午宫）加吉终福
    const sunPalace = sanfangPalaceObjs.find((p) => palaceAllStars(p).includes("太阳"));
    const inYinWu = sunPalace && ["寅", "卯", "辰", "巳", "午"].includes(sunPalace.dizhi);
    hits.push({
      quote: inYinWu ? "端正紫微太阳星，早遇贤夫性可凭；太阳寅到午，遇吉终是福" : "端正紫微太阳星，早遇贤夫性可凭",
      stars: st, where: "三方四正", verdict: "吉",
      note: inYinWu ? `太阳居寅午宫位（${sunPalace?.dizhi}），遇吉终是福（${MODERN_NOTE}）` : `早遇贤夫（${MODERN_NOTE}）`,
    });
  }
  if (has("左辅", "天魁")) hits.push({ quote: "左辅天魁为福寿", stars: ["左辅", "天魁"].filter((s) => sanfangStars.has(s)), where: "三方四正", verdict: "吉", note: `辅魁福寿（${MODERN_NOTE}）` });
  if (has("左弼", "天相")) hits.push({ quote: "左弼天相福相临", stars: ["左弼", "天相"].filter((s) => sanfangStars.has(s)), where: "三方四正", verdict: "吉", note: `弼相福临（${MODERN_NOTE}）` });
  if (has("禄存")) hits.push({ quote: "禄存厚重多衣食", stars: ["禄存"], where: "三方四正", verdict: "吉", note: `禄存厚重衣食丰足（${MODERN_NOTE}）` });
  if (has("天府", "天相") && mingStars.some((s) => ["天府", "天相"].includes(s))) {
    hits.push({ quote: "府相朝垣命必荣", stars: ["天府", "天相"], where: "命宫本宫", verdict: "吉", note: `府相正照命垣必荣（${MODERN_NOTE}）` });
  }
  // 紫府巳亥相互辅：紫微/天府在巳或亥
  const zfPalace = sanfangPalaceObjs.find((p) => {
    const st = palaceAllStars(p);
    return ["巳", "亥"].includes(p.dizhi) && st.some((s) => ["紫微", "天府"].includes(s));
  });
  if (zfPalace && has("左辅", "右弼")) {
    hits.push({ quote: "紫府巳亥相互辅，左右扶持福必生", stars: ["紫微", "天府", "左辅", "右弼"], where: `三方四正（${zfPalace.dizhi}宫）`, verdict: "吉", note: `紫府巳亥得左右扶持福生（${MODERN_NOTE}）` });
  }
  // 十干化禄入命宫三方四正
  const luStar = chart.sihua?.lu;
  if (luStar && sanfangStars.has(luStar)) {
    hits.push({ quote: "十干化禄最荣昌，女命逢之大吉昌", stars: [luStar], where: `三方四正（生年化禄）`, verdict: "吉", note: `生年干化禄（${luStar}）入三方四正大吉昌（${MODERN_NOTE}）` });
    if (sanfangStars.has("禄存")) {
      hits.push({ quote: "更得禄存相凑合，旺夫益子受恩光", stars: [luStar, "禄存"], where: "三方四正（化禄+禄存）", verdict: "吉", note: `化禄禄存相凑旺夫益子（${MODERN_NOTE}）` });
    }
  }

  // —— 凶判 ——
  if (has("巨门", "天机")) hits.push({ quote: "巨门天机为破荡", stars: ["巨门", "天机"].filter((s) => sanfangStars.has(s)), where: "三方四正", verdict: "凶", note: `机巨破荡（${MODERN_NOTE}）` });
  if (has("天梁", "太阴")) hits.push({ quote: "天梁月曜女命贫", stars: ["天梁", "太阴"].filter((s) => sanfangStars.has(s)), where: "三方四正", verdict: "凶", note: `梁月女命贫（月曜=太阴，${MODERN_NOTE}）` });
  if (has("擎羊", "火星")) hits.push({ quote: "擎羊火星为下贱", stars: ["擎羊", "火星"].filter((s) => sanfangStars.has(s)), where: "三方四正", verdict: "凶", note: `羊火下贱（${MODERN_NOTE}）` });
  if (has("文昌", "文曲")) hits.push({ quote: "文昌文曲福不全", stars: ["文昌", "文曲"].filter((s) => sanfangStars.has(s)), where: "三方四正", verdict: "凶", note: `昌曲福不全（${MODERN_NOTE}）` });
  if (has("武曲")) hits.push({ quote: "武曲之宿为寡宿", stars: ["武曲"], where: "三方四正", verdict: "凶", note: `武曲寡宿（${MODERN_NOTE}）` });
  if (has("破军")) hits.push({ quote: "破军一曜性难明", stars: ["破军"], where: "三方四正", verdict: "凶", note: `破军性难明（${MODERN_NOTE}）` });
  if (has("贪狼")) hits.push({ quote: "贪狼内狠多淫佚", stars: ["贪狼"], where: "三方四正", verdict: "凶", note: `贪狼内狠（${MODERN_NOTE}）` });
  if (has("七杀")) hits.push({ quote: "七杀沉吟福不荣", stars: ["七杀"], where: "三方四正", verdict: "凶", note: `七杀福不荣（${MODERN_NOTE}）` });
  // 火铃羊陀+空劫+主星群凶叠加
  const xiongGroup = ["火星", "铃星", "擎羊", "陀罗", "巨门", "天空", "地劫", "贪狼", "七杀", "廉贞", "武曲"].filter((s) => sanfangStars.has(s));
  if (xiongGroup.filter((s) => ["火星", "铃星", "擎羊", "陀罗", "天空", "地劫"].includes(s)).length >= 2 && xiongGroup.filter((s) => ["巨门", "贪狼", "七杀", "廉贞", "武曲"].includes(s)).length >= 1) {
    hits.push({ quote: "火铃羊陀及巨门，天空地劫又相临；贪狼七杀廉贞宿，武曲加临克害侵", stars: xiongGroup, where: "三方四正", verdict: "凶", note: `煞曜群集克害侵（${MODERN_NOTE}）` });
  }
  // 三方四正嫌逢杀+更在夫宫祸患深
  const shaInSanfang = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫", "七杀", "破军", "贪狼"].filter((s) => sanfangStars.has(s));
  const fuqi = findPalace(chart, "夫妻");
  const fuqiSha = fuqi ? ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫", "七杀", "破军", "贪狼"].filter((s) => palaceAllStars(fuqi).includes(s)) : [];
  if (shaInSanfang.length > 0 && fuqiSha.length > 0) {
    hits.push({ quote: "三方四正嫌逢杀，更在夫宫祸患深", stars: [...new Set([...shaInSanfang, ...fuqiSha])], where: "三方四正+夫妻宫", verdict: "凶", note: `三方逢杀且夫妻宫见煞（${fuqiSha.join("/")}），祸患深（${MODERN_NOTE}）` });
  }
  if (mingEmpty) {
    hits.push({ quote: "若是本宫无正曜，必主生离克害真", stars: [], where: "命宫本宫", verdict: "凶", note: `命宫无正曜（借对宫论，${MODERN_NOTE}）` });
  }

  // —— 入格诀后半四格（B2657：ziwei_quanshu_nvming_ruge.txt L20/24/27-29，独立格局章）——
  // ①对面朝斗格：「论对面朝斗格 子午宫逢禄存是也」——命宫在子/午且禄存坐命。
  if (ming && ["子", "午"].includes(ming.dizhi) && mingStars.includes("禄存")) {
    hits.push({ quote: "对面朝斗格：子午宫逢禄存是也", stars: ["禄存"], where: `命宫本宫（${ming.dizhi}）`, verdict: "吉", note: `禄存坐命子宫午宫，对面朝斗格（《女命入格诀》，${MODERN_NOTE}）` });
  }
  // ②兼文武格：「论兼文武格 文曲武曲在身命是也」——文曲+武曲同在命宫或身宫。
  const shen = findPalace(chart, "身宫") ?? chart.palaces[chart.shenGong];
  const mingStarsAll = palaceAllStars(ming);
  const shenStarsAll = palaceAllStars(shen);
  for (const [label, stars] of [["命宫", mingStarsAll], ["身宫", shenStarsAll]] as const) {
    if (stars.includes("文曲") && stars.includes("武曲")) {
      hits.push({ quote: "兼文武格：文曲武曲在身命是也", stars: ["文曲", "武曲"], where: label, verdict: "吉", note: `文曲武曲同守${label}，兼文武格（《女命入格诀》，${MODERN_NOTE}）` });
    }
  }
  // ③石中隐玉格：「命在子午逢巨门是也」+诗曰「更得三方科禄照，石中隐玉是丰隆」。
  if (ming && ["子", "午"].includes(ming.dizhi) && mingStars.includes("巨门")) {
    const keLuInSanfang = [chart.sihua?.ke, chart.sihua?.lu].filter((s): s is string => !!s && sanfangStars.has(s));
    hits.push({
      quote: "石中隐玉格：巨门子午二宫逢，身命逢之必贵荣",
      stars: ["巨门"], where: `命宫本宫（${ming.dizhi}）`, verdict: "吉",
      note: keLuInSanfang.length > 0
        ? `巨门坐子午命宫且三方见${keLuInSanfang.join("/")}（科禄照），石中隐玉是丰隆（《女命入格诀》诗曰，${MODERN_NOTE}）`
        : `巨门坐子午命宫，石中隐玉格（三方未见科禄照，格成而力减，《女命入格诀》，${MODERN_NOTE}）`,
    });
  }
  // ④火贵格：「贪狼遇火名为火贵格 三合照身命是也」——贪狼火星同宫且该宫在三方四正。
  const huoguiPalace = sanfangPalaceObjs.find((p) => {
    const st = palaceAllStars(p);
    return st.includes("贪狼") && st.includes("火星");
  });
  if (huoguiPalace) {
    hits.push({ quote: "贪狼遇火名为火贵格，三合照身命是也", stars: ["贪狼", "火星"], where: `三方四正（${huoguiPalace.dizhi}宫）`, verdict: "吉", note: `贪狼火星同宫于三方四正（${huoguiPalace.dizhi}），火贵格（《女命入格诀》，${MODERN_NOTE}）` });
  }

  // —— 身宫专论段（B2660：语证 ziwei_doushu_quanshu.txt L318/L824，女命骨髓赋姊妹句）——
  const shenStars = palaceAllStars(shen);
  // ①「紫微女命守身宫，天府尊星同到宫，更得吉星同主照，金冠封赠福滔滔」
  if (shenStars.includes("紫微")) {
    const hasTianfu = shenStars.includes("天府");
    const jiStars = ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].filter((s) => shenStars.includes(s));
    if (hasTianfu && jiStars.length > 0) {
      hits.push({ quote: "紫微女命守身宫，天府尊星同到宫，更得吉星同主照，金冠封赠福滔滔", stars: ["紫微", "天府", ...jiStars], where: "身宫本宫", verdict: "吉", note: `紫微天府守身宫得吉星（${jiStars.join("/")}）同主照，金冠封赠福滔滔（《全书》女命句，${MODERN_NOTE}）` });
    } else if (hasTianfu) {
      hits.push({ quote: "紫微女命守身宫，天府尊星同到宫", stars: ["紫微", "天府"], where: "身宫本宫", verdict: "吉", note: `紫微天府守身宫（未见吉星同主照，格成而力减，《全书》女命句，${MODERN_NOTE}）` });
    } else {
      hits.push({ quote: "紫微女命守身宫", stars: ["紫微"], where: "身宫本宫", verdict: "吉", note: `紫微守身宫（未会天府，仅记守身，《全书》女命句，${MODERN_NOTE}）` });
    }
  }
  // ②「女人天府命身宫，性格聪明花样容，更得紫微三合照，金冠霞帔受皇封；
  //   火铃擎陀来冲会，性格庸常多晦滞，六亲相背子难招，只可空门为妮计」
  //   （B2663：语证 ziwei_doushu_quanshu.txt L824-828，全段四句实装）——
  //   命宫或身宫天府为基：紫微在三方四正合照→「金冠霞帔受皇封」升级句；
  //   火星/铃星/擎羊/陀罗在命身宫或三方冲会→「性格庸常多晦滞」凶注记。
  if (mingStars.includes("天府") || shenStars.includes("天府")) {
    const tfWhere = mingStars.includes("天府") ? "命宫本宫" : "身宫本宫";
    hits.push({ quote: "女人天府命身宫，性格聪明花样容", stars: ["天府"], where: tfWhere, verdict: "吉", note: `天府坐${mingStars.includes("天府") ? "命" : "身"}宫，性格聪明（《全书》女命句，${MODERN_NOTE}）` });
    // 更得紫微三合照：紫微在天府（命/身）宫三方四正
    const tfPalace = mingStars.includes("天府") ? ming : shen;
    // 三方四正按宫位地支算：天府宫地支 + 三合宫 + 对宫
    const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    const tfIdx = tfPalace ? DIZHI.indexOf(tfPalace.dizhi) : -1;
    const sanfangIdxes = tfIdx >= 0 ? [tfIdx, (tfIdx + 4) % 12, (tfIdx + 8) % 12, (tfIdx + 6) % 12] : [];
    const zwPalace = chart.palaces.find((p) => p.mainStars.includes("紫微"));
    const zwIdx = zwPalace ? DIZHI.indexOf(zwPalace.dizhi) : -1;
    if (zwIdx >= 0 && sanfangIdxes.includes(zwIdx)) {
      hits.push({ quote: "更得紫微三合照，金冠霞帔受皇封", stars: ["天府", "紫微"], where: `${tfWhere}三方合照（紫微@${zwPalace!.dizhi}）`, verdict: "吉", note: `天府命身更得紫微三合照，金冠霞帔受皇封（《全书》女命句，${MODERN_NOTE}）` });
    }
    // 火铃擎陀冲会：四煞在命身宫本宫或天府三方四正
    const xiongSha = ["火星", "铃星", "擎羊", "陀罗"];
    const tfAll = tfPalace ? palaceAllStars(tfPalace) : [];
    const hitBenGong = xiongSha.filter((s) => tfAll.includes(s));
    const hitSanfang = xiongSha.filter((s) => sanfangIdxes.some((i) => chart.palaces[i] && palaceAllStars(chart.palaces[i]).includes(s)) && !hitBenGong.includes(s));
    if (hitBenGong.length > 0 || hitSanfang.length > 0) {
      const desc = [hitBenGong.length ? `本宫${hitBenGong.join("/")}` : "", hitSanfang.length ? `三方冲会${hitSanfang.join("/")}` : ""].filter(Boolean).join("+");
      hits.push({ quote: "火铃擎陀来冲会，性格庸常多晦滞", stars: [...hitBenGong, ...hitSanfang], where: `${tfWhere}及三方`, verdict: "凶", note: `天府命身火铃擎陀冲会（${desc}），性格庸常多晦滞、六亲相背（《全书》女命句，${MODERN_NOTE}）` });
    }
  }

  return { hits, mingStars, mingEmpty, sanfangPalaces };
}

/** 汇总一行文案（前端/报告用）：吉凶分组计数+首条引文 */
export function nvmingGusuiSummary(r: NvmingGusuiResult): string {
  const ji = r.hits.filter((h) => h.verdict === "吉").length;
  const xiong = r.hits.filter((h) => h.verdict === "凶").length;
  if (r.hits.length === 0) return "女命骨髓赋：三方四正无本赋触发条目";
  const first = r.hits[0];
  return `女命骨髓赋触发 ${r.hits.length} 条（吉${ji}/凶${xiong}）：「${first.quote}」等`;
}
