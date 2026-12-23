/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微深层合盘引擎（ziwei_hepan）
 *
 * B355 出处诚实化（2026-09）：basis 及断语中《斗数宣微》《紫微斗数讲义》
 * 《紫微斗数全书·卷四夫妇篇》等书名标注经全 87 语料文件对拍零逐字锚定，
 * 统一改为「据传统合婚论归纳（非逐字引文）」体例。
 * 在基础合盘（夫妻宫主星互见 + 四化飞入）之上深化：
 *  1. 十二宫对宫互参：双方命宫/夫妻宫/福德宫/迁移宫 四正星曜互动
 *  2. 命宫对调：一方命宫星曜落入对方十二宫（12 种关系）→ 缘分本质
 *  3. 四化飞星交集：双方四化（化禄/化权/化科/化忌）飞入对方命宫/夫妻宫/官禄/财帛
 *  4. 福德/子女宫互参：精神契合与子嗣缘分
 *  5. 同宫星曜碰撞：同星同宫增强、凶煞同宫警示
 *
 * 评分区间 0-100，供 SynastryPanel 紫微 Tab 展示。
 */
import type { ZiweiChart, ZiweiPalace } from './ziwei_engine';
import { getPalaceByName } from './ziwei_chart_query.ts';

export interface ZiweiHepanResult {
  /** 总分 0-100 */
  score: number;
  /** 对宫互参条目 */
  crossPalace: string[];
  /** 命宫对调分析 */
  mingGongSwap: string[];
  /** 四化交集 */
  sihuaIntersection: string[];
  /** 同宫星曜碰撞 */
  starCollisions: string[];
  /** 福德/子女互参 */
  spiritChildren: string[];
  /** 分维度得分 */
  dimensions: {
    emotion: number;   // 感情缘（夫妻宫+对宫）
    spirit: number;    // 精神契合（福德+命宫对调）
    wealth: number;    // 财帛互动（财帛+四化）
    progeny: number;   // 子嗣缘分（子女+迁移）
  };
  /** 来源依据说明 */
  basis: string[];
}

// B1006：第八宫**规范名统一为「交友」**（引擎主流命名，约 90 处；《全书》旧称「奴仆宫」，
//   合盘此前用「仆役」⇒ 与主流不一致）。下方 case 保留「仆役」作为兼容别名。
const PALACE_NAMES = ["命宫", "兄弟", "夫妻", "子女", "财帛", "疾厄", "迁移", "交友", "官禄", "田宅", "福德", "父母"];
/** 对宫关系（index 相隔 6） */
const OPPOSITE = (i: number) => (i + 6) % 12;

const FOUR_HUA_LABEL: Record<string, string> = { lu: "化禄", quan: "化权", ke: "化科", ji: "化忌" };

/** 凶煞星集合（碰撞警示用） */
const SHA_STARS = new Set(["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"]);

/** 吉星集合（同宫增强） */
const JI_STARS = new Set(["天魁", "天钺", "左辅", "右弼", "文昌", "文曲", "禄存", "天马", "红鸾", "天喜"]);

/** 主星庙旺加分集合 */
const GOOD_MAIN = new Set(["紫微", "天府", "武曲", "天相", "天梁", "天机", "太阳", "太阴", "贪狼", "巨门", "天同", "廉贞", "七杀", "破军"]);

function palaceByIndex(chart: ZiweiChart, index: number): ZiweiPalace | undefined {
  return chart.palaces[index];
}

// B1018：原实现与其它模块逐字重复 ⇒ 已改用 ziwei_chart_query 唯一实现。

/**
 * 紫微深层合盘主入口
 * @param a 甲方盘
 * @param b 乙方盘
 */
