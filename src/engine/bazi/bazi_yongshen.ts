/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 子平八字用神精细化引擎 (Bazi Yongshen Analysis Engine)
 *
 * 四种取用法：
 *   1. 扶抑用神：身旺取泄耗，身弱取生扶
 *   2. 调候用神：按月令寒暖燥湿取用
 *   3. 通关用神：两行对峙时取通关之神
 *   4. 病药用神：有病有药，去病为用
 *
 * 参考：《滴天髓》《穷通宝鉴》《子平真诠》取用法则
 */

import {
  type BaziChart,
  getTenGod,
  get60Ganzhi,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import type { BaziScoring } from './bazi_scoring.ts';
import {
  SHENG_MAP, KE_MAP, FIVE_ELEMENTS_LIST, getElement,
  elementThatGeneratesMe, elementThatOvercomesMe,
  elementIGenerate, elementIOvercome,
  shishenToElement,
} from './bazi_wuxing_utils.ts';
import { getQiongtongYongShen } from './bazi_qiongtong.ts';
import { getBestPattern } from './bazi_patterns.ts';
import { analyzeDayunLiunianInteraction } from './geju_dayun_interaction.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export type YongShenMethod = 'fuyi' | 'tiaohou' | 'tongguan' | 'bingYao' | 'congge' | 'huage';

export interface DayunYongShen {
  age: number;
  ganzhi: string;
  element: string;
  isYongShen: boolean;    // 是否为用神
  isJiShen: boolean;      // 是否为忌神
  effect: string;          // 作用描述
}

export interface YongShenAnalysis {
  primaryYongShen: string;      // 正用神（五行）
  secondaryYongShen?: string;   // 辅用神（五行）
  rescueYongShen?: string;      // 救用神（五行）
  jiShen: string;               // 忌神（五行）
  chouShen: string;             // 仇神（五行）
  xianShen: string[];           // 闲神（五行）
  methodology: YongShenMethod;
  reasoning: string;            // 取用理由
  dayunInteraction: DayunYongShen[];
}

// ═══════════════════════════════════════════
// 四种取用法实现
// ═══════════════════════════════════════════

/**
 * 1. 扶抑用神
 * 身旺（旺衰分>60）：取克泄耗 → 官杀/食伤/财星
 * 身弱（旺衰分<40）：取生扶 → 印星/比劫
 */
function determineFuyiYongShen(
  chart: BaziChart,
  scoring: BaziScoring,
): { yongshen: string; jishen: string; reasoning: string } {
  const dayElement = getElement(chart.day.gan);
  const score = scoring.wangshuaiScore;

  if (score >= 60) {
    // 身旺：喜克泄耗
    // 优先取官杀（克我者），次取食伤（我生者），再取财星（我克者）
    const guansha = elementThatOvercomesMe(dayElement);
    const shishang = elementIGenerate(dayElement);
    const cai = elementIOvercome(dayElement);
    return {
      yongshen: guansha,
      jishen: elementThatGeneratesMe(dayElement), // 印星生身，身旺忌印
      reasoning: `日主${dayElement}身旺（旺衰分${score.toFixed(1)}），宜克泄耗。取${guansha}（官杀）为正用神，制旺身以归于平。`,
    };
  }

  if (score <= 40) {
    // 身弱：喜生扶
    // 优先取印星（生我者），次取比劫（同类）
    const yin = elementThatGeneratesMe(dayElement);
    return {
      yongshen: yin,
      jishen: elementThatOvercomesMe(dayElement), // 官杀克身，身弱忌官杀
      reasoning: `日主${dayElement}身弱（旺衰分${score.toFixed(1)}），宜生扶。取${yin}（印星）为正用神，生扶弱身以助其力。`,
    };
  }

  // 中和：取通关或调候
  return {
    yongshen: dayElement,
    jishen: '',
    reasoning: `日主${dayElement}中和（旺衰分${score.toFixed(1)}），旺衰适中，取用重在流通。宜以五行流通为用，不拘于扶抑。`,
  };
}

/**
 * 2. 调候用神
 * 整合穷通宝鉴十干十二月精细调候：
 *   - 先查穷通宝鉴表，获取日干月令的精细调候用神
 *   - 若无穷通宝鉴匹配，回退到通用寒暖燥湿调候
 */
function determineTiaohouYongShen(
  chart: BaziChart,
): { yongshen: string; reasoning: string; applicable: boolean } {
  const dayStem = chart.day.gan;
  const monthZhi = chart.month.zhi;

  // 优先查穷通宝鉴精细调候
  const qtEntry = getQiongtongYongShen(dayStem, monthZhi);
  if (qtEntry) {
    const primaryElement = getElement(qtEntry.primaryYongShen);
    let reasoning = `穷通宝鉴：${dayStem}日${monthZhi}月，${qtEntry.description}。取${qtEntry.primaryYongShen}（${primaryElement}）为调候用神。`;
    if (qtEntry.secondaryYongShen) {
      reasoning += `辅以${qtEntry.secondaryYongShen}（${getElement(qtEntry.secondaryYongShen)}）。`;
    }
    return {
      yongshen: primaryElement,
      reasoning,
      applicable: true,
    };
  }

  // 回退通用调候
  // 冬月：需火调候
  if (['亥', '子', '丑'].includes(monthZhi)) {
    return {
      yongshen: '火',
      reasoning: `生于${monthZhi}月（冬令），水旺寒冷，需火暖局调候。取火为调候用神，化解寒凝之气。`,
      applicable: true,
    };
  }

  // 夏月：需水调候
  if (['巳', '午', '未'].includes(monthZhi)) {
    return {
      yongshen: '水',
      reasoning: `生于${monthZhi}月（夏令），火旺炎热，需水凉局调候。取水为调候用神，化解燥热之气。`,
      applicable: true,
    };
  }

  // 秋月：分月细化调候
  // 初秋（申月）：金旺初起，尚有余热，需水润泽
  if (monthZhi === '申') {
    return {
      yongshen: '水',
      reasoning: `生于申月（初秋），金旺初起尚有余热，需水润泽。取水为调候用神，润泽燥金之气。`,
      applicable: true,
    };
  }
  // 仲秋（酉月）：金旺极，燥气重，需火炼金、水润燥
  if (monthZhi === '酉') {
    return {
      yongshen: '火',
      reasoning: `生于酉月（仲秋），金旺极而燥，需火炼金成器。取火为调候用神，火炼秋金方成利器。`,
      applicable: true,
    };
  }
  // 暮秋（戌月）：土旺金相，渐入寒冷，需火暖局
  if (monthZhi === '戌') {
    return {
      yongshen: '火',
      reasoning: `生于戌月（暮秋），土旺金相，渐入寒冷。取火为调候用神，火暖寒土以助生机。`,
      applicable: true,
    };
  }

  // 春月：分月细化调候
  // 初春（寅月）：余寒未尽，需火暖局
  if (monthZhi === '寅') {
    return {
      yongshen: '火',
      reasoning: `生于寅月（初春），余寒未尽，木芽初发。取火为调候用神，火暖春木以助生机。`,
      applicable: true,
    };
  }
  // 仲春（卯月）：气候温和，无需特别调候
  if (monthZhi === '卯') {
    return {
      yongshen: '',
      reasoning: `生于卯月（仲春），气候温和，木气正旺，无需特别调候。`,
      applicable: false,
    };
  }
  // 暮春（辰月）：土旺湿重，需水润泽
  if (monthZhi === '辰') {
    return {
      yongshen: '水',
      reasoning: `生于辰月（暮春），土旺湿重，近夏渐热。取水为调候用神，润泽湿土以防燥化。`,
      applicable: true,
    };
  }

  // 其他春月（兜底）
  return {
    yongshen: '',
    reasoning: `生于${monthZhi}月（春令），气候温和，无需特别调候。`,
    applicable: false,
  };
}

/**
 * 3. 通关用神
 * 当两行对峙（如木土相克、水火相冲）时，取能通关的五行
 * 例：木土对峙 → 取火通关（木生火，火生土）
 */
function determineTongguanYongShen(
  chart: BaziChart,
): { yongshen: string; reasoning: string; applicable: boolean } {
  // 力量加权计数：天干权重2，地支本气1.5，中气1，余气0.5
  const elementPower: Record<string, number> = {};
  for (const e of FIVE_ELEMENTS_LIST) elementPower[e] = 0;

  // 天干加权
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  stems.forEach(s => {
    const elem = getElement(s);
    elementPower[elem] = (elementPower[elem] || 0) + 2;
  });
  // 地支藏干加权（本气1.5，中气1，余气0.5）
  [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].forEach(z => {
    const cangs = ZHI_CANG_GAN[z] || [];
    cangs.forEach((cg, idx) => {
      const weight = idx === 0 ? 1.5 : idx === 1 ? 1 : 0.5;
      const elem = getElement(cg);
      elementPower[elem] = (elementPower[elem] || 0) + weight;
    });
  });

  // 找出加权力量最强的两个五行
  const sorted = FIVE_ELEMENTS_LIST
    .map(e => ({ element: e, power: elementPower[e] || 0 }))
    .sort((a, b) => b.power - a.power);

  const top1 = sorted[0];
  const top2 = sorted[1];

  // 对峙强度门槛：top1加权分>=4 && top2加权分>=3 && 差值<=3
  const gapOk = Math.abs(top1.power - top2.power) <= 3;
  const strengthOk = top1.power >= 4 && top2.power >= 3;
  if (!strengthOk || !gapOk) {
    return { yongshen: '', reasoning: '命局五行力量未达到对峙阈值，无需通关。', applicable: false };
  }

  // 检查是否相克
  if (KE_MAP[top1.element] === top2.element || KE_MAP[top2.element] === top1.element) {
    // 两行相克对峙，取通关之神
    let tongguan = '';
    for (const e of FIVE_ELEMENTS_LIST) {
      if (SHENG_MAP[top1.element] === e && SHENG_MAP[e] === top2.element) {
        tongguan = e;
        break;
      }
      if (SHENG_MAP[top2.element] === e && SHENG_MAP[e] === top1.element) {
        tongguan = e;
        break;
      }
    }

    if (tongguan) {
      return {
        yongshen: tongguan,
        reasoning: `命局中${top1.element}（加权${top1.power.toFixed(1)}）与${top2.element}（加权${top2.power.toFixed(1)}）对峙相克，取${tongguan}通关，使${top1.element}生${tongguan}、${tongguan}生${top2.element}，化克为生。`,
        applicable: true,
      };
    }
  }

  return { yongshen: '', reasoning: '命局五行流通，无对峙需通关。', applicable: false };
}

/**
 * 4. 病药用神
 * 有病方为贵，无伤不是奇
 * 病 = 命局中过旺或过弱的五行
 * 药 = 能治病的五行
 */
function determineBingYaoYongShen(
  chart: BaziChart,
  scoring: BaziScoring,
): { yongshen: string; bing: string; reasoning: string; applicable: boolean } {
  const dayElement = getElement(chart.day.gan);

  // 统计五行力量
  const elementCounts: Record<string, number> = {};
  for (const e of FIVE_ELEMENTS_LIST) elementCounts[e] = 0;

  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  stems.forEach(s => { elementCounts[getElement(s)] = (elementCounts[getElement(s)] || 0) + 1; });
  [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].forEach(z => {
    (ZHI_CANG_GAN[z] || []).forEach(cg => {
      elementCounts[getElement(cg)] = (elementCounts[getElement(cg)] || 0) + 1;
    });
  });

  // 找出最旺的五行（病）
  const sorted = FIVE_ELEMENTS_LIST
    .map(e => ({ element: e, count: elementCounts[e] || 0 }))
    .sort((a, b) => b.count - a.count);

  const bing = sorted[0].element;

  // 身旺：病为比劫（自身太旺），药为官杀
  // 身弱：病为官杀/财星（克泄太过），药为印星/比劫
  let yao = '';

  if (scoring.wangshuaiScore >= 60) {
    // 身旺：病为自身太旺，药为克泄
    if (bing === dayElement) {
      yao = elementThatOvercomesMe(dayElement); // 官杀克身
    } else if (SHENG_MAP[dayElement] === bing) {
      // 食伤泄身太过，药为印星制食伤
      yao = elementThatGeneratesMe(dayElement);
    } else if (KE_MAP[dayElement] === bing) {
      // 财星耗身太过，药为比劫
      yao = dayElement;
    }
  } else if (scoring.wangshuaiScore <= 40) {
    // 身弱：病为克泄太过
    if (KE_MAP[dayElement] === bing || bing === elementThatOvercomesMe(dayElement)) {
      yao = elementThatGeneratesMe(dayElement); // 印星生身化杀
    } else if (SHENG_MAP[dayElement] === bing) {
      yao = elementThatOvercomesMe(SHENG_MAP[dayElement]); // 制食伤
    }
  }

  if (yao) {
    return {
      yongshen: yao,
      bing,
      reasoning: `命局中${bing}过旺为「病」，取${yao}为「药」治之。有病方为贵，有药方为奇。`,
      applicable: true,
    };
  }

  return { yongshen: '', bing: '', reasoning: '命局无明显病处，无需特别取药。', applicable: false };
}

// ═══════════════════════════════════════════
// 综合用神分析主函数
// ═══════════════════════════════════════════

/**
 * 综合分析用神（四种取用法综合判定）
 *
 * 优先级：
 * 1. 从格 → 从其旺势，不取常规用神
 * 2. 化格 → 化气五行
 * 3. 调候 + 扶抑 → 综合考量
 * 4. 通关 → 两行对峙时优先
 * 5. 病药 → 辅助参考
 *
 * @param chart BaziChart 八字排盘数据
 * @param scoring BaziScoring 五维评分结果
 * @returns YongShenAnalysis 综合用神分析结果
 */
export function analyzeYongShen(
  chart: BaziChart,
  scoring: BaziScoring,
): YongShenAnalysis {
  const dayElement = getElement(chart.day.gan);

  // 0. 格局优先：检测从格/化格，若成立则特殊取用
  const bestPattern = getBestPattern(chart, scoring);

  if (bestPattern) {
    // ── 专旺格（一行秀气：曲直/炎上/稼穑/从革/润下）——B1186 实装 ──
    // 《千里命稿》外格用神规则（docs/gj/txt/qianli_minggao.txt L1636-1712）：
    // 秀气完全萃聚于日干本行，即以本行为用神，忌克本行者破格，喜印资生比辅。
    // （曲直「以木为用神，忌金克伐，喜水木相助」；炎上「以火为用神，忌水克灭」等五格同构）
    // B1189 回归修复：B1186 专旺分支原仅判 category==='special'，未限定五专旺格名——
    // 杂格（食神制杀/伤官配印/拱禄夹贵等 category='special'，priority 60）被误入「一行秀气取本行」
    // 通道，真值库 20 例中 10 例（粟/陈/林/彭/许等）误判 congge（B1187 台账基线 40 例仅 congge1）。
    // 一行秀气只适用于五专旺格（《千里命稿》L1636-1712 外格定义），杂格回退常规扶抑/通关通道。
    const ZHUANWANG_GE_NAMES = ['曲直格', '炎上格', '稼穑格', '从革格', '润下格'];
    if (bestPattern.category === 'special' && ZHUANWANG_GE_NAMES.includes(bestPattern.patternName)) {
      const primaryYongShen = dayElement;
      const jiShen = elementThatOvercomesMe(dayElement);
      const secondaryYongShen = bestPattern.favorableElements[0];
      const chouShen = elementThatGeneratesMe(jiShen);
      const usedElements = new Set([primaryYongShen, secondaryYongShen || '', jiShen, chouShen, dayElement].filter(Boolean));
      const xianShen = FIVE_ELEMENTS_LIST.filter(e => !usedElements.has(e));
      const dayunInteraction: DayunYongShen[] = chart.majorLucks.map((luck) => {
        const ganElem = getElement(luck.ganzhi[0]);
        const isYong = ganElem === primaryYongShen || (secondaryYongShen !== undefined && ganElem === secondaryYongShen);
        const isJi = ganElem === jiShen;
        let effect = '平';
        if (isYong) effect = '吉（用神到位，专旺得助）';
        else if (isJi) effect = '凶（破格之神当令）';
        else if (SHENG_MAP[ganElem] === primaryYongShen) effect = '小吉（生用神）';
        return { age: luck.age, ganzhi: luck.ganzhi, element: ganElem, isYongShen: isYong, isJiShen: isJi, effect };
      });
      return {
        primaryYongShen,
        secondaryYongShen,
        jiShen,
        chouShen,
        xianShen,
        methodology: 'congge', // 专旺归入顺势取用大类（旺极顺势，与从格同理）
        reasoning: `${bestPattern.patternName}成立，秀气专萃于日主${dayElement}，即以${dayElement}为用神（一行秀气，顺势而旺）。忌${jiShen}克破旺势，喜${secondaryYongShen || ''}资生比辅。依据：${bestPattern.source}；又《千里命稿》外格用神规则。`,
        dayunInteraction,
      };
    }
    // ── 从格：顺势取用，不取常规扶抑 ──
    if (bestPattern.category === 'congge') {
      const patternName = bestPattern.patternName;
      let primaryYongShen = '';
      let jiShen = '';
      let reasoning = '';

      if (patternName.includes('从财')) {
        // 从财格：用财（我克者）
        primaryYongShen = elementIOvercome(dayElement);
        jiShen = elementThatGeneratesMe(dayElement); // 印星逆势为忌
        reasoning = `${patternName}成立，日主${dayElement}极弱从财，顺势取${primaryYongShen}（财星）为用神。忌印星${jiShen}逆势生身。`;
      } else if (patternName.includes('从杀') || patternName.includes('从官')) {
        // 从杀格：用杀（克我者）
        primaryYongShen = elementThatOvercomesMe(dayElement);
        // B1186：《千里命稿》L1702「独喜财杀滋生，忌印之泄杀生身，劫比抗杀亦非宜」——从杀忌印
        jiShen = elementThatGeneratesMe(dayElement); // 印星泄杀生身为忌
        reasoning = `${patternName}成立，日主${dayElement}极弱从杀，顺势取${primaryYongShen}（官杀）为用神。忌印星${jiShen}泄杀生身。`;
      } else if (patternName.includes('从儿')) {
        // 从儿格：用食伤（我生者）
        primaryYongShen = elementIGenerate(dayElement);
        jiShen = elementThatGeneratesMe(dayElement); // 印星逆势为忌
        reasoning = `${patternName}成立，日主${dayElement}极弱从儿，顺势取${primaryYongShen}（食伤）为用神。忌印星${jiShen}逆势生身。`;
      } else if (patternName.includes('从强') || patternName.includes('从旺')) {
        // 从强格/从旺格：用比劫印星（顺势生扶）
        primaryYongShen = dayElement; // 用神为日主同类五行
        jiShen = elementIOvercome(dayElement); // 财星逆势为忌
        reasoning = `${patternName}成立，日主${dayElement}极旺无制，顺势取${dayElement}（比劫）为用神。忌财星${jiShen}逆势耗身。`;
      } else {
        // 从势格/从弱格：取最旺五行顺势
        primaryYongShen = bestPattern.favorableElements[0] || dayElement;
        jiShen = elementThatGeneratesMe(dayElement);
        reasoning = `${patternName}成立，日主${dayElement}极弱从势，顺势取${primaryYongShen}为用神。`;
      }

      const secondaryYongShen = bestPattern.favorableElements.length > 1 ? bestPattern.favorableElements[1] : undefined;
      const chouShen = elementThatGeneratesMe(jiShen);
      const usedElements = new Set([primaryYongShen, secondaryYongShen || '', jiShen, chouShen, dayElement].filter(Boolean));
      const xianShen = FIVE_ELEMENTS_LIST.filter(e => !usedElements.has(e));

      const dayunInteraction: DayunYongShen[] = chart.majorLucks.map((luck) => {
        const ganElem = getElement(luck.ganzhi[0]);
        const isYong = ganElem === primaryYongShen || (secondaryYongShen !== undefined && ganElem === secondaryYongShen);
        const isJi = ganElem === jiShen;
        let effect = '平';
        if (isYong) effect = '吉（用神到位，顺势而行）';
        else if (isJi) effect = '凶（忌神当令，逆势破格）';
        else if (SHENG_MAP[ganElem] === primaryYongShen) effect = '小吉（生用神）';
        else if (KE_MAP[ganElem] === primaryYongShen) effect = '小凶（克用神）';
        return { age: luck.age, ganzhi: luck.ganzhi, element: ganElem, isYongShen: isYong, isJiShen: isJi, effect };
      });

      return {
        primaryYongShen,
        secondaryYongShen,
        jiShen,
        chouShen,
        xianShen,
        methodology: 'congge',
        reasoning,
        dayunInteraction,
      };
    }

    // ── 化格：以化气五行为用神 ──
    if (bestPattern.category === 'huage') {
      const HUA_ELEMENT_MAP: Record<string, string> = {
        '甲己化土格': '土', '乙庚化金格': '金', '丙辛化水格': '水',
        '丁壬化木格': '木', '戊癸化火格': '火',
      };
      const huaElement = HUA_ELEMENT_MAP[bestPattern.patternName] || '';

      if (huaElement) {
        const primaryYongShen = huaElement;
        // 化格喜生扶化气之神，忌克破化气之神
        const xiShen = elementThatGeneratesMe(huaElement); // 生化气者为喜
        const jiShen = elementThatOvercomesMe(huaElement); // 克化气者为忌
        const chouShen = elementThatGeneratesMe(jiShen);
        const secondaryYongShen = xiShen;
        const usedElements = new Set([primaryYongShen, secondaryYongShen, jiShen, chouShen, dayElement].filter(Boolean));
        const xianShen = FIVE_ELEMENTS_LIST.filter(e => !usedElements.has(e));
        const reasoning = `${bestPattern.patternName}成立，化气五行为${huaElement}。取${huaElement}为用神，${xiShen}（生化气者）为喜神，${jiShen}（克化气者）为忌神。`;

        const dayunInteraction: DayunYongShen[] = chart.majorLucks.map((luck) => {
          const ganElem = getElement(luck.ganzhi[0]);
          const isYong = ganElem === primaryYongShen || ganElem === secondaryYongShen;
          const isJi = ganElem === jiShen;
          let effect = '平';
          if (isYong) effect = '吉（化气得生扶，格局纯粹）';
          else if (isJi) effect = '凶（化气受克破，格局受损）';
          else if (SHENG_MAP[ganElem] === primaryYongShen) effect = '小吉（生用神）';
          else if (KE_MAP[ganElem] === primaryYongShen) effect = '小凶（克用神）';
          return { age: luck.age, ganzhi: luck.ganzhi, element: ganElem, isYongShen: isYong, isJiShen: isJi, effect };
        });

        return {
          primaryYongShen,
          secondaryYongShen,
          jiShen,
          chouShen,
          xianShen,
          methodology: 'huage',
          reasoning,
          dayunInteraction,
        };
      }
    }
  }

  // 常规取用：无从格/化格时，按扶抑/调候/通关/病药综合取用

  // 1. 扶抑用神（基础）
  const fuyi = determineFuyiYongShen(chart, scoring);

  // 2. 调候用神
  const tiaohou = determineTiaohouYongShen(chart);

  // 3. 通关用神
  const tongguan = determineTongguanYongShen(chart);

  // 4. 病药用神
  const bingYao = determineBingYaoYongShen(chart, scoring);

  // 综合判定：选择最佳用神
  let primaryYongShen = fuyi.yongshen;
  let methodology: YongShenMethod = 'fuyi';
  let reasoning = fuyi.reasoning;

  // 如果调候适用且与扶抑一致，优先调候
  if (tiaohou.applicable && tiaohou.yongshen === fuyi.yongshen) {
    methodology = 'tiaohou';
    reasoning = `${tiaohou.reasoning} 同时${fuyi.reasoning}，调候与扶抑一致。`;
  } else if (tiaohou.applicable) {
    // 调候与扶抑不同，以调候为辅用神
    // 主用神仍取扶抑
  }

  // 通关用神优先级更高（两行对峙时）
  if (tongguan.applicable) {
    primaryYongShen = tongguan.yongshen;
    methodology = 'tongguan';
    reasoning = tongguan.reasoning;
  }

  // 病药用神作为辅参考
  let secondaryYongShen: string | undefined;
  let rescueYongShen: string | undefined;

  if (bingYao.applicable && bingYao.yongshen !== primaryYongShen) {
    secondaryYongShen = bingYao.yongshen;
  }

  if (tiaohou.applicable && tiaohou.yongshen !== primaryYongShen) {
    if (!secondaryYongShen) {
      secondaryYongShen = tiaohou.yongshen;
    } else {
      rescueYongShen = tiaohou.yongshen;
    }
  }

  // 忌神：克用神的五行
  const jiShen = elementThatOvercomesMe(primaryYongShen);

  // B1184 用忌互斥守卫：辅用神/救用神不得与忌神同五行。
  // 病药/调候为独立口径，其推荐五行若恰为扶抑视角下「克正用神者」（=忌神），
  // 两口径矛盾时以主口径（扶抑四维）为准，弃用该辅用神——否则大运 isYong 误标吉、
  // 喜忌同五行自相矛盾（40 例真值审计出 10 例，其中邓/李/章/齐/老/王/秋 7 例命中此模式）。
  const guardedSecondary = secondaryYongShen === jiShen ? undefined : secondaryYongShen;
  const guardedRescue = rescueYongShen === jiShen ? undefined : rescueYongShen;

  // 仇神：生忌神的五行
  const chouShen = elementThatGeneratesMe(jiShen);

  // 闲神：既非用神也非忌神的五行
  const usedElements = new Set([
    primaryYongShen,
    guardedSecondary || '',
    guardedRescue || '',
    jiShen,
    chouShen,
    dayElement,
  ].filter(Boolean));

  const xianShen = FIVE_ELEMENTS_LIST.filter(e => !usedElements.has(e));

  // 大运与用神关系
  const dayunInteraction: DayunYongShen[] = chart.majorLucks.map((luck) => {
    const gan = luck.ganzhi[0];
    const zhi = luck.ganzhi[1];
    const ganElem = getElement(gan);
    const zhiElem = getElement(zhi);
    const dominantElem = ganElem; // 简化：以天干五行为主

    const isYong = dominantElem === primaryYongShen ||
      (secondaryYongShen !== undefined && dominantElem === secondaryYongShen);
    const isJi = dominantElem === jiShen;

    let effect = '平';
    if (isYong) effect = '吉（用神到位）';
    else if (isJi) effect = '凶（忌神当令）';
    else if (SHENG_MAP[dominantElem] === primaryYongShen) effect = '小吉（生用神）';
    else if (KE_MAP[dominantElem] === primaryYongShen) effect = '小凶（克用神）';

    return {
      age: luck.age,
      ganzhi: luck.ganzhi,
      element: dominantElem,
      isYongShen: isYong,
      isJiShen: isJi,
      effect,
    };
  });

  return {
    primaryYongShen,
    secondaryYongShen: guardedSecondary,
    rescueYongShen: guardedRescue,
    jiShen,
    chouShen,
    xianShen,
    methodology,
    reasoning,
    dayunInteraction,
  };
}

/**
 * 快捷方法：获取用神五行。
 *
 * @unwired 已知未接线（B4847）：**纯便捷器**（`analyzeYongShen(chart, scoring).primaryYongShen` 的一行包装），
 * 主链直接消费 `analyzeYongShen` 的返回对象；保留仅为 API 完整性。
 */
export function getPrimaryYongShen(chart: BaziChart, scoring: BaziScoring): string {
  return analyzeYongShen(chart, scoring).primaryYongShen;
}

// ═══════════════════════════════════════════
// g3-5 喜用忌深入：四维用神分列 + 大运流年逐年演算
// ═══════════════════════════════════════════

export type YongShenDimKey = 'tiaohou' | 'geju' | 'tongguan' | 'bingyao' | 'fuyi';

export interface YongShenDim {
  key: YongShenDimKey;
  name: string;            // 维度名（调候/格局/通关/扶抑）
  yongShen: string[];      // 用神五行集合
  jiShen: string[];        // 忌神五行集合
  desc: string;            // 取用说明
  weight: number;          // 维度权重 (0,1]
}

export interface YongShenYearDim extends YongShenDim {
  dayunMatch: '喜' | '忌' | '闲';   // 大运对用神喜忌
  liunianMatch: '喜' | '忌' | '闲'; // 流年对用神喜忌
  chain: string[];                  // 演算文字链
}

/** 逐年十神传导（大运主导十神 → 流年十神 + 干支关系） */
export interface YongShenYearTenGod {
  dayunTenGod: string;   // 该半运主管十神（大运主导）
  liunianTenGod: string; // 流年十神
  dayunHalf: 'shang' | 'xia'; // 上运天干主政 / 下运地支主政
  ganRel: string;        // 天干关系（合/生/克/比）
  zhiRel: string;        // 地支关系（冲/合/刑/害/破/生/克/比）
}

export interface YongShenYearEvolution {
  year: number;
  age: number;
  dayunGanzhi: string;
  liunianGanzhi: string;
  dims: YongShenYearDim[];
  overall: '吉' | '平' | '凶';
  overallDesc: string;
  /** 十神传导（301 十神域应事） */
  tenGod: YongShenYearTenGod;
  /** 流年神煞激活（301 库流年维度） */
  shenshaActive: string[];
  /** B2733 岁运通关引动注记（《滴天髓》任氏：「通关者，引通克制之神也……倘原局无印，
   *  必须岁运逢印，向而通之……得岁运相逢尤佳」）——本命 tongguan 用神适用时，大运/流年
   *  干支五行取通关之神 → 引动注记（纯注记不改评分） */
  tongguanActivation?: {
    tongguanElement: string;
    dayunHit: boolean;
    liunianHit: boolean;
    note: string;
  };
}

/** 十神简写 → 完整十神（格局 favorableElements 常用简写） */
const TENGOD_SHORT_TO_FULL: Record<string, string> = {
  '比肩': '比肩', '劫财': '劫财', '比劫': '比肩',
  '食神': '食神', '伤官': '伤官', '食伤': '食神',
  '正财': '正财', '偏财': '偏财', '财': '正财',
  '正官': '正官', '七杀': '七杀', '官杀': '正官', '官': '正官',
  '正印': '正印', '偏印': '偏印', '印': '正印',
};

/** 解析"五行或十神简写"为五行（格局 favorableElements 两种形式均可） */
function resolveToElement(value: string, dayGan: string): string {
  if (!value) return '';
  if (FIVE_ELEMENTS_LIST.includes(value)) return value;
  const full = TENGOD_SHORT_TO_FULL[value];
  if (full) return shishenToElement(full, dayGan);
  return '';
}

/** 调候维度：穷通宝鉴主用 + 辅用五行补充 */
function buildTiaohouDim(chart: BaziChart): YongShenDim {
  const th = determineTiaohouYongShen(chart);
  const yongShen: string[] = [];
  const descParts: string[] = [];

  if (th.applicable && th.yongshen) {
    yongShen.push(th.yongshen);
    descParts.push(th.reasoning);
  }

  // 穷通宝鉴辅用五行补充（如辛金申月：壬为主、戊为辅）
  const qt = getQiongtongYongShen(chart.day.gan, chart.month.zhi);
  if (qt) {
    const secEl = qt.secondaryYongShen ? getElement(qt.secondaryYongShen) : '';
    if (secEl && !yongShen.includes(secEl)) {
      yongShen.push(secEl);
      descParts.push(`穷通宝鉴辅以${qt.secondaryYongShen}（${secEl}）。`);
    }
    if (descParts.length === 0) descParts.push(qt.description);
  }

  if (yongShen.length === 0) {
    return {
      key: 'tiaohou', name: '调候',
      yongShen: [], jiShen: [],
      desc: descParts.join('') || `生于${chart.month.zhi}月，气候适宜，无需特别调候。`,
      weight: 0.5,
    };
  }
  return {
    key: 'tiaohou', name: '调候',
    yongShen,
    jiShen: yongShen.map((e) => elementThatOvercomesMe(e)),
    desc: descParts.join(''),
    weight: 0.7,
  };
}

/** 格局维度：从/化格复用主用神，正格按格神十神取五行，结构格解析喜用 */
function buildGejuDim(chart: BaziChart, scoring: BaziScoring): YongShenDim {
  const dayGan = chart.day.gan;
  const dayElement = getElement(dayGan);
  const best = getBestPattern(chart, scoring);
  const patternName = best?.patternName || '';
  const category = best?.category || 'normal';

  let gejuElement = '';
  let desc = '';

  // 1. 从格/化格：顺势取用（analyzeYongShen 主用神已为五行）
  if (category === 'congge' || category === 'huage') {
    gejuElement = analyzeYongShen(chart, scoring).primaryYongShen;
    desc = `${patternName}成立，顺势取用，以${gejuElement}为格局用神。`;
  }

  // 2. 正格：从格局名解析格神十神（伤官格→食伤五行）
  if (!gejuElement) {
    const m = patternName.match(/(正官|七杀|正财|偏财|正印|偏印|食神|伤官)格/);
    if (m) {
      const god = m[1];
      gejuElement = shishenToElement(god, dayGan);
      desc = `${patternName}成立，以${god}（${gejuElement}）为格神，顺逆取用。`;
    }
  }

  // 3. 结构格局：favorableElements（可为五行或十神简写）
  if (!gejuElement && best && best.favorableElements.length > 0) {
    for (const fav of best.favorableElements) {
      const el = resolveToElement(fav, dayGan);
      if (el) {
        gejuElement = el;
        desc = `${patternName}成立，喜${fav}（${el}），以${el}为格局用神。`;
        break;
      }
    }
  }

  // 4. 回退：月令本气十神 → 日主五行
  if (!gejuElement) {
    const benQi = ZHI_CANG_GAN[chart.month.zhi]?.[0] || '';
    const monthGod = benQi ? getTenGod(dayGan, benQi) : '';
    gejuElement = monthGod ? shishenToElement(monthGod, dayGan) || dayElement : dayElement;
    desc = `格局未明，以月令本气${benQi}所透十神${monthGod || '无'}（${gejuElement}）取用。`;
  }

  return {
    key: 'geju', name: '格局',
    yongShen: [gejuElement],
    jiShen: [elementThatOvercomesMe(gejuElement)],
    desc,
    weight: 0.9,
  };
}

/** 通关维度：两行对峙取通关五行 */
function buildTongguanDim(chart: BaziChart): YongShenDim {
  const tg = determineTongguanYongShen(chart);
  if (!tg.applicable || !tg.yongshen) {
    return {
      key: 'tongguan', name: '通关',
      yongShen: [], jiShen: [],
      desc: tg.reasoning || '命局五行流通，无两行对峙，不需通关。',
      weight: 0.4,
    };
  }
  return {
    key: 'tongguan', name: '通关',
    yongShen: [tg.yongshen],
    jiShen: [elementThatOvercomesMe(tg.yongshen)],
    desc: tg.reasoning,
    weight: 0.6,
  };
}

/** 病药维度：有病方为贵，无伤不是奇（滴天髓·中和章原注引子平要法 L1505）
 *  病=命局最旺五行；身旺病在自身/食伤/财耗→药取官杀/印/比劫；身弱病在克泄→药取印比 */
function buildBingyaoDim(chart: BaziChart, scoring: BaziScoring): YongShenDim {
  const by = determineBingYaoYongShen(chart, scoring);
  if (!by.applicable || !by.yongshen) {
    return {
      key: 'bingyao', name: '病药',
      yongShen: [], jiShen: [],
      desc: by.reasoning || '命局无过旺过弱之病，不需药医。',
      weight: 0.5,
    };
  }
  return {
    key: 'bingyao', name: '病药',
    yongShen: [by.yongshen],
    jiShen: [by.bing],
    desc: by.reasoning,
    weight: 0.6,
  };
}

/** 扶抑维度：身强抑/身弱扶/中和流通（与 getXiJiElements 硬喜忌分支一致） */
function buildFuyiDim(chart: BaziChart, scoring: BaziScoring): YongShenDim {
  const dayElement = getElement(chart.day.gan);
  const score = scoring.wangshuaiScore;

  if (score >= 60) {
    // 身强：喜官杀/财/食伤，忌比劫/印
    const yongShen = [
      elementThatOvercomesMe(dayElement), // 官杀
      elementIOvercome(dayElement),       // 财
      elementIGenerate(dayElement),       // 食伤
    ];
    const jiShen = [dayElement, elementThatGeneratesMe(dayElement)];
    return {
      key: 'fuyi', name: '扶抑', yongShen, jiShen,
      desc: `日主${dayElement}身强（旺衰分${score.toFixed(1)}），宜克泄耗。取${yongShen.join('/')}为用神，忌${jiShen.join('/')}。`,
      weight: 1,
    };
  }
  if (score <= 40) {
    // 身弱：喜比劫/印，忌官杀/财/食伤
    const yongShen = [dayElement, elementThatGeneratesMe(dayElement)];
    const jiShen = [
      elementThatOvercomesMe(dayElement),
      elementIOvercome(dayElement),
      elementIGenerate(dayElement),
    ];
    return {
      key: 'fuyi', name: '扶抑', yongShen, jiShen,
      desc: `日主${dayElement}身弱（旺衰分${score.toFixed(1)}），宜生扶。取${yongShen.join('/')}为用神，忌${jiShen.join('/')}。`,
      weight: 1,
    };
  }
  // 中和：以日主五行流通为用
  return {
    key: 'fuyi', name: '扶抑',
    yongShen: [dayElement], jiShen: [],
    desc: `日主${dayElement}中和（旺衰分${score.toFixed(1)}），旺衰适中，取${dayElement}流通全局为用。`,
    weight: 1,
  };
}

/**
 * 五维用神分列（调候/格局/通关/病药/扶抑）
 * 返回顺序固定：[tiaohou, geju, tongguan, bingyao, fuyi]
 * B2735：病药维度升入 dims（determineBingYaoYongShen 此前仅做主流程 secondary/rescue 辅参考，
 *   「有病方为贵无伤不是奇」子平要法维度独立成列）。
 */
export function analyzeYongShenDims(
  chart: BaziChart,
  scoring: BaziScoring,
): YongShenDim[] {
  return [
    buildTiaohouDim(chart),
    buildGejuDim(chart, scoring),
    buildTongguanDim(chart),
    buildBingyaoDim(chart, scoring),
    buildFuyiDim(chart, scoring),
  ];
}

/** 单个干支对用神集合的喜忌判定（喜>忌→喜、忌>喜→忌、平→闲） */
function matchGanzhiToDims(
  gan: string,
  zhi: string,
  yongShen: string[],
  jiShen: string[],
): { match: '喜' | '忌' | '闲'; xiCount: number; jiCount: number } {
  const ganEl = getElement(gan);
  const zhiEl = getElement(zhi);
  let xiCount = 0;
  let jiCount = 0;
  if (yongShen.includes(ganEl)) xiCount++;
  if (yongShen.includes(zhiEl)) xiCount++;
  if (jiShen.includes(ganEl)) jiCount++;
  if (jiShen.includes(zhiEl)) jiCount++;
  const match: '喜' | '忌' | '闲' = xiCount > jiCount ? '喜' : jiCount > xiCount ? '忌' : '闲';
  return { match, xiCount, jiCount };
}

/**
 * 大运流年对用神喜忌的逐年演算
 * 年龄约定：age = year - birthYear；越界（<1 或 >120）返回 null
 */
export function analyzeYongShenYearly(
  chart: BaziChart,
  scoring: BaziScoring,
  year: number,
  /** 四维用神基准（与年份无关，批量逐年演算时由调用方 useMemo 一次构建后复用） */
  dimsBase?: YongShenDim[],
): YongShenYearEvolution | null {
  const birthYear = chart.majorLucks[0]?.startYear - chart.majorLucks[0]?.age;
  if (birthYear == null || isNaN(birthYear)) return null;
  const age = year - birthYear;
  if (age < 1 || age > 120) return null;

  // 大运查找：age 落在 [l.age, l.age + 10) 区间
  const dy = chart.majorLucks.find((l) => age >= l.age && age < l.age + 10);
  if (!dy) return null;
  const dayunGanzhi = dy.ganzhi;
  // 流年干支按公历年推进（立春口径，与 bazi_dayun_detail 一致）：
  // 旧实现 birthPillar+(age-1)/(+age) 在立春前出生（年柱取上年干支）或周岁口径下系统性差一年
  const liunianGanzhi = get60Ganzhi((((year - 4) % 60) + 60) % 60);

  // 十神传导 + 流年神煞（复用大运×流年交互链，防御 null 回退默认）
    const inter = analyzeDayunLiunianInteraction(chart, scoring, year);
  const tenGod: YongShenYearTenGod = {
    dayunTenGod: inter?.dominantTenGod || getTenGod(chart.day.gan, dayunGanzhi[0]),
    liunianTenGod: getTenGod(chart.day.gan, liunianGanzhi[0]),
    dayunHalf: inter?.dayunHalf || 'shang',
    ganRel: inter?.ganRel || '比',
    zhiRel: inter?.zhiRel || '比',
  };
  const shenshaActive = inter?.shenshaActive || [];

  const dims: YongShenYearDim[] = (dimsBase ?? analyzeYongShenDims(chart, scoring)).map((dim) => {
    const dRes = matchGanzhiToDims(dayunGanzhi[0], dayunGanzhi[1], dim.yongShen, dim.jiShen);
    const lRes = matchGanzhiToDims(liunianGanzhi[0], liunianGanzhi[1], dim.yongShen, dim.jiShen);

    const chain: string[] = [];
    chain.push(`① 大运${dayunGanzhi}：天干${getElement(dayunGanzhi[0])}、地支${getElement(dayunGanzhi[1])}，对本维度用神${dim.yongShen.join('/') || '无'}、忌神${dim.jiShen.join('/') || '无'}，喜忌计数${dRes.xiCount}喜/${dRes.jiCount}忌 → 大运${dRes.match === '喜' ? '生扶用神' : dRes.match === '忌' ? '制克用神' : '喜忌不显'}`);
    chain.push(`② 流年${liunianGanzhi}：天干${getElement(liunianGanzhi[0])}、地支${getElement(liunianGanzhi[1])}，喜忌计数${lRes.xiCount}喜/${lRes.jiCount}忌 → 流年${lRes.match === '喜' ? '生扶用神' : lRes.match === '忌' ? '制克用神' : '喜忌不显'}`);
    chain.push(`③ 综合：${dim.name}维度大运${dRes.match}、流年${lRes.match}，${dRes.match === '忌' || lRes.match === '忌' ? '忌神当道宜守不宜攻' : dRes.match === '喜' || lRes.match === '喜' ? '用神得助行事顺畅' : '喜忌均衡平稳过渡'}`);

    return { ...dim, dayunMatch: dRes.match, liunianMatch: lRes.match, chain };
  });

  const xiDims = dims.filter((d) => d.dayunMatch === '喜' || d.liunianMatch === '喜').map((d) => d.name);
  const jiDims = dims.filter((d) => d.dayunMatch === '忌' || d.liunianMatch === '忌').map((d) => d.name);
  const overall: '吉' | '平' | '凶' = xiDims.length > jiDims.length ? '吉' : jiDims.length > xiDims.length ? '凶' : '平';

  let overallDesc: string;
  if (overall === '吉') {
    overallDesc = `第${age}岁（${liunianGanzhi}年）${xiDims.join('/')}维度用神得助，宜积极进取、把握机遇。`;
  } else if (overall === '凶') {
    overallDesc = `第${age}岁（${liunianGanzhi}年）${jiDims.join('/')}维度忌神当道，宜守成内敛、防范风险。`;
  } else {
    overallDesc = `第${age}岁（${liunianGanzhi}年）用神忌神喜忌均衡，谋事平稳，按部就班。`;
  }

  // ── B2733 岁运通关引动注记（《滴天髓》通关章任氏曰 L1575）──
  // 「倘原局无印，必须岁运逢印，向而通之，或暗会明合而通之……得岁运相逢尤佳」——
  // 本命 tongguan 维度适用（determineTongguanYongShen 对峙成立）时，大运/流年干支任一
  // 五行=通关之神 → 引动注记「此关一通」。纯注记不改评分。
  let tongguanActivation: YongShenYearEvolution['tongguanActivation'] | undefined;
  {
    const tg = determineTongguanYongShen(chart);
    if (tg.applicable) {
      const dyEls = new Set([getElement(dayunGanzhi[0]), getElement(dayunGanzhi[1])]);
      const lnEls = new Set([getElement(liunianGanzhi[0]), getElement(liunianGanzhi[1])]);
      const dayunHit = dyEls.has(tg.yongshen);
      const liunianHit = lnEls.has(tg.yongshen);
      if (dayunHit || liunianHit) {
        const who = dayunHit && liunianHit ? '大运流年' : dayunHit ? '大运' : '流年';
        tongguanActivation = {
          tongguanElement: tg.yongshen,
          dayunHit,
          liunianHit,
          note: `${who}逢${tg.yongshen}，向而通之——本命${tg.reasoning.replace('。', '')}；岁运相逢，此关一通（滴天髓·通关章任氏曰：得岁运相逢尤佳）`,
        };
        overallDesc += ` 【通关引动】${tongguanActivation.note}`;
      }
    }
  }

  // 十神/神煞补充说明（追加在总评之后）
    const tenGodNote = `十神传导：${tenGod.dayunTenGod}（大运）→ ${tenGod.liunianTenGod}（流年），${tenGod.ganRel}/${tenGod.zhiRel}引动。`;
    const shenshaNote = shenshaActive.length > 0 ? `流年神煞${shenshaActive.join('、')}当值。` : '';
  
    return { year, age, dayunGanzhi, liunianGanzhi, dims, overall, overallDesc: `${overallDesc} ${tenGodNote}${shenshaNote}`, tenGod, shenshaActive, tongguanActivation };
}
