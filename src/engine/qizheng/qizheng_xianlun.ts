// B1887 《张果星宗·统论限说》限段注记引擎
// 语料：zhangguo_xingzong.txt【统论限说】180866~181476（610 字）。
// 输入：本命盘 + 大限段序列（TimingPeriod 兼容形态：startAge/endAge/palaceName）。
// 实装五线（洞微限段判定，结构化自语料明文）：
//  X1 分值线：限本宫见星灾福应十分、对照七分、三合四分；
//  X2 忌星好乐宫：所恶者气孛罗计——忌星入限宫（好乐位）三年内为福三年后反灾；
//  X3 空限：本限+对照+三合并不见一星→主多灾凶图事不成；官禄宫逢空限最凶（语云必于四十六七岁死）；
//  X4 三方主不亡：火在阴宫、土在阳宫或为三方主，限逢之虽有厄而不亡（夜忌土昼忌火）；
//  X5 伏段限：灾忌星/福星生时在太阳同宫（伏段）→灾福只有三四分力。
// 诚实登记（不实装）：七强五弱宫序（诸本歧异需专文考证）、禄星当生有力位判定、
// 限星终末之度微力定量、行年辅助、诸曜顺逆行速度模型。

import type { AstroChart } from '../types';

export interface XianlunPeriod {
  startAge: number;
  endAge: number;
  palaceName: string; // 地支宫名
}

export interface XianlunNote {
  rule: string;
  ageRange: string;
  verdict: string;
  quote: string;
}

const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

// 地支三合局（同气三宫）
const SANHE: Record<string, string[]> = {
  子: ['申', '辰'], 申: ['子', '辰'], 辰: ['申', '子'],
  寅: ['午', '戌'], 午: ['寅', '戌'], 戌: ['寅', '午'],
  巳: ['酉', '丑'], 酉: ['巳', '丑'], 丑: ['巳', '酉'],
  亥: ['卯', '未'], 卯: ['亥', '未'], 未: ['亥', '卯'],
};

const JIXING = ['气', '孛', '罗', '计']; // 所恶者气孛罗计
const JI_NAMES = ['紫气', '月孛', '罗睺', '计都'];

// 阴宫=子丑寅卯辰巳（支序偶）/阳宫=午未申酉戌亥（语料以子起阴？按奇偶：子1阴…）
// 语证按通行：子寅辰午申戌为阳（支序偶数位），丑卯巳未酉亥为阴。火忌阳宫居阴则吉（火阴宫），
// 土忌阴宫居阳则吉（土阳宫）——「火在阴宫、土在阳宫」= 落其不相克之位减凶。
export const YANG_GONG = ['子', '寅', '辰', '午', '申', '戌'];
export const YIN_GONG = ['丑', '卯', '巳', '未', '酉', '亥'];