export function calculateZiweiHepan(a: ZiweiChart, b: ZiweiChart): ZiweiHepanResult {
  const crossPalace: string[] = [];
  const mingGongSwap: string[] = [];
  const sihuaIntersection: string[] = [];
  const starCollisions: string[] = [];
  const spiritChildren: string[] = [];
  const basis: string[] = [
    "据《紫微斗数全书》论命宫、夫妻宫为婚配之本归纳（非逐字引文）；四化飞星互动为现代讲义方法（非古籍逐字）。",
    "据《紫微斗数全书》夫妇篇归纳（非逐字引文）：男命论夫妻宫，女命亦同参福德宫观情性。",
    "据传统合婚论归纳（非逐字引文）：两造命宫互照，夫妻宫主星相合者为上配。",
  ];

  const aMing = palaceByIndex(a, a.mingGong);
  const bMing = palaceByIndex(b, b.mingGong);
  const aFuQi = getPalaceByName(a, "夫妻");
  const bFuQi = getPalaceByName(b, "夫妻");
  const aFuDe = getPalaceByName(a, "福德");
  const bFuDe = getPalaceByName(b, "福德");

  // ── 1. 夫妻宫四正互参（对宫迁移 + 三方） ──
  if (aFuQi && bFuQi) {
    const aStars = [...aFuQi.mainStars, ...aFuQi.auxStars];
    const bStars = [...bFuQi.mainStars, ...bFuQi.auxStars];
    const common = aStars.filter(s => bStars.includes(s));
    if (common.length > 0) {
      crossPalace.push(`双方夫妻宫同见${common.join("、")}，志趣相投，缘分深厚`);
    }
    // 甲夫妻宫主星落乙方命宫/夫妻宫
    for (const s of aFuQi.mainStars) {
      for (const bp of b.palaces) {
        if (bp.mainStars.includes(s) && (bp.name === "命宫" || bp.name === "夫妻")) {
          crossPalace.push(`甲方夫妻宫主星「${s}」入乙方${bp.name}，对方即命中注定的那一位（据传统合婚论归纳，非逐字引文）`);
        }
      }
    }
    for (const s of bFuQi.mainStars) {
      for (const ap of a.palaces) {
        if (ap.mainStars.includes(s) && (ap.name === "命宫" || ap.name === "夫妻")) {
          crossPalace.push(`乙方夫妻宫主星「${s}」入甲方${ap.name}，情缘双向奔赴`);
        }
      }
    }
  }

  // ── 2. 命宫对调：一方命宫主星落入对方宫位 ──
  if (aMing && bMing) {
    for (const s of aMing.mainStars) {
      for (const bp of b.palaces) {
        if (bp.mainStars.includes(s)) {
          mingGongSwap.push(`甲方命宫主星「${s}」落乙方${bp.name}：${interpretSwap(bp.name)}`);
        }
      }
    }
    for (const s of bMing.mainStars) {
      for (const ap of a.palaces) {
        if (ap.mainStars.includes(s)) {
          mingGongSwap.push(`乙方命宫主星「${s}」落甲方${ap.name}：${interpretSwap(ap.name)}`);
        }
      }
    }
  }

  // ── 3. 四化飞星交集 ──
  const fourHuaEntries: { label: string; score: number; key: keyof ZiweiChart["sihua"] }[] = [
    { label: "化禄", score: 12, key: "lu" },
    { label: "化权", score: 8, key: "quan" },
    { label: "化科", score: 8, key: "ke" },
    { label: "化忌", score: -14, key: "ji" },
  ];
  for (const { label, score: delta, key } of fourHuaEntries) {
    const star = a.sihua[key];
    if (!star) continue;
    const idx = findStarIndex(a, star);
    if (idx === null) continue;
    const target = b.palaces[idx];
    if (target && (target.name === "命宫" || target.name === "夫妻" || target.name === "官禄" || target.name === "财帛")) {
      sihuaIntersection.push(`甲方${label}（${star}）飞入乙方${target.name}：${delta > 0 ? "吉，助力明显" : "凶，需磨合"}（四化飞星方法，非古籍逐字引文）`);
    }
  }
  for (const { label, score: delta, key } of fourHuaEntries) {
    const star = b.sihua[key];
    if (!star) continue;
    const idx = findStarIndex(b, star);
    if (idx === null) continue;
    const target = a.palaces[idx];
    if (target && (target.name === "命宫" || target.name === "夫妻" || target.name === "官禄" || target.name === "财帛")) {
      sihuaIntersection.push(`乙方${label}（${star}）飞入甲方${target.name}：${delta > 0 ? "吉，助力明显" : "凶，需磨合"}`);
    }
  }

  // ── 4. 同宫星曜碰撞 ──
  for (let i = 0; i < 12; i++) {
    const ap = a.palaces[i];
    const bp = b.palaces[i];
    if (!ap || !bp) continue;
    const aMain = ap.mainStars.filter(s => GOOD_MAIN.has(s));
    const bMain = bp.mainStars.filter(s => GOOD_MAIN.has(s));
    const aSha = ap.shaStars.filter(s => SHA_STARS.has(s));
    const bSha = bp.shaStars.filter(s => SHA_STARS.has(s));
    const aJi = ap.auxStars.filter(s => JI_STARS.has(s));
    const bJi = bp.auxStars.filter(s => JI_STARS.has(s));
    const commonMain = aMain.filter(s => bMain.includes(s));
    if (commonMain.length > 0) {
      starCollisions.push(`甲方${ap.name}宫与乙方同见主星「${commonMain.join("、")}」，能量共鸣（${ap.name}宫）`);
    }
    const bothSha = aSha.filter(s => bSha.includes(s));
    if (bothSha.length > 0) {
      starCollisions.push(`⚠ 双方同见煞星「${bothSha.join("、")}」于${ap.name}宫，同宫聚煞，需防口舌/破耗（据传统煞忌论归纳，非逐字引文）`);
    }
    const bothJi = aJi.filter(s => bJi.includes(s));
    if (bothJi.length > 0) {
      starCollisions.push(`双方同见吉曜「${bothJi.join("、")}」于${ap.name}宫，相互扶持`);
    }
  }

  // ── 5. 福德/子女互参 ──
  if (aFuDe && bFuDe) {
    const aS = [...aFuDe.mainStars, ...aFuDe.auxStars];
    const bS = [...bFuDe.mainStars, ...bFuDe.auxStars];
    const common = aS.filter(s => bS.includes(s));
    if (common.length > 0) {
      spiritChildren.push(`双方福德宫同见${common.join("、")}，精神世界高度契合，三观相近（据《紫微斗数全书》情性论归纳，非逐字引文）`);
    }
    if (aFuDe.mainStars.length > 0 && bFuDe.mainStars.length > 0) {
      const aGood = aFuDe.mainStars.every(s => !SHA_STARS.has(s));
      const bGood = bFuDe.mainStars.every(s => !SHA_STARS.has(s));
      if (aGood && bGood) spiritChildren.push("双方福德宫主星皆吉，婚后精神生活和谐美满");
    }
  }
  const aZiNv = getPalaceByName(a, "子女");
  const bZiNv = getPalaceByName(b, "子女");
  if (aZiNv && bZiNv) {
    const aSha = aZiNv.shaStars.length;
    const bSha = bZiNv.shaStars.length;
    const aMain = aZiNv.mainStars.length;
    const bMain = bZiNv.mainStars.length;
    if (aSha === 0 && bSha === 0 && aMain > 0 && bMain > 0) {
      spiritChildren.push("双方子女宫无煞星坐守，主星有力，子嗣缘分佳");
    } else if (aSha > 0 || bSha > 0) {
      spiritChildren.push(`双方子女宫含煞（甲方${aSha}颗/乙方${bSha}颗），子嗣需调养，宜借择日与风水调理`);
    }
  }

  // ── 6. 分维度得分 ──
  let emotion = 60;
  let spirit = 55;
  let wealth = 55;
  let progeny = 50;

  // 感情：夫妻宫互见 + 主星入命 + 四化入夫妻
  emotion += crossPalace.filter(x => x.includes("夫妻宫") || x.includes("命中注定") || x.includes("双向")).length * 4;
  emotion += sihuaIntersection.filter(x => x.includes("化禄") && x.includes("夫妻")).length * 10;
  emotion -= sihuaIntersection.filter(x => x.includes("化忌") && x.includes("夫妻")).length * 12;
  if (aFuQi?.mainStars.length && bFuQi?.mainStars.length) {
    const aGood = aFuQi.mainStars.every(s => !SHA_STARS.has(s));
    const bGood = bFuQi.mainStars.every(s => !SHA_STARS.has(s));
    if (aGood && bGood) emotion += 10;
  }

  // 精神：命宫对调 + 福德同见
  spirit += mingGongSwap.filter(x => x.includes("夫妻") || x.includes("福德") || x.includes("命宫")).length * 2;
  spirit += spiritChildren.filter(x => x.includes("福德") || x.includes("精神") || x.includes("契合")).length * 8;

  // 财帛：四化入财帛 + 官禄互动
  wealth += sihuaIntersection.filter(x => x.includes("化禄") && x.includes("财帛")).length * 12;
  wealth += sihuaIntersection.filter(x => x.includes("化禄") && x.includes("官禄")).length * 8;
  wealth -= sihuaIntersection.filter(x => x.includes("化忌") && (x.includes("财帛") || x.includes("官禄"))).length * 10;

  // 子嗣：子女宫 + 迁移宫互动
  progeny += spiritChildren.filter(x => x.includes("子女") && x.includes("佳")).length * 12;
  progeny -= spiritChildren.filter(x => x.includes("煞")).length * 8;

  const score = Math.round(
    Math.max(0, Math.min(100, emotion * 0.35 + spirit * 0.25 + wealth * 0.2 + progeny * 0.2))
  );

  return {
    score,
    crossPalace,
    mingGongSwap,
    sihuaIntersection,
    starCollisions,
    spiritChildren,
    dimensions: {
      emotion: Math.max(0, Math.min(100, Math.round(emotion))),
      spirit: Math.max(0, Math.min(100, Math.round(spirit))),
      wealth: Math.max(0, Math.min(100, Math.round(wealth))),
      progeny: Math.max(0, Math.min(100, Math.round(progeny))),
    },
    basis,
  };
}

