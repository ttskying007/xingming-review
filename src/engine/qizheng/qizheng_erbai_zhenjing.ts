/**
 * 二百字真经首批（B2227）——《星学大成》L1734-L1788 四条注记级实装
 * 语源：主居退留(L1734-35) 母居退留(L1736-37) 日月争权(L1785-86) 禄嫌冲破(L1787-88)
 * 注记级不评分；「留」单态无独立标志，退留泛化=isRetrograde（诚实登记）；
 * 「余曜难救」「合照三合」全判据诚实不装。
 */
import type { StarPosition } from "../types.ts";
import { STAR_ELEMENTS_MAP, ELEMENT_GENERATES_MAP } from "./wuxing_constants.ts"; // B3004：纯表拆出

export interface ErbaiNote {
  rule: string;
  verdict: string;
  quote: string;
}

export const QUOTE_ZHUTUILIU = '观星以迟留顺逆为最急主星尤闗利害入顺度则平生作事顺快有福如入退留一生作事进寸退尺兼为人不刚果流于慈懦者有矣';
export const QUOTE_MUTUILIU = '生我者为母如入退留则是欲生我而不力也';
export const QUOTE_RIYUE = '如日为命主夜生本无光或与月同宫或见三合月为命主日生本无光或日同宫或合照是自争权无成于福气';
export const QUOTE_LU = '如甲坐人禄在寅立命在申禄当头为命冲破终是艰难奔走限逢之亦然余仿此';
// B2229 续装三条引语
export const QUOTE_MUKE = '如土为主火为母若火不来生土却与金同行则所恃之母气反与金相战纵有力以及火子亦少减矣';
export const QUOTE_SHAKE = '如人行险阻而遇贼必先将奴仆杀伤而本主得免也如木为主金为煞金不尅木而与炁同行是与炁相敌而力不及木矣而本主之木得自旺也';
export const QUOTE_ERMU = '如木星见水孛或临本宫三合独见方为福若同见二母争权反为祸余仿此';
// B2231 续装引语
export const QUOTE_YUNU = '如木为星炁为奴木主与炁同非享福发财之命甚则早夭若生年带煞十凶八九';
export const QUOTE_SHUIHUO = '如水命火同在命或三合或十五度之内相照虽火受水尅火亦不宁其势俱败余仿此';
// B2233 续装引语
export const QUOTE_XICHEN = '如子午卯酉四正之地为日月之垣独酉为西沉之地若日月居其上终无显达';
export const QUOTE_BANGMU = '如土为命主火为土母月火同宫不以伤身论又如命在辰金为主土为母身与土同行不以蚀月论乃富贵格局';
export const QUOTE_NUZEI = '如寅亥木为主炁为奴星若炁与月同行或傍其人必孤又如子丑土为主计为奴若计与月同行或傍其人必受刑伤不然必夭余仿此';
// B2235 续装引语
export const QUOTE_TONGSHI = '如立命在子不问主星客星但有水火同垣金木同位虽彼自相战尅与命宫不相干终是窘我室庐祸起萧墙之内也';
export const QUOTE_POJIA = '凡论命必殿驾为先假如甲辰生嵗驾在辰金为驾主辰酉立命金为命主若有火罗飞入辰宫乃为害曜破驾必贱人也余仿此';
export const QUOTE_XIANGBEI = '如立命戌火主入丑宫躔斗九度又有木躔斗十此谓之向发福必大若火斗十木躔斗九谓之背虽发亦轻';
// 余奴星映射（金无余气诚实跳过）
const YUNU_STAR: Record<string, string> = { 木: '紫气', 火: '罗睺', 土: '计都', 水: '月孛' };

// 年干禄位（甲禄在寅…癸禄在子）
const LU_POSITIONS: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

// 六冲
const CHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