export function assessXianlun(chart: AstroChart, periods: XianlunPeriod[]): XianlunNote[] {
  const notes: XianlunNote[] = [];
  const stars = Object.values(chart.stars);
  const byName = (n: string) => stars.find((s) => s.name === n);

  for (const period of periods) {
    const gong = period.palaceName;
    const zIdx = ZHI12.indexOf(gong);
    if (zIdx < 0) continue;
    const duiZhao = ZHI12[(zIdx + 6) % 12];
    const sanhe = SANHE[gong] ?? [];
    const inGong = (palace: string) => stars.filter((s) => s.palaceName === palace);
    const gongStars = inGong(gong);
    const duiStars = inGong(duiZhao);
    const sanheStars = sanhe.flatMap((z) => inGong(z));
    const ageRange = `${period.startAge}-${period.endAge}`;

    // X1 分值线
    if (gongStars.length > 0) {
      notes.push({
        rule: '限宫分值',
        ageRange,
        verdict: `${ageRange}岁行${gong}宫，本宫见星（${gongStars.map((s) => s.name).join('、')}）灾福应十分`,
        quote: '凡限本宫见星灾福应十分，对照七分、三合四分',
      });
    } else if (duiStars.length > 0) {
      notes.push({
        rule: '对照分值',
        ageRange,
        verdict: `${ageRange}岁行${gong}宫本宫无星，对照${duiZhao}见星（${duiStars.map((s) => s.name).join('、')}）灾福应七分`,
        quote: '凡限本宫见星灾福应十分，对照七分、三合四分',
      });
    } else if (sanheStars.length > 0) {
      notes.push({
        rule: '三合分值',
        ageRange,
        verdict: `${ageRange}岁行${gong}宫本对照俱无星，三合（${sanhe.join('')}）见星灾福应四分`,
        quote: '凡限本宫见星灾福应十分，对照七分、三合四分',
      });
    }

    // X2 忌星入限宫（气孛罗计）
    const jiInGong = gongStars.filter((s) => JI_NAMES.includes(s.name));
    if (jiInGong.length > 0) {
      notes.push({
        rule: '忌星入限',
        ageRange,
        verdict: `${ageRange}岁行${gong}宫逢忌星（${jiInGong.map((s) => s.name).join('、')}）入限，三年内为福三年后反为灾，限逢忌星不死亦灾`,
        quote: '所恶者气孛罗计…凡忌星在好乐宫入限，三年内为福。三年后反为灾，大凡限逢忌星不死亦灾',
      });
    }

    // X3 空限
    if (gongStars.length === 0 && duiStars.length === 0 && sanheStars.length === 0) {
      // 官禄宫 = 命宫顺行第 9 宫（命兄夫子财疾迁友官…）
      const gIdx = chart.mingGongName ? ZHI12.indexOf(chart.mingGongName) : -1;
      const guanLuGong = gIdx >= 0 ? ZHI12[(gIdx + 8) % 12] : '';
      const isGuanLu = gong === guanLuGong;
      notes.push({
        rule: isGuanLu ? '官禄空限' : '空限',
        ageRange,
        verdict: `${ageRange}岁行${gong}宫，本限对照三合并不见一星，名曰空限，主多灾凶、图事不成${isGuanLu ? '；官禄宫逢空限最凶' : '；若得限主当生有力之位则反为吉'}`,
        quote: '凡遇本限及对照三合并不见一星，名曰空限，主多灾凶、图事不成…惟有官禄宫上逢空限最凶',
      });
    }

    // X4 三方主不亡（火阴宫/土阳宫）
    for (const s of gongStars) {
      if (s.name === '火星' && YIN_GONG.includes(gong)) {
        notes.push({
          rule: '三方主不亡',
          ageRange,
          verdict: `${ageRange}岁行${gong}宫火星在阴宫（或为三方主），限虽有厄而不亡`,
          quote: '若火在阴宫、土在阳宫、或为三方主虽有厄而不亡。故曰：夜忌土星，昼忌火',
        });
      }
      if (s.name === '土星' && YANG_GONG.includes(gong)) {
        notes.push({
          rule: '三方主不亡',
          ageRange,
          verdict: `${ageRange}岁行${gong}宫土星在阳宫（或为三方主），限虽有厄而不亡`,
          quote: '若火在阴宫、土在阳宫、或为三方主虽有厄而不亡。故曰：夜忌土星，昼忌火',
        });
      }
    }

    // X5 伏段限（星与太阳同宫=伏）
    const sun = byName('太阳');
    if (sun) {
      const fuStars = gongStars.filter((s) => s.palaceName === sun.palaceName && s.name !== '太阳');
      if (fuStars.length > 0) {
        notes.push({
          rule: '伏段限',
          ageRange,
          verdict: `${ageRange}岁行${gong}宫，星与太阳同宫在伏段（${fuStars.map((s) => s.name).join('、')}），灾福只有三四分力`,
          quote: '凡灾忌星生时在伏段限内。灾祸只有三四分力，福星生时在伏段亦只有三四分力，盖被太阳所伏光芒不见',
        });
      }
    }

    // B2205 X6 行限向明（星学大成「一行限须要向明不背方吉」）
    const XM_NIGHT = ['火星', '金星', '太阴'];
    const XM_DAY = ['太阳', '木星', '土星', '水星', '紫气'];
    const XM_QUOTE = '一行限须要向明不背方吉何谓向明夜生人见火金月当限日生人见日木土水炁当限皆谓向明发福可期';
    const XM_QUOTE_BEI = '如日生人不曽见日木土星又皆独见火金月照限行限又经行的煞刼煞阳刃三煞空亡之上未可以发迹许之';
    const xmNight = gongStars.filter((s) => XM_NIGHT.includes(s.name)).map((s) => s.name);
    const xmDay = gongStars.filter((s) => XM_DAY.includes(s.name)).map((s) => s.name);
    if (chart.isDaytime) {
      if (xmDay.length > 0) {
        notes.push({
          rule: '行限向明',
          ageRange,
          verdict: `${ageRange}岁行${gong}宫，昼生人见${xmDay.join('、')}当限，向明发福可期`,
          quote: XM_QUOTE,
        });
      } else if (xmNight.length > 0) {
        notes.push({
          rule: '行限背明',
          ageRange,
          verdict: `${ageRange}岁行${gong}宫，昼生人不曾见日木土星又皆独见${xmNight.join('、')}照限，未可以发迹许之（语料附加「行限又经行的煞刼煞阳刃三煞空亡之上」条件，本轮按明文警示）`,
          quote: XM_QUOTE_BEI,
        });
      }
    } else if (xmNight.length > 0) {
      notes.push({
        rule: '行限向明',
        ageRange,
        verdict: `${ageRange}岁行${gong}宫，夜生人见${xmNight.join('、')}当限，向明发福可期`,
        quote: XM_QUOTE,
      });
    }

    // B2205 X7 行限生克（星学大成「凡行限遇生我之星定福尅我之星定祸」）
    const XK_QUOTE = '凡行限遇生我之星定福尅我之星定祸';
    const GONG_WUXING: Record<string, string> = { 子: '水', 亥: '水', 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
    const STAR_WUXING: Record<string, string> = { 火星: '火', 罗睺: '火', 木星: '木', 紫气: '木', 水星: '水', 月孛: '水', 金星: '金', 土星: '土', 计都: '土' };
    const SHENG_WO: Record<string, string> = { 火: '木', 土: '火', 金: '土', 水: '金', 木: '水' };
    const KE_WO: Record<string, string> = { 火: '水', 土: '木', 金: '火', 水: '土', 木: '金' };
    const gw = GONG_WUXING[gong] ?? '';
    if (gw) {
      const shengStars = gongStars.filter((s) => STAR_WUXING[s.name] === SHENG_WO[gw]).map((s) => s.name);
      const keStars = gongStars.filter((s) => STAR_WUXING[s.name] === KE_WO[gw]).map((s) => s.name);
      if (shengStars.length > 0) {
        notes.push({
          rule: '行限生我定福',
          ageRange,
          verdict: `${ageRange}岁行${gong}宫（${gw}主），遇生我之星${shengStars.join('、')}，定福`,
          quote: XK_QUOTE,
        });
      }
      if (keStars.length > 0) {
        notes.push({
          rule: '行限克我定祸',
          ageRange,
          verdict: `${ageRange}岁行${gong}宫（${gw}主），遇尅我之星${keStars.join('、')}，定祸`,
          quote: XK_QUOTE,
        });
      }
    }

    // B2207 X8 体用俱生/体重用轻（星学大成 L518 下半：限主飞宫逢生/受克）
    // 宫主口径与 qizheng_yuanmiao_42.ts PALACE_WUXING 同源（子丑土/寅亥木/卯戌火/辰酉金/巳申水/午日未月）
    const TY_QUOTE = '凡行限遇生我之星定福尅我之星定祸若生星守限更限主飞去又逢生谓之体用俱生若限主飞在别宫受尅谓之体重用轻';
    const GONG_ZHU_XING: Record<string, string> = { 子: '土星', 丑: '土星', 寅: '木星', 亥: '木星', 卯: '火星', 戌: '火星', 辰: '金星', 酉: '金星', 巳: '水星', 申: '水星', 午: '太阳', 未: '太阴' };
    const ZHI_WUXING: Record<string, string> = { 子: '水', 亥: '水', 寅: '木', 卯: '木', 巳: '火', 午: '火', 申: '金', 酉: '金', 辰: '土', 戌: '土', 丑: '土', 未: '土' };
    const lordName = GONG_ZHU_XING[gong];
    const lordStar = byName(lordName);
    if (lordStar && lordName !== '太阳' && lordName !== '太阴') {
      const lordEle = STAR_WUXING[lordName] ?? '';
      const flyGong = lordStar.palaceName;
      if (flyGong && flyGong !== gong) {
        /**
         * B3866：**`?? ''` 两侧都可能为空串 ⇒ `flyEle === shengWoEle` 恒成立**，
         * 于是"缺数据"会产出一条**体用俱生/受克得重**的正式断语（比不判定更糟：它是伪结论）。
         * 现在要求三者都可解析，否则不产生任何相关断语。
         */
        const flyEle = ZHI_WUXING[flyGong] ?? '';
        const shengWoEle = SHENG_WO[lordEle] ?? '';
        const keWoEle = KE_WO[lordEle] ?? '';
        const flyEleResolved = flyEle !== '' && shengWoEle !== '' && keWoEle !== '';
        const shengGuarding = gongStars.some((s) => STAR_WUXING[s.name] === shengWoEle);
        if (flyEleResolved && shengGuarding && flyEle === shengWoEle) {
          notes.push({
            rule: '体用俱生',
            ageRange,
            verdict: `${ageRange}岁行${gong}宫，生星守限且限主${lordName}飞在${flyGong}宫又逢生，谓之体用俱生`,
            quote: TY_QUOTE,
          });
        } else if (flyEleResolved && flyEle === keWoEle) {
          // B2209 X8b：受克得重/有救无害（L518 下半尾：若限主受尅得重则虽发而难出此限矣若有救亦无害也）
          const KE_QUOTE = '若限主受尅得重则虽发而难出此限矣若有救亦无害也';
          const keInFly = inGong(flyGong).filter((s) => STAR_WUXING[s.name] === keWoEle);
          const shengInFly = inGong(flyGong).filter((s) => STAR_WUXING[s.name] === shengWoEle);
          if (shengInFly.length > 0) {
            notes.push({
              rule: '限主受克有救',
              ageRange,
              verdict: `${ageRange}岁行${gong}宫，限主${lordName}飞在${flyGong}宫受尅，然宫中${shengInFly.map((s) => s.name).join('、')}生之，有救亦无害`,
              quote: KE_QUOTE,
            });
          } else if (keInFly.length >= 2) {
            notes.push({
              rule: '限主受克得重',
              ageRange,
              verdict: `${ageRange}岁行${gong}宫，限主${lordName}飞在${flyGong}宫受尅得重（${keInFly.map((s) => s.name).join('、')}），虽发而难出此限`,
              quote: KE_QUOTE,
            });
          } else {
            notes.push({
              rule: '体重用轻',
              ageRange,
              verdict: `${ageRange}岁行${gong}宫，限主${lordName}飞在${flyGong}宫受尅，谓之体重用轻（限中有吉有凶）`,
              quote: TY_QUOTE,
            });
          }
        }
      }
    }
  }

  // B2213 X10 童限起本生度比对（星学大成 L643：九嵗以前在童限至十嵗上本生度起行）
  const TX_QUOTE = '一凡大小限以生日后交神煞禄贵以冬至日后交命宫行度九嵗以前在童限至十嵗上本生度起行';
  if (periods.length > 0 && periods[0].startAge < 10) {
    notes.push({
      rule: '童限段警示',
      ageRange: '',
      verdict: `行限序列首段起始 ${periods[0].startAge} 岁落在童限年龄段（九嵗以前在童限至十嵗上本生度起行）：童限段不作发福吉凶论，仅作起限口径比对登记`,
      quote: TX_QUOTE,
    });
  }
  // B2211 X9 命好不如限好总评（星学大成 L641：命好身吉行限不好不作发福论；命为魂身为魄限为血气三者相扶）
  const MX_QUOTE = '一看生平行限如何如人一生命好身吉若行限不好却不作发福论之葢命好不如限好如身命好行限又好方是好命葢命为魂身为魄限为血气三者须要相扶';
  const GOOD_KEYS = ['行限向明', '行限生我定福', '体用俱生', '限主受克有救'];
  const BAD_KEYS = ['行限背明', '行限克我定祸', '体重用轻', '限主受克得重'];
  const goodCnt = notes.filter((n) => GOOD_KEYS.includes(n.rule)).length;
  const badCnt = notes.filter((n) => BAD_KEYS.includes(n.rule)).length;
  if (badCnt > goodCnt) {
    notes.push({
      rule: '命好不如限好',
      ageRange: '',
      verdict: `行限序列凶注记 ${badCnt} 条多于吉注记 ${goodCnt} 条：命好身吉若行限不好却不作发福论之，葢命好不如限好`,
      quote: MX_QUOTE,
    });
  } else if (goodCnt > badCnt) {
    notes.push({
      rule: '身命限三者相扶',
      ageRange: '',
      verdict: `行限序列吉注记 ${goodCnt} 条多于凶注记 ${badCnt} 条：如身命好行限又好方是好命，葢命为魂身为魄限为血气三者须要相扶（命身吉凶维度语料未述结构化判据，仅以行限吉凶比对登记）`,
      quote: MX_QUOTE,
    });
  }
  return notes;
}