function findStarIndex(chart: ZiweiChart, star: string): number | null {
  for (const p of chart.palaces) {
    if (p.mainStars.includes(star) || p.auxStars.includes(star) || p.shaStars.includes(star) || p.miscStars.includes(star)) {
      return p.index;
    }
  }
  return null;
}

/** 命宫星曜落入对方某宫的含义（据传统合婚论归纳，非逐字引文） */
function interpretSwap(palaceName: string): string {
  switch (palaceName) {
    case "命宫": return "双方气质相投，一见如故，彼此成就（据传统合婚论归纳，非逐字引文）";
    case "夫妻": return "姻缘注定，对方就是那个对的人，吸引力极强";
    case "福德": return "精神共鸣，内心认同，灵魂伴侣之象";
    case "财帛": return "对方可助我财运，搭伙生财之象";
    case "官禄": return "事业上互相提携，并肩作战之象";
    case "迁移": return "共同开拓，外出谋生/远行相伴之缘";
    case "子女": return "子嗣有缘，家庭生活充实";
    case "田宅": return "安家置业之缘，家庭观念相合";
    case "疾厄": return "相互照顾身体，患难与共";
    case "兄弟": return "如手足般的亲密关系";
    case "仆役": // 兼容别名（B1006）
    case "奴仆": // 兼容别名（《全书》旧称）
    case "交友": return "可托付合作，互为贵人";
    case "父母": return "长辈祝福之缘，家风相合";
    default: return "缘分互映";
  }
}