export function assessErbaiZhenjing(input: {
  stars: Record<string, StarPosition>;
  mingDuRuler: string;
  isDaytime: boolean;
  mingGongName: string;
  yearGan: string;
    yearZhi?: string;
}): ErbaiNote[] {
  const notes: ErbaiNote[] = [];
  const { stars, mingDuRuler, isDaytime, mingGongName, yearGan } = input;
  if (!mingDuRuler) return notes;

  // 1. 主居退留余曜难救
  const zhu = stars[mingDuRuler];
  if (zhu?.isRetrograde) {
    notes.push({
      rule: '主居退留余曜难救',
      verdict: '命度主' + mingDuRuler + '入退留，一生作事进寸退尺（退留泛化=isRetrograde，「留」单态不可判诚实登记；余曜难救全判不装）',
      quote: QUOTE_ZHUTUILIU,
    });
  }

  // 2. 母居退留为福不力
  const zhuEl = STAR_ELEMENTS_MAP[mingDuRuler];
  if (zhuEl) {
    const muEl = Object.keys(ELEMENT_GENERATES_MAP).find((e) => ELEMENT_GENERATES_MAP[e] === zhuEl);
    if (muEl) {
      const muStars = Object.keys(STAR_ELEMENTS_MAP).filter((n) => STAR_ELEMENTS_MAP[n] === muEl);
      const muRetro = muStars.filter((n) => stars[n]?.isRetrograde);
      if (muRetro.length > 0) {
        notes.push({
          rule: '母居退留为福不力',
          verdict: '母星（' + muEl + '：' + muRetro.join('、') + '）入退留，欲生我而不力（同五行多星任一逆行即注记，工程口径）',
          quote: QUOTE_MUTUILIU,
        });
      }
    }
  }

  // 3. 日月争权到底无光
  const sun = stars['太阳'];
  const moon = stars['太阴'];
  if ((mingDuRuler === '太阳' || mingDuRuler === '太阴') && sun && moon) {
    const sameGong = sun.palaceName === moon.palaceName;
    if (sameGong) {
      if (mingDuRuler === '太阳' && !isDaytime) {
        notes.push({
          rule: '日月争权到底无光',
          verdict: '日为命主夜生而与月同宫，是自争权无成于福气（三合合照口径未装，同宫级）',
          quote: QUOTE_RIYUE,
        });
      } else if (mingDuRuler === '太阴' && isDaytime) {
        notes.push({
          rule: '日月争权到底无光',
          verdict: '月为命主日生而与日同宫，是自争权无成于福气（三合合照口径未装，同宫级）',
          quote: QUOTE_RIYUE,
        });
      }
    }
  }

  // 4. 禄嫌冲破衣食艰难
  const luPos = LU_POSITIONS[yearGan];
  if (luPos && mingGongName && CHONG[luPos] === mingGongName) {
    notes.push({
      rule: '禄嫌冲破衣食艰难',
      verdict: yearGan + '年禄在' + luPos + '，立命在' + mingGongName + '禄当头为命冲破，终是艰难奔走',
      quote: QUOTE_LU,
    });
  }

  // 5. 母尅于用福力潜消（B2229）
  if (zhuEl) {
    const muEl2 = Object.keys(ELEMENT_GENERATES_MAP).find((e) => ELEMENT_GENERATES_MAP[e] === zhuEl);
    if (muEl2) {
      const OVERCOMES: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
      const keMuEl = OVERCOMES[muEl2]; // 克母五行
      const muStarsAll = Object.keys(STAR_ELEMENTS_MAP).filter((n) => STAR_ELEMENTS_MAP[n] === muEl2);
      const keMuStars = Object.keys(STAR_ELEMENTS_MAP).filter((n) => STAR_ELEMENTS_MAP[n] === keMuEl);
      const clashing = muStarsAll.some((m) => stars[m] && keMuStars.some((k) => stars[k] && stars[k].palaceName === stars[m].palaceName));
      if (clashing) {
        notes.push({
          rule: '母尅于用福力潜消',
          verdict: '母星（' + muEl2 + '）与克母星（' + keMuEl + '）同宫，所恃之母气反与' + keMuEl + '相战（原文特例=土命火母金克火，全泛化为工程口径）',
          quote: QUOTE_MUKE,
        });
      }
    }
  }

  // 6. 煞尅于奴本主自旺（B2229）
  if (zhuEl && YUNU_STAR[zhuEl]) {
    const OVERCOME_BY: Record<string, string> = { 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' };
    const shaEl = OVERCOME_BY[zhuEl]; // 克我者（煞）
    const shaStars = Object.keys(STAR_ELEMENTS_MAP).filter((n) => STAR_ELEMENTS_MAP[n] === shaEl);
    const yunuName = YUNU_STAR[zhuEl];
    const yunu = stars[yunuName];
    const withSha = yunu && shaStars.some((s) => stars[s] && stars[s].palaceName === yunu.palaceName);
    if (withSha) {
      notes.push({
        rule: '煞尅于奴本主自旺',
        verdict: '煞星（' + shaEl + '）与余奴' + yunuName + '同宫，煞与余奴相敌力不及主，本主得自旺（原文特例=木命金煞炁同宫；金命无余气诚实跳过）',
        quote: QUOTE_SHAKE,
      });
    }
  }

  // 7. 二母争权姑息太过（B2229，L1779-1780）
  if (zhuEl) {
    const muEl3 = Object.keys(ELEMENT_GENERATES_MAP).find((e) => ELEMENT_GENERATES_MAP[e] === zhuEl);
    if (muEl3) {
      const muStars3 = Object.keys(STAR_ELEMENTS_MAP).filter((n) => STAR_ELEMENTS_MAP[n] === muEl3 && stars[n]);
      const gongCount: Record<string, number> = {};
      for (const m of muStars3) {
        const pn = stars[m].palaceName;
        gongCount[pn] = (gongCount[pn] || 0) + 1;
      }
      if (Object.values(gongCount).some((c) => c >= 2)) {
        notes.push({
          rule: '二母争权姑息太过',
          verdict: '母星（' + muEl3 + '）两颗同宫，二母争权反为祸（原文特例=木命水孛同宫；三合口径未装同宫级）',
          quote: QUOTE_ERMU,
        });
      }
    }
  }

  // 8. 余奴犯主纵吉为凶（B2231，L1755）
  if (zhuEl && YUNU_STAR[zhuEl]) {
    const zhu = stars[mingDuRuler];
    const yunuName2 = YUNU_STAR[zhuEl];
    const yunu2 = stars[yunuName2];
    if (zhu && yunu2 && zhu.palaceName === yunu2.palaceName) {
      notes.push({
        rule: '余奴犯主纵吉为凶',
        verdict: '命主星与余奴' + yunuName2 + '同宫，非享福发财之命（原文特例=木主与炁同；生年带煞加重十凶八九不装；与 cross_system_integration 相位标签机制为异域）',
        quote: QUOTE_YUNU,
      });
    }
  }

  // 9. 水火相战其势俱败（B2231，L1784）
  if (zhuEl === '水') {
    const huoxing = stars['火星'];
    if (huoxing && huoxing.palaceName === mingGongName) {
      notes.push({
        rule: '水火相战其势俱败',
        verdict: '水命而火星同在命宫，虽火受水尅火亦不宁其势俱败（三合十五度相照口径未装，同宫级）',
        quote: QUOTE_SHUIHUO,
      });
    }
  }

  // 10. 四正日月最怕西沉（B2233，L1806）
  for (const nm of ['太阳', '太阴']) {
    if (stars[nm] && stars[nm].palaceName === '酉') {
      notes.push({
        rule: '四正日月最怕西沉',
        verdict: nm + '居酉为西沉之地终无显达（原文四正为日月之垣独酉西沉）',
        quote: QUOTE_XICHEN,
      });
      break;
    }
  }

  // 11. 安身傍母福禄尤佳（B2233，L1810）
  if (zhuEl) {
    const muEl4 = Object.keys(ELEMENT_GENERATES_MAP).find((e) => ELEMENT_GENERATES_MAP[e] === zhuEl);
    if (muEl4) {
      const muStars4 = Object.keys(STAR_ELEMENTS_MAP).filter((n) => STAR_ELEMENTS_MAP[n] === muEl4 && stars[n]);
      const yue = stars['太阴'];
      if (yue && muStars4.some((m) => stars[m].palaceName === yue.palaceName)) {
        notes.push({
          rule: '安身傍母福禄尤佳',
          verdict: '母星（' + muEl4 + '）与太阴（身）同宫乃富贵格局（身与母星同行）',
          quote: QUOTE_BANGMU,
        });
      }
    }
  }

  // 12. 奴贼临身妻儿必尅（B2233，L1812）
  if (zhuEl && YUNU_STAR[zhuEl]) {
    const yunuName3 = YUNU_STAR[zhuEl];
    const yunu3 = stars[yunuName3];
    const yue2 = stars['太阴'];
    if (yunu3 && yue2 && yunu3.palaceName === yue2.palaceName) {
      notes.push({
        rule: '奴贼临身妻儿必尅',
        verdict: '余奴' + yunuName3 + '与太阴（身）同宫主孤或刑伤（原文特例=炁与月同行/计与月同行；「或傍」三合照会口径未装同宫级）',
        quote: QUOTE_NUZEI,
      });
    }
  }

  // 13. 同室操戈必遭祸变（B2235，L1818）
  if (mingGongName) {
    const gongStars = Object.keys(stars).filter((n) => stars[n].palaceName === mingGongName);
    const hasShuiHuo = gongStars.includes('水星') && gongStars.includes('火星');
    const hasJinMu = gongStars.includes('金星') && gongStars.includes('木星');
    if (hasShuiHuo || hasJinMu) {
      notes.push({
        rule: '同室操戈必遭祸变',
        verdict: '命宫内' + (hasShuiHuo ? '水火同垣' : '金木同位') + '，彼自相战尅，祸起萧墙之内（不问主星客星）',
        quote: QUOTE_TONGSHI,
      });
    }
  }

  // 14. 飞星破驾终是废人（B2235，L1820）
  if (yearGan) {
    const jiaZhi = (input.yearZhi || '') as string;
    if (jiaZhi) {
      const huoluo = ['火星', '罗睺'].filter((n) => stars[n] && stars[n].palaceName === jiaZhi);
      if (huoluo.length > 0) {
        notes.push({
          rule: '飞星破驾终是废人',
          verdict: '火罗飞入嵗驾' + jiaZhi + '宫（' + huoluo.join('、') + '），为害曜破驾（驾主星推法原文仅举甲辰例，全泛化=火罗入年支驾宫；殿驾优先级体系未全装）',
          quote: QUOTE_POJIA,
        });
      }
    }
  }

  // 15. 相顺相生当观向背（B2235，L1826）
  if (zhuEl) {
    const zhuStar = stars[mingDuRuler];
    const muEl5 = Object.keys(ELEMENT_GENERATES_MAP).find((e) => ELEMENT_GENERATES_MAP[e] === zhuEl);
    if (zhuStar && muEl5) {
      const muStars5 = Object.keys(STAR_ELEMENTS_MAP).filter((n) => STAR_ELEMENTS_MAP[n] === muEl5 && stars[n]);
      for (const m of muStars5) {
        const ms = stars[m];
        if (ms.mansionName && ms.mansionName === zhuStar.mansionName) {
          const xiang = ms.mansionDegreeIn宿 > zhuStar.mansionDegreeIn宿;
          notes.push({
            rule: '相顺相生当观向背',
            verdict: '命主星与母星' + m + '同躔' + zhuStar.mansionName + '宿，' + (xiang ? '母度在后相向，发福必大' : '母度在前相背，虽发亦轻（同宿度比较口径；异宿照临未装）'),
            quote: QUOTE_XIANGBEI,
          });
          break;
        }
      }
    }
  }

  return notes;
}
