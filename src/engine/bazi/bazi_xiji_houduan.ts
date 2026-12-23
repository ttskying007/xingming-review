/**
 * B1913 喜忌总论后段四条（《三命通会》喜忌篇总论，语料 flat 389655~389900 语块）
 *
 * 语证原文（四条总纲+注）：
 * 【闉实亦由于火土
 *   火生土意最良最实气象自然固聚必是敦厚务本利名安享处世游优却非驾空建功立业者】
 * 【流行俱借于根源
 *   大凡流年运限从容不经风波成败者盖由根基元有得力贵气引行嵗运赞助不坏有所凭藉也】
 * 【聪明无非徳秀晦懒总爲休囚
 *   徳秀如申子辰月壬癸为徳丙辛为秀带此多是文业通达聪明晓事之人余局例此
 *   休囚废死者天时也死败墓絶者五行也如满局俱带此等气数一生谋望无成退悔藏拙
 *   若兼孤气出俗作林泉人也】
 * 【偏气俱强而鄙俗本源失托则漂流
 *   如八字纯阴纯阳柱中因欠合神财宫等贵用神既偏且强又能刑出冲飞之物来者
 *   皆为偏气所致虽豪亦俗非俊秀才噐矣日主象则无党可就气则无贵可乘
 *   柱中多系闲神慢煞兼有刑尅冲窃散漫之气此等懒散驰逐多谋少立】
 *
 * 实装口径（诚实化：原文定性描述，取可判结构条件简化）：
 *  - 闉实①：日主为土（或火土相生结构：火干明透生土日主），气象固聚（日主通根≥2）
 *    → 敦厚务本利名安享注记；「却非驾空建功立业」=柱中无食伤吐秀明透
 *  - 流行②：根基得力贵气（财官印）明透且日主通根≥2（有凭藉）→ 流年运限从容注记
 *  - 聪明③a：月支三合组查德秀（MONTH_GAN_TABLE 单源 B1735），德/秀干明透柱中
 *    → 文业通达聪明晓事注记（德秀冲克减力由 B1755 assessDexiuChongya 复验，不重表）
 *  - 聪明③b：满局休囚（日主通根=0 且柱无印比扶身）或日支坐死墓绝 → 谋望无成退悔藏拙注记
 *  - 偏气④：八字纯阴或纯阳（四干全阴/全阳）+欠合神（柱无六合组）+财官贵用偏强（偏财/七杀强显）
 *    → 虽豪亦俗非俊秀才器注记
 */
import { MONTH_GAN_TABLE, GAN_MAP } from './shensha_calc.ts';
import { CLASH_MAP, LIU_HE } from '../constants.ts';
import { XUN_KONGWANG, getXunName } from './bazi_kongwang.ts';

const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const TIANGAN_IDX = (g: string) => TIANGAN.indexOf(g);

const KE: Readonly<Record<string, string>> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
/** 我生者（食伤方向） */
const SHENG: Readonly<Record<string, string>> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

function shiShenOf(other: string, dayGan: string): string {
  const wo = GAN_WUXING[dayGan];
  const ta = GAN_WUXING[other];
  const sameYY = TIANGAN_IDX(other) % 2 === TIANGAN_IDX(dayGan) % 2;
  if (ta === wo) return sameYY ? '比肩' : '劫财';
  if (KE[ta] === wo) return sameYY ? '七杀' : '正官';
  if (KE[wo] === ta) return sameYY ? '偏财' : '正财';
  if (SHENG[wo] === ta) return sameYY ? '食神' : '伤官';
  return sameYY ? '偏印' : '正印';
}

/** 通根表（B1909/B1911 同款口径） */
const TONGGEN: Readonly<Record<string, string[]>> = {
  木: ['寅', '卯', '亥', '未'], 火: ['巳', '午', '寅', '戌'],
  土: ['午', '巳', '寅', '戌'], 金: ['申', '酉', '巳', '丑'],
  水: ['亥', '子', '申', '辰'],
};

/** 十二长生死墓绝位（B1911 JUE_POSITION 同源口径扩展：死/墓/绝） */
const SI_MU_JUE: Readonly<Record<string, string[]>> = {
  甲: ['午', '未', '申'], 乙: ['亥', '戌', '子'] /* 阴干逆行例 */,
  丙: ['酉', '戌', '亥'], 丁: ['寅', '丑', '子'],
  戊: ['酉', '戌', '亥'], 己: ['寅', '丑', '子'],
  庚: ['子', '丑', '寅'], 辛: ['午', '未', '卯'],
  壬: ['卯', '辰', '巳'], 癸: ['申', '未', '午'],
};

export interface XijiHit {
  /** 条目名 */
  rank: string;
  verdict: string;
  quote: string;
}

export interface XijiHouduanReport {
  hits: XijiHit[];
  summary: string | null;
}

const Q_YS = '闉实亦由于火土';
const Q_LX = '流行俱借于根源';
const Q_CM = '聪明无非德秀，晦懒总为休囚';
const Q_PQ = '偏气俱强而鄙俗，本源失托则漂流';
const Q_DuSha = '独为煞布众辰虚张声势，一种贵由三处分散英灵';
const Q_LuRen = '身强露刃翻宜聚敛营营';
const Q_CaiKu = '财居库地，身入衰乡，性能鄙吝，气亦猥慵';
const Q_MuHuo = '木遇学堂，火临生地，文既精华，志尤倨傲';
const Q_SHUIHUO = '水火动摇，是非林里立身；木金和协，义礼门庭发财';
const Q_KANLI = '坎离交会，老醉秦楼；象类清幽，竟登仙府';
const Q_KUIGANG = '魁罡权重，却害六亲';
const Q_YIMA = '驿马得我克他生，尽发外邦之禄';
const Q_MASHANG = '马上空亡，每遇异路之财帛';
const Q_TAOHUA = '桃花簪主恣风情，破碎朝元宜落魄';
const Q_WANGREN = '旺刃不兼余煞，偏好异端';
const Q_CHONGJIA = '才伤用气抱怨嗟呼，重驾身强妄为狂荡';
const Q_BAIHU = '白虎兼刃，骂杀时人';
const Q_HUAGAI = '华盖自墓，享于清福';
const Q_SHIWEI = '十恶大败，犯此日生者主贫贱';
const Q_SHUIHUO_XIANG = '水火之象，轻清则文章异术';
const Q_JINTU = '金土之源，气老则财库楼残';
const Q_QUANSHI = '华盖墓神，天月德合，泉石家风';
const Q_TUNYAN = '吞啖势繁，非偏房定乏乳哺';
const Q_WENXUE = '论文学业特精英，长生德秀';
const Q_QI_BIJIAN = '妻遇比肩旺夺，非是良人';
const Q_LIUJIA = '娶婚却因服讼类，明六干';
const Q_YINCUO = '犯此日多因孝服官讼二事临逼结婚';
const Q_CHONGBAI = '重拜双生，己亥带支干同类';
const Q_WUYI = '巫医酒色，亡劫犯咸池贵人';
const Q_ZIYI = '支隔合冲二方，此格多应自缢合兼河井';
const Q_GONGJIANG = '拱将拱座并拱印，必是贵人';
const Q_SIGAN_TIANYI = '四干天乙临华葢旷世清高';
const Q_SIMIAN = '四面宣明旺相内廷食禄';
const Q_JINSHUI = '金水文华而防萃土金阜富以成高';
const Q_DENGJIN = '登金歩玉贵人头上带官星';
const Q_HANYUAN = '翰苑标名定禀乾坤瑞气';
const Q_KUIGANG_JIA = '魁罡才逢夹贵风宪提刑';
const Q_YINYANG_PIANYONG = '阴阳偏用贵崇极品之尊';
const Q_SUIJIA_LUMA = '嵗驾禄马带财官英雄超迈';
const Q_YONGZHUO = '用拙而运扶枯鳞济水用强而运拙曲港行舟';
const Q_ROUruo = '柔弱偏枯小人之象刚健中正君子之风';
const Q_HANBAO = '过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾';
const Q_ZHISHI = '过于执实事难显豁过于清冷思有凄凉';
const Q_TIANDI = '天地包藏神得用显豁胸襟';
const Q_FENGLEI = '风雷激烈贵无飞姓字';
const Q_ZEIDI = '贼地成家贼乱家亡身必丧';
const Q_YOUQING = '过于有情志无远达';
const Q_CHUNYANG = '纯阳地户包阴兵权显赫';
const Q_DUHU = '独虎天门带木台阁清高';
const Q_XUEMA = '学堂逢驿马山斗文章';
const Q_XIANCHI = '日主坐咸池江湖花酒';
const Q_FUMAN = '福满须防有祸凶多未必无祯';
const Q_MAJIAN = '马头带箭生于秦而死于楚马后加鞭朝乎北而暮乎南';
const Q_XINGQING = '性灵形寝多因浊里流清貌俊心葢是清中涵浊';
const Q_YIJIANG = '一将当关羣邪自服';
const Q_ZHONGXIONG = '众凶尅主只力难胜';
const Q_CONGHUA = '脱此辈忌见此辈化斯神喜见斯神';
const Q_YIMA_WUJ = '驿马无缰南北东西之客';
const Q_TAOHUA_SHA = '桃花带煞娼优隶卒之徒';
const Q_MUZI = '母子有终始之靠夫妻得生死相依';
const Q_SHUANGYAN = '双眼无瞳火土干癸水';
const Q_DACHANG = '大肠有病丙丁尅损庚金';
const Q_SHINIU_1949 = '土行湿地而倾根伯牛有恨火值炎天而得局顔子无忧';
const Q_SHUIFAN_1949 = '水泛木浮死无棺椁火炎土燥生受孤单';
const Q_QIDUO_1949 = '妻多力弱花粉生涯马弱比多形骸飘泊';

/**
 * 后段四条评估：命中即登记（定性注记——诚实化）。
 * @param pillars 四柱 [{gan,zhi}]（顺序：年月日时）
 * @param dayGan 日干
 */
export function assessXijiHouduan(
  pillars: Array<{ gan: string; zhi: string }>,
  dayGan: string,
): XijiHouduanReport {
  const empty: XijiHouduanReport = { hits: [], summary: null };
  if (pillars.length < 4 || !GAN_WUXING[dayGan]) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherPillars = pillars.filter((_, i) => i !== 2);
  const otherZhis = zhis.filter((_, i) => i !== 2);
  const nianZhi = zhis[0];
  const xunName = getXunName(dayGan, zhis[2]);
  const kongwangSet = new Set<string>(XUN_KONGWANG[xunName] ?? []);
  const otherGans = gans.filter((g, i) => i !== 2 && g !== dayGan);
  const hits: XijiHit[] = [];
  const wo = GAN_WUXING[dayGan];
  const tonggenCount = (TONGGEN[wo] || []).filter((z) => zhis.includes(z)).length;

  // ── 闉实①：火土敦厚（火生土意最良最实，气象自然固聚）──
  if (wo === '土') {
    const huoGans = otherGans.filter((g) => GAN_WUXING[g] === '火');
    const shiGans = otherGans.filter((g) => {
      const ss = shiShenOf(g, dayGan);
      return ss === '食神' || ss === '伤官';
    });
    if (huoGans.length > 0 && tonggenCount >= 2) {
      hits.push({
        rank: '闉实火土',
        verdict: '火生土意最良最实（' + huoGans.join('') + '火明透生' + dayGan + '土）气象自然固聚（通根' + tonggenCount + '处）——必是敦厚务本利名安享处世游优'
          + (shiGans.length === 0 ? '；柱无食伤吐秀——却非驾空建功立业者' : ''),
        quote: Q_YS,
      });
    }
  }

  // ── 流行②：根基得力贵气引行岁运（流年运限从容不经风波）──
  const yinGans = otherGans.filter((g) => {
    const ss = shiShenOf(g, dayGan);
    return ss === '正印' || ss === '偏印';
  });
  const guanGans = otherGans.filter((g) => shiShenOf(g, dayGan) === '正官');
  const caiGans = otherGans.filter((g) => {
    const ss = shiShenOf(g, dayGan);
    return ss === '正财' || ss === '偏财';
  });
  if ((guanGans.length > 0 || yinGans.length > 0) && tonggenCount >= 2) {
    hits.push({
      rank: '流行根源',
      verdict: '根基元有得力贵气（' + [guanGans.length > 0 ? '官星' : null, yinGans.length > 0 ? '印绶' : null].filter(Boolean).join('') + '明透）而日主通根' + tonggenCount + '处有所凭藉——流年运限从容不经风波成败，岁运赞助不坏',
      quote: Q_LX,
    });
  }

  // ── 聪明③a：德秀明透（申子辰月壬癸为德丙辛为秀，余局例此）──
  const monthZhi = zhis[1];
  const deGans = ((MONTH_GAN_TABLE.dexiu_de as Record<string, string[]>)[monthZhi] ?? []);
  const xiuGans = ((MONTH_GAN_TABLE.dexiu_xiu as Record<string, string[]>)[monthZhi] ?? []);
  const hitDe = gans.filter((g, i) => i !== 2 && deGans.includes(g));
  const hitXiu = gans.filter((g, i) => i !== 2 && xiuGans.includes(g));
  if (hitDe.length > 0 || hitXiu.length > 0) {
    hits.push({
      rank: '德秀聪明',
      verdict: '德秀带之（' + monthZhi + '月德' + deGans.join('') + '秀' + xiuGans.join('') + '，柱见德' + (hitDe.join('') || '无') + '秀' + (hitXiu.join('') || '无') + '）——多是文业通达聪明晓事之人（冲克减力另见复验）',
      quote: Q_CM,
    });
  }

  // ── 聪明③b：满局休囚（通根=0 无印比）或日坐死墓绝 → 谋望无成退悔藏拙 ──
  const biJieGans = otherGans.filter((g) => {
    const ss = shiShenOf(g, dayGan);
    return ss === '比肩' || ss === '劫财';
  });
  const smj = SI_MU_JUE[dayGan] || [];
  const dayOnSMJ = smj.includes(zhis[2]);
  if (tonggenCount === 0 && biJieGans.length === 0 && yinGans.length === 0) {
    hits.push({
      rank: '休囚晦懒',
      verdict: '满局休囚废死之气（日主无通根、柱无印比扶身' + (dayOnSMJ ? '，日支复坐死墓绝' : '') + '）——一生谋望无成退悔藏拙',
      quote: Q_CM,
    });
  }

  // ── 偏气④：纯阴纯阳+欠合神+偏强用神（偏财/七杀）→ 虽豪亦俗 ──
  const allYin = gans.every((g) => TIANGAN_IDX(g) % 2 === 1);
  const allYang = gans.every((g) => TIANGAN_IDX(g) % 2 === 0);
  const hasHe = zhis.some((z) => (LIU_HE as Record<string, string>)[z] && zhis.includes((LIU_HE as Record<string, string>)[z]));
  const pianGans = otherGans.filter((g) => {
    const ss = shiShenOf(g, dayGan);
    return ss === '偏财' || ss === '七杀';
  });
  if ((allYin || allYang) && !hasHe && pianGans.length >= 2) {
    hits.push({
      rank: '偏气鄙俗',
      verdict: (allYin ? '八字纯阴' : '八字纯阳') + '柱中欠合神（四支无六合组），偏用神既偏且强（偏财/七杀' + pianGans.join('') + '明透）——皆为偏气所致，虽豪亦俗非俊秀才器',
      quote: Q_PQ,
    });
  }

  // ── B1917 续段⑤：独煞布众辰（一位虚张声势）vs 贵气分散（密云不雨）──
  const shaGans = otherGans.filter((g) => shiShenOf(g, dayGan) === '七杀');
  const zhengGuanAll = otherGans.filter((g) => shiShenOf(g, dayGan) === '正官');
  if (shaGans.length === 1 && zhengGuanAll.length === 0) {
    hits.push({
      rank: '独煞虚张',
      verdict: '只一位之煞（' + shaGans.join('') + '）布向诸处，力自轻疏——虚张声势，有口无心，过望大节力小任重',
      quote: Q_DuSha,
    });
  } else if (zhengGuanAll.length >= 2) {
    hits.push({
      rank: '贵气分散',
      verdict: '一件贵气（正官' + zhengGuanAll.join('') + '二三处皆有）不能精专——如密云不雨，秀而不实，多学少成',
      quote: Q_DuSha,
    });
  }

  // ── B1917 续段⑥：身强露刃翻宜聚敛（我力既专财神有情）──
  if (tonggenCount >= 3 && biJieGans.length > 0 && caiGans.length > 0) {
    hits.push({
      rank: '露刃聚敛',
      verdict: '身强力健（通根' + tonggenCount + '处）我力既专，财神有情（' + caiGans.join('') + '明透）而刃露（劫财' + biJieGans.join('') + '）——反宜刃露，盖我能执夺归敛其物，善能聚财',
      quote: Q_LuRen,
    });
  }

  // ── B1917 续段⑦：财居库地身入衰乡（欠刑冲开激）→ 性能鄙吝 ──
  const KU_BY_WX: Readonly<Record<string, string>> = { 火: '戌', 水: '辰', 金: '丑', 木: '未' };
  if (caiGans.length > 0) {
    const caiWx = GAN_WUXING[caiGans[0]];
    const kuZhi = KU_BY_WX[caiWx];
    const hasKu = kuZhi ? zhis.includes(kuZhi) : false;
    // 欠刑冲开激：柱中无与库支相冲之支（辰↔戌 丑↔未）
    const CHONG_KU: Readonly<Record<string, string>> = { 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
    const kaiJi = kuZhi && zhis.includes((CHONG_KU as Record<string, string>)[kuZhi]);
    if (hasKu && !kaiJi && tonggenCount <= 1) {
      hits.push({
        rank: '财库悭鄙',
        verdict: '财神遇库（' + caiGans.join('') + '财库于' + kuZhi + '）闲藏既欠刑冲开激，况身弱（通根' + tonggenCount + '处）——度量悭鄙器宇少豁达',
        quote: Q_CaiKu,
      });
    }
  }

  // ── B1917 续段⑧：木遇学堂火临生地（文明居生旺）→ 文既精华志尤倨傲 ──
  if (wo === '木' || wo === '火') {
    const shengWang = (TONGGEN[wo] || []).filter((z) => zhis.includes(z));
    const wenMing = otherGans.filter((g) => {
      const ss = shiShenOf(g, dayGan);
      return ss === '食神' || ss === '伤官';
    });
    if (shengWang.length >= 2 && wenMing.length > 0) {
      hits.push({
        rank: '木火倨傲',
        verdict: '木火文明之象居生旺之位（' + shengWang.join('') + '）主文学疏通才能雄健（食伤' + wenMing.join('') + '吐秀）——但木火炎上之气，不顾细节不能屈下，倨傲骄忽',
        quote: Q_MuHuo,
      });
    }
  }

  // ── B1919 续段⑨：水火动摇（水/火日主+对方五行明透）vs 木金和协（木金并存得中）──
  const ganWxSet = new Set(otherGans.map((g) => GAN_WUXING[g]));
  if (wo === '水' && ganWxSet.has('火')) {
    hits.push({
      rank: '水火动摇',
      verdict: '水火乃人间之动物（水日主柱见火干明透）——多惹是非唇吻，立身为事每于闹里出头斗喋之中着脚（吉则有决断之机，凶则有不雅之号）',
      quote: Q_SHUIHUO,
    });
  } else if (wo === '火' && ganWxSet.has('水')) {
    hits.push({
      rank: '水火动摇',
      verdict: '水火乃人间之动物（火日主柱见水干明透）——多惹是非唇吻，立身为事每于闹里出头斗喋之中着脚',
      quote: Q_SHUIHUO,
    });
  } else if (wo === '木' && ganWxSet.has('金')) {
    // 木金和协：金克木——我若尅彼为交错无情（金为主），此处木日主受金克，
    // 「金木无偏倚气和得中」取金木并存且日主通根≥2（有气不受凌）
    if (tonggenCount >= 2) {
      hits.push({
        rank: '木金和协',
        verdict: '金木无偏倚气和得中（木日主通根' + tonggenCount + '处柱见金）阴阳相配相济——必务本实，获道义之财，义礼门庭发财',
        quote: Q_SHUIHUO,
      });
    }
  }

  // ── B1919 续段⑩：坎离交会（子午干神钩合：戊合子中癸/壬会午中丁…原文壬子戊午/戊癸合/丁壬合）──
  const hasZi = zhis.includes('子');
  const hasWu = zhis.includes('午');
  const hookPairs: string[] = [];
  if (hasZi && hasWu) {
    // 原文：壬子/戊午同现，或戊癸合（戊合子中癸），或丁壬合（丁合壬/壬合午中丁）
    const ganSet = new Set(gans);
    if (ganSet.has('壬') && ganSet.has('子') && ganSet.has('戊') && ganSet.has('午')) hookPairs.push('壬子戊午干神钩合');
    if (ganSet.has('戊') && ganSet.has('癸')) hookPairs.push('戊癸合');
    if (ganSet.has('丁') && ganSet.has('壬')) hookPairs.push('丁壬合');
    if (hookPairs.length > 0) {
      hits.push({
        rank: '坎离交会',
        verdict: '子午上有干神钩合（' + hookPairs.join('、') + '）水火有情——至老迷恋（清则风流，浊则卑贱）',
        quote: Q_KANLI,
      });
    }
  }

  // ── B1919 续段⑪：魁罡权重（庚辰/庚戌/壬辰/戊戌 四魁罡日，权重却害六亲）──
  const KUIGANG_DAYS = ['庚辰', '庚戌', '壬辰', '戊戌'];
  if (KUIGANG_DAYS.includes(dayGan + zhis[2])) {
    hits.push({
      rank: '魁罡权重',
      verdict: '日坐魁罡（' + dayGan + zhis[2] + '）辰为天罡戌为天魁最有权威力量——但孤克之气太重未免妨害六亲',
      quote: Q_KUIGANG,
    });
  }

  // ── B1921 续段⑫：驿马得我克他生（驿马支位干为我克或生我→远方外财发越）──
  const YIMA_BY_ZHI: Record<string, string> = { 申: '寅', 寅: '申', 巳: '亥', 亥: '巳' };
  const WX_OF_GAN: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const KE_BY_WO: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const SHENG_WO: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
  for (const p of otherPillars) {
    const maZhi = YIMA_BY_ZHI[p.zhi];
    if (maZhi && p.gan === dayGan) continue;
    if (maZhi) {
      const maWx = WX_OF_GAN[p.gan];
      if (maWx && (maWx === KE_BY_WO[wo] || maWx === SHENG_WO[wo])) {
        hits.push({
          rank: '驿马外邦',
          verdict: '遇马上之干（' + p.gan + '坐' + maZhi + '马）日主能克或生我——多是远方外财发越，或出外于边境得财禄',
          quote: Q_YIMA,
        });
        break;
      }
    }
  }

  // ── B1921 续段⑬：马上空亡异路财帛（驿马位坐空亡+马遁干助我）──
  if (kongwangSet.size > 0) {
    for (const p of otherPillars) {
      const maZhi = YIMA_BY_ZHI[p.zhi];
      if (maZhi && kongwangSet.has(maZhi) && WX_OF_GAN[p.gan] === SHENG_WO[wo]) {
        hits.push({
          rank: '马上空亡',
          verdict: '马上遁干得用（' + p.gan + '坐' + p.zhi + '，马位' + maZhi + '落空亡）助我——意多外方出入获外方财禄，异路非本等之财',
          quote: Q_MASHANG,
        });
        break;
      }
    }
  }

  // ── B1921 续段⑭：桃花簪主（年支桃花位再现日时+与日克窃）──
  const TAOHUA_BY_ZHI: Record<string, string> = { 申: '酉', 寅: '卯', 巳: '午', 亥: '子', 子: '酉', 辰: '酉', 酉: '午', 午: '卯', 戌: '卯', 丑: '午', 未: '子', 卯: '子' };
  const nianTao = TAOHUA_BY_ZHI[nianZhi];
  const dayTimeZhis = zhis.slice(2);
  if (nianTao && dayTimeZhis.includes(nianTao) && dayTimeZhis.includes(nianZhi)) {
    hits.push({
      rank: '桃花簪主',
      verdict: '年支' + nianZhi + '见寅午戌酉类桃花位（' + nianTao + '）重现日时又谓倒插桃花——为人风流倜傥却有贤而不贤（与日克窃方准）',
      quote: Q_TAOHUA,
    });
  }

  // ── B1921 续段⑮：旺刃不兼余煞（旺气羊刃别无余煞→刚廉正直武勇）──
  const yangRenZhi: string | undefined = GAN_MAP.yangren?.[dayGan]?.[0];
  const hasYuSha = otherZhis.some((z) => z === '巳' || z === '亥') || shaGans.length > 0;
  if (yangRenZhi && zhis.includes(yangRenZhi) && !hasYuSha) {
    hits.push({
      rank: '旺刃不兼',
      verdict: '旺气羊刃（' + dayGan + '刃在' + yangRenZhi + '）别无余煞——刚廉正直武勇（带学堂官贵者别详）',
      quote: Q_WANGREN,
    });
  }

  // ── B1923 续段⑯：重驾身强（身旺+用神当生，岁运重克→得意中反成失意）──
  const shiShangB1923 = otherGans.filter((g) => {
    const ss = shiShenOf(g, dayGan);
    return ss === '食神' || ss === '伤官';
  });
  if (tonggenCount >= 3 && yinGans.length > 0 && shiShangB1923.length > 0) {
    hits.push({
      rank: '重驾身强',
      verdict: '身旺之人如饮酒醉者（通根' + tonggenCount + '处+印食并透）——若岁运重克用神，得意中反成失意，所为狂妄兼破财产',
      quote: Q_CHONGJIA,
    });
  }

  // ── B1923 续段⑰：白虎兼刃（羊刃位与年支白虎位同宫且刑冲日辰）──
  if (yangRenZhi && zhis.includes(yangRenZhi)) {
    // 白虎：驾前十二神年支+7 位（太岁起）
    const DIZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const baiHuZhi = DIZHI12[(DIZHI12.indexOf(nianZhi) + 7) % 12];
    if (baiHuZhi === yangRenZhi) {
      hits.push({
        rank: '白虎兼刃',
        verdict: '白虎与羊刃同宫（' + nianZhi + '年白虎在' + baiHuZhi + '=刃位' + yangRenZhi + '）与日刑冲克窃——骂杀时人（在日时克年者娶妻鹘突）',
        quote: Q_BAIHU,
      });
    }
  }

  // ── B1923 续段⑱：华盖自墓（华盖位坐墓库+日主生旺和合→清福）──
  const HUAGAI_BY_ZHI: Record<string, string> = { 申: '辰', 寅: '戌', 巳: '丑', 亥: '未', 子: '辰', 辰: '辰', 酉: '丑', 午: '戌', 戌: '戌', 丑: '丑', 未: '未', 卯: '未' };
  const MUKU_BY_WX: Record<string, string> = { 木: '未', 火: '戌', 金: '丑', 水: '辰' };
  const huaZhi = HUAGAI_BY_ZHI[nianZhi];
  if (huaZhi && zhis.includes(huaZhi) && huaZhi === MUKU_BY_WX[wo] && tonggenCount >= 1) {
    hits.push({
      rank: '华盖自墓',
      verdict: '华盖（' + nianZhi + '年见' + huaZhi + '）带墓有气（墓库属本行）主福寿——享于清高之福（不至封爵之贵，或为僧道名望人）',
      quote: Q_HUAGAI,
    });
  }

  // ── B1923 续段⑲：十恶大败日（甲辰/乙巳/壬申/丙申/丁亥/庚辰/戊戌/癸亥/辛巳/己丑）──
  const SHIWEI_DAYS = ['甲辰', '乙巳', '壬申', '丙申', '丁亥', '庚辰', '戊戌', '癸亥', '辛巳', '己丑'];
  if (SHIWEI_DAYS.includes(dayGan + zhis[2])) {
    hits.push({
      rank: '十恶大败',
      verdict: '日犯十恶大败（' + dayGan + zhis[2] + '）禄入空亡之乡——兵刑缺点，仓库金银化为灰尘（须有救不完全败）',
      quote: Q_SHIWEI,
    });
  }

  // ── B1925 续段⑳：水火之象（水火既济气清→文章异术；刑冲→道法禅门）──
  const hasShuiGan = otherGans.some((g) => GAN_WUXING[g] === '水');
  const hasHuoGan = otherGans.some((g) => GAN_WUXING[g] === '火');
  if (wo === '水' && hasHuoGan) {
    hits.push({
      rank: '水火之象',
      verdict: '水火乃坎离之神有既济之造化（水日主火干明透）——气清则文章魁众，轻则术业异常',
      quote: Q_SHUIHUO_XIANG,
    });
  } else if (wo === '火' && hasShuiGan) {
    hits.push({
      rank: '水火之象',
      verdict: '水火乃坎离之神有既济之造化（火日主水干明透）——气清则文章魁众，刑冲则道德禅门',
      quote: Q_SHUIHUO_XIANG,
    });
  }

  // ── B1925 续段㉑：金土之源（金土相生成器→财库壮现；气嫩→经商手艺）──
  const tuGanCount = otherGans.filter((g) => GAN_WUXING[g] === '土').length;
  if (wo === '金' && tuGanCount > 0) {
    hits.push({
      rank: '金土之源',
      verdict: '金土之义有以贱生贵之功（金日主土干明透' + tuGanCount + '位）——气老则成就其物富藏第宅，气嫩则经商买卖手艺工作',
      quote: Q_JINTU,
    });
  }

  // ── B1925 续段㉒：华盖墓神天月德合（三件循环柱中→泉石家风宿缘求仙）──
  const HUAGAI_B1925: Record<string, string> = { 申: '辰', 寅: '戌', 巳: '丑', 亥: '未', 子: '辰', 辰: '辰', 酉: '丑', 午: '戌', 戌: '戌', 丑: '丑', 未: '未', 卯: '未' };
  const huaZhiB = HUAGAI_B1925[nianZhi];
  const deVals = [MONTH_GAN_TABLE.tiande?.[monthZhi], MONTH_GAN_TABLE.tiandehe?.[monthZhi], MONTH_GAN_TABLE.yuede?.[monthZhi], MONTH_GAN_TABLE.yuedehe?.[monthZhi]].filter(Boolean) as string[];
  const hasDe = deVals.some((v) => gans.includes(v));
  if (huaZhiB && zhis.includes(huaZhiB) && hasDe) {
    hits.push({
      rank: '泉石家风',
      verdict: '华盖墓神（' + nianZhi + '年见' + huaZhiB + '）与天月德合循环柱中——必有水边石上宿缘办道求仙至意',
      quote: Q_QUANSHI,
    });
  }

  // ── B1925 续段㉓：吞啖势繁（倒食多而有力→偏房或乏乳哺孤寡）──
  const daoShiGans = otherGans.filter((g) => {
    const ss = shiShenOf(g, dayGan);
    return ss === '偏印';
  });
  if (daoShiGans.length >= 2) {
    hits.push({
      rank: '吞啖势繁',
      verdict: '吞啖乃倒食之神（偏印' + daoShiGans.length + '位透干）倘多有力有势——非偏房定乏乳哺（孤寡六害同并更验；有印绶食神一用者仍吉）',
      quote: Q_TUNYAN,
    });
  }

  // ── B1927 续段㉔：论文学业（长生帝旺四贵处+德秀二神→文学精英）──
  // 德秀已在「德秀聪明」判据（deXiuHit）实现；此处补「德秀坐长生/帝旺位」精英升级判据
  const SIZHU_4GUI = ['长生', '帝旺'];
  const diXiuRank = hits.find((h) => h.rank === '德秀聪明');
  if (diXiuRank) {
    const shiZhi12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const changShengTable: Record<string, string> = { 甲: '亥', 乙: '午', 丙: '寅', 丁: '酉', 戊: '寅', 己: '酉', 庚: '巳', 辛: '子', 壬: '申', 癸: '卯' };
    const csZhi = changShengTable[dayGan];
    const diWangZhi = shiZhi12[(shiZhi12.indexOf(csZhi) + 6) % 12];
    if (zhis.includes(csZhi) || zhis.includes(diWangZhi)) {
      hits.push({
        rank: '论文学业',
        verdict: '长生（' + csZhi + '）/帝旺（' + diWangZhi + '）四贵处德秀二神在柱——文学才能艺术特达精专出类拔萃',
        quote: Q_WENXUE,
      });
    }
  }

  // ── B1927 续段㉕：妻遇比肩旺夺（妻干=日主正财位柱干比肩紧邻→非良人）──
  const biJianB1927 = gans.filter((g, i) => i !== 2 && g === dayGan);
  const caiZhiB = caiGans.length > 0 && biJianB1927.length > 0;
  if (caiZhiB) {
    // 比肩柱干与财柱干紧邻（柱位差=1，「相近相亲其位被占夺」）
    const biNearCai = pillars.some((p, i) => p.gan === dayGan && pillars.some((q, j) => Math.abs(i - j) === 1 && caiGans.includes(q.gan)));
    if (biNearCai) {
      hits.push({
        rank: '妻遇比肩',
        verdict: '妻财干与比肩紧邻相亲位被占夺——非是良人财因沐浴强争难辞淫浊（或娶婢妾娼妓为婚）',
        quote: Q_QI_BIJIAN,
      });
    }
  }

  // ── B1927 续段㉖：娶婚服讼六干（丙子丁丑戊寅辛卯壬辰癸巳+丙午丁未戊申辛酉壬戌癸亥 十二日柱）──
  const FUSONG_DAYS = ['丙子', '丁丑', '戊寅', '辛卯', '壬辰', '癸巳', '丙午', '丁未', '戊申', '辛酉', '壬戌', '癸亥'];
  if (FUSONG_DAYS.includes(dayGan + zhis[2])) {
    hits.push({
      rank: '娶婚服讼',
      verdict: '日犯娶婚服讼六干（' + dayGan + zhis[2] + '）——孝服官讼二事临逼结婚，成亲百日内一家忽招讼服',
      quote: Q_LIUJIA,
    });
  }

  // ── B1927 续段㉗：阴错阳差（六干柱中多者尤滥=阴错阳差；上判据同表）──
  const yinCuoCount = otherPillars.filter((p) => FUSONG_DAYS.includes(p.gan + p.zhi)).length;
  if (yinCuoCount > 0) {
    hits.push({
      rank: '阴错阳差',
      verdict: '余柱' + yinCuoCount + '位犯服讼六干——阴错阳差也（带桃花在帝旺多惹妇人官讼）',
      quote: Q_YINCUO,
    });
  }

  // ── B1929 续段㉘：重拜双生（己+亥二位/别支别干同类复现→双生或重拜父母）──
  const JI_HAI_1929 = pillars.filter((p) => (p.gan === '己' && p.zhi === '亥')).length;
  const dupPairs1929: string[] = [];
  const pairSeen1929 = new Map<string, number>();
  for (const p of pillars) {
    const k = p.gan + p.zhi;
    pairSeen1929.set(k, (pairSeen1929.get(k) ?? 0) + 1);
  }
  for (const [k, n] of pairSeen1929) if (n >= 2) dupPairs1929.push(k);
  // 干支分别同类：别柱有己干（日柱外）+别柱有亥支
  const hasJiGan = otherGans.includes('己');
  const hasHaiZhi = otherZhis.includes('亥');
  if (JI_HAI_1929 >= 1 || dupPairs1929.length >= 1 || (hasJiGan && hasHaiZhi)) {
    hits.push({
      rank: '重拜双生',
      verdict: '命带己亥（' + JI_HAI_1929 + ' 位）或支干同类复现（' + (dupPairs1929.join('/') || '干支同类') + '）——必是双生或重拜父母',
      quote: Q_CHONGBAI,
    });
  }

  // ── B1929 续段㉙：巫医酒色（亡神+劫煞/咸池二位主领→九流之人；贵人德神财官生旺者庶防）──
  // 亡神：寅午戌见巳；劫煞：寅午戌见亥（三合局绝位）；咸池：寅午戌见卯（同桃花表）
  const SANHE_WANG_1929: Record<string, string> = { 寅: '寅', 午: '寅', 戌: '寅', 申: '申', 子: '申', 辰: '申', 巳: '巳', 酉: '巳', 丑: '巳', 亥: '亥', 卯: '亥', 未: '亥' };
  const wangIdx = ['寅', '午', '戌', '申', '子', '辰', '巳', '酉', '丑', '亥', '卯', '未'];
  const SANG_1929: Record<string, string> = { 寅: '巳', 午: '巳', 戌: '巳', 申: '亥', 子: '亥', 辰: '亥', 巳: '申', 酉: '申', 丑: '申', 亥: '巳', 卯: '酉', 未: '酉' };
  const XIANCHI_1929: Record<string, string> = { 寅: '卯', 午: '卯', 戌: '卯', 申: '酉', 子: '酉', 辰: '酉', 巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' };
  const sanheKey = SANHE_WANG_1929[nianZhi] ?? '';
  const wangShen = sanheKey ? wangIdx.find((z) => ['寅午戌'].includes(z) === ['寅', '午', '戌'].includes(sanheKey) && z === sanheKey) ?? sanheKey : '';
  // B4004：未知三合键 ⇒ 空串（旧写法兜「亥卯未」：日支不明会被当成木局，旺神/旺宫全按卯推）
  const juKey = ['寅', '午', '戌'].includes(sanheKey) ? '寅午戌' : ['申', '子', '辰'].includes(sanheKey) ? '申子辰' : ['巳', '酉', '丑'].includes(sanheKey) ? '巳酉丑' : ['亥', '卯', '未'].includes(sanheKey) ? '亥卯未' : '';
  const wangZhiB = ({ '寅午戌': '午', '申子辰': '子', '巳酉丑': '酉', '亥卯未': '卯' } as Record<string, string>)[juKey] ?? '';
  const wangGongJu = zhis.includes(wangZhiB);
  const juStart = juKey[0];
  const wangShaB = SANG_1929[juStart] ?? '';
  const xianChiB = XIANCHI_1929[juStart] ?? '';
  const hasWangJie = zhis.includes(wangShaB); // 亡神/劫煞同诀（年支三合局取）
  const hasXianChi = zhis.includes(xianChiB);
  if (hasWangJie && hasXianChi && wangGongJu) {
    hits.push({
      rank: '巫医酒色',
      verdict: '亡神劫煞与咸池二位主领（局' + juKey + '：亡劫' + wangShaB + ' 咸池' + xianChiB + '）——师巫药术九流之人，迷花恋酒',
      quote: Q_WUYI,
    });
  }

  // ── B1929 续段㉚：自缢河井（自缢煞=戌人巳/巳人戌；河井=丙子旺水/癸未东井/癸丑三河带咸池金神羊刃）──
  const ZIYI_1929 = (dayGan === '戌' ? false : zhis[2] === '巳' && nianZhi === '戌') || (zhis[2] === '戌' && nianZhi === '巳');
  const HEJING_DAYS = ['丙子', '癸未', '癸丑'];
  // 河井须兼咸池（年支局正位）/羊刃/亡神任一（原文「带咸池金神羊刃亡神多主死于水中」）
  const hejingXianChi = zhis.includes(xianChiB);
  const hejingHit = pillars.some((p) => HEJING_DAYS.includes(p.gan + p.zhi)) && (hejingXianChi || hasWangJie);
  if (ZIYI_1929 || hejingHit) {
    hits.push({
      rank: '自缢河井',
      verdict: (ZIYI_1929 ? '自缢煞（戌人巳/巳人戌）' : '') + (ZIYI_1929 && hejingHit ? '；' : '') + (hejingHit ? '河井神（丙子旺水/癸未东井/癸丑三河）' : '') + '——犯者主横厄/溺亡之忧（须兼煞领死绝方重）',
      quote: Q_ZIYI,
    });
  }

  // ── B1929 续段㉛：拱将拱座并拱印（本支三合拱/对宫拱/印绶正位+财官贵气→贵人）──
  const SANHE_1929: Record<string, string[]> = { 子: ['申', '辰'], 午: ['寅', '戌'], 卯: ['亥', '未'], 酉: ['巳', '丑'], 寅: ['子', '辰'], 申: ['子', '辰'], 巳: ['酉', '丑'], 亥: ['卯', '未'], 辰: ['申', '子'], 戌: ['寅', '午'], 丑: ['巳', '酉'], 未: ['亥', '卯'] };
  const dayZhiB = zhis[2];
  const gongJiang = (SANHE_1929[dayZhiB] ?? []).every((z) => otherZhis.includes(z)) && !otherZhis.includes(dayZhiB);
  const DUI_1929: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
  const duiZhi = DUI_1929[dayZhiB];
  // 拱座=对宫字虚拱：对宫支不在柱，且他支两枚与之成三合（如子日人寅/戌在柱拱午）
  const SANHE3_1929: Record<string, string[]> = { 子: ['寅', '戌'], 午: ['申', '辰'], 卯: ['亥', '未'], 酉: ['巳', '丑'], 寅: ['辰', '午'], 戌: ['午', '寅'], 申: ['子', '辰'], 辰: ['申', '子'], 巳: ['未', '酉'], 丑: ['酉', '巳'], 亥: ['卯', '未'], 未: ['亥', '卯'] };
  const gongZuoPair = SANHE3_1929[duiZhi] ?? [];
  const gongZuo = !otherZhis.includes(duiZhi) && !otherZhis.includes(dayZhiB) && gongZuoPair.every((z) => otherZhis.includes(z));
  const YIN_1929: Record<string, string[]> = { 甲: ['子', '丑'], 乙: ['子', '丑'], 丙: ['卯', '寅'], 丁: ['卯', '寅'], 戊: ['午', '巳'], 己: ['午', '巳'], 庚: ['午', '巳'], 辛: ['午', '巳'], 壬: ['酉', '申'], 癸: ['酉', '申'] };
  const gongYin = (YIN_1929[dayGan] ?? []).includes(dayZhiB);
  if (gongJiang || gongZuo || gongYin) {
    const parts = [gongJiang ? '拱将（' + dayZhiB + '人' + (SANHE_1929[dayZhiB] ?? []).join('') + '）' : '', gongZuo ? '拱座（对宫' + duiZhi + '）' : '', gongYin ? '拱印（' + dayGan + '禄' + dayZhiB + '正位）' : ''].filter(Boolean).join('；');
    hits.push({
      rank: '拱将拱座',
      verdict: parts + '——必是贵人顾子顾母尤顾身（须财官贵气有用不落空亡）',
      quote: Q_GONGJIANG,
    });
  }

  // ── B1931 续段㉜：四干天乙临华盖（月时干乘天乙贵人+临本命华盖→旷世清高）──
  const TIANYI_1931 = GAN_MAP.tianyi ?? {};
  const HUAGAI_1931: Record<string, string> = { 申: '辰', 寅: '戌', 巳: '丑', 亥: '未' };
  // B4004：未知年支 ⇒ 空串（旧写法兜「亥」：会把华盖位按亥局取未，无据）
  const juKey1931 = ['申', '子', '辰'].includes(nianZhi) ? '申' : ['寅', '午', '戌'].includes(nianZhi) ? '寅' : ['巳', '酉', '丑'].includes(nianZhi) ? '巳' : ['亥', '卯', '未'].includes(nianZhi) ? '亥' : '';
  const huagaiZhi = juKey1931 ? HUAGAI_1931[juKey1931] : undefined;
  // 四干（年月时三干+日干）任一乘天乙且该支临华盖位（月/时支=华盖）
  const tianyiHits = gans.filter((g) => (TIANYI_1931[g] ?? []).length > 0 && (TIANYI_1931[g] ?? []).some((z) => z === huagaiZhi));
  const ganHasTianyiOnHuagai = zhis[1] === huagaiZhi || zhis[3] === huagaiZhi;
  if (tianyiHits.length >= 2 && ganHasTianyiOnHuagai) {
    hits.push({
      rank: '四干天乙',
      verdict: '天乙贵人乘 ' + huagaiZhi + '（本命华盖位）干神 ' + tianyiHits.join('') + '——旷世清高奇贵人',
      quote: Q_SIGAN_TIANYI,
    });
  }

  // ── B1931 续段㉝：四面宣明（青龙/朱雀/玄武/勾陈干禄归元占方位旺相→内廷食禄）──
  // 甲乙=青龙临寅卯 / 丙丁=朱雀临巳午 / 庚辛=玄武临申酉（原文玄武四方，用干临禄位口径）/ 戊己=勾陈临辰戌丑未
  const SIMIAN_1931: Record<string, string[]> = { 甲: ['寅'], 乙: ['卯'], 丙: ['巳'], 丁: ['午'], 庚: ['申'], 辛: ['酉'], 壬: ['亥'], 癸: ['子'] };
  const simianHits = pillars.filter((p) => (SIMIAN_1931[p.gan] ?? []).includes(p.zhi)).length;
  if (simianHits >= 2) {
    hits.push({
      rank: '四面宣明',
      verdict: simianHits + ' 柱干临本方禄位旺相（青龙/朱雀/玄武各归其方）——内廷食禄',
      quote: Q_SIMIAN,
    });
  }

  // ── B1931 续段㉞：金水文华/土金阜富（金水二象清无混浊→文采英华；金土相生中和→阜富渐高）──
  const jinGans1931 = gans.filter((g) => GAN_WUXING[g] === '金').length;
  const shuiGans1931 = gans.filter((g) => GAN_WUXING[g] === '水').length;
  const tuZhis1931 = zhis.filter((z) => ['辰', '戌', '丑', '未'].includes(z)).length;
  const mixed1931 = gans.some((g) => ['火', '木'].includes(GAN_WUXING[g]));
  if (jinGans1931 >= 1 && shuiGans1931 >= 1 && !mixed1931) {
    hits.push({
      rank: '金水文华',
      verdict: '金水二象清（' + jinGans1931 + ' 金 ' + shuiGans1931 + ' 水无火木混浊）——文采英华出类之格',
      quote: Q_JINSHUI,
    });
  } else if (jinGans1931 >= 1 && tuZhis1931 >= 2 && !mixed1931) {
    hits.push({
      rank: '金水文华',
      verdict: '土金相生（' + jinGans1931 + ' 金 ' + tuZhis1931 + ' 土支无偏倚）——阜富渐长生意益高',
      quote: Q_JINSHUI,
    });
  }

  // ── B1931 续段㉟：登金歩玉（天乙头上官星=官星坐贵；学堂馆中驿马→才学无成多奔走）──
  // 官星=克我者（正官七杀干）；天乙头上=天乙贵人支上见官星干
  const KE_WO_1931: Record<string, string[]> = { 木: ['金'], 火: ['水'], 土: ['木'], 金: ['火'], 水: ['土'] };
  const guanGans1931 = gans.filter((g) => (KE_WO_1931[GAN_WUXING[dayGan]] ?? []).includes(GAN_WUXING[g]));
  const tianyiZhis1931 = TIANYI_1931[dayGan] ?? [];
  const guanOnTianyi = guanGans1931.length >= 1 && tianyiZhis1931.some((tz) => zhis[1] === tz || zhis[3] === tz);
  if (guanOnTianyi) {
    hits.push({
      rank: '登金歩玉',
      verdict: '官星坐贵（官杀干 ' + guanGans1931.join('') + ' 显露于天乙头上 ' + tianyiZhis1931.join('') + '）——主贵',
      quote: Q_DENGJIN,
    });
  }

  // ── B1933 续段㊀：翰苑标名（寅巳有力合亥申=乾坤瑞气；子辰拱申/卯未拱亥三合拱→薇垣秉政）──
  const hasYin1933 = zhis.includes('寅') && otherZhis.includes('巳');
  const hasSi1933 = zhis.includes('巳') && otherZhis.includes('寅');
  const yinSiHe = hasYin1933 || hasSi1933; // 寅巳在柱（合中亥申贵气）
  // 子辰拱申/卯未拱亥：被拱之支不在柱（虚拱）
  const sanHeGong = (zhis.includes('子') && otherZhis.includes('辰') && !zhis.includes('申'))
    || (zhis.includes('卯') && otherZhis.includes('未') && !zhis.includes('亥'));
  if (yinSiHe || sanHeGong) {
    hits.push({
      rank: '翰苑标名',
      verdict: (yinSiHe ? '寅巳有力合亥申（乾坤瑞气）' : '') + (yinSiHe && sanHeGong ? '；' : '') + (sanHeGong ? '子辰拱申/卯未拱亥（三合虚拱贵气）' : '') + '——翰苑清要出群之造',
      quote: Q_HANYUAN,
    });
  }

  // ── B1933 续段㊁：魁罡夹贵（壬癸逢巳卯拱辰/丙丁逢酉亥拱戌——夹贵虚拱+魁罡集贵→风宪提刑）──
  const KUIJIA_1933: Record<string, { gans: string[]; pair: [string, string]; target: string }> = {
    辰: { gans: ['壬', '癸'], pair: ['巳', '卯'], target: '辰' },
    戌: { gans: ['丙', '丁'], pair: ['酉', '亥'], target: '戌' },
  };
  let kuiGuiHit = '';
  for (const [target, cfg] of Object.entries(KUIJIA_1933)) {
    if (cfg.gans.includes(dayGan) && cfg.pair.every((z) => zhis.includes(z)) && !zhis.includes(target)) {
      kuiGuiHit = cfg.gans.includes(dayGan) ? dayGan + ' 日' + cfg.pair[0] + cfg.pair[1] + '拱' + target : '';
      break;
    }
  }
  // 或明见魁罡（辰戌双现日柱）重集贵气
  const kuiGangDouble = (['庚', '壬', '戊'].includes(dayGan)) && (zhis[2] === '辰' || zhis[2] === '戌') && ((dayGan === '庚' && zhis[2] === '辰') || (dayGan === '庚' && zhis[2] === '戌') || (dayGan === '壬' && zhis[2] === '辰') || (dayGan === '戊' && zhis[2] === '戌'));
  if (kuiGuiHit || kuiGangDouble) {
    hits.push({
      rank: '魁罡夹贵',
      verdict: (kuiGuiHit ? '夹贵虚拱（' + kuiGuiHit + '）' : '') + (kuiGuiHit && kuiGangDouble ? '；' : '') + (kuiGangDouble ? '魁罡日柱重集贵气' : '') + '——风宪提刑威权振作',
      quote: Q_KUIGANG_JIA,
    });
  }

  // ── B1933 续段㊂：阴阳偏用（偏阴偏阳专旺奋发→贵崇极品；正官稳/偏官起发退速）──
  const allYin1933 = gans.every((g) => ['乙', '丁', '己', '辛', '癸'].includes(g));
  const allYang1933 = gans.every((g) => ['甲', '丙', '戊', '庚', '壬'].includes(g));
  if (allYin1933 || allYang1933) {
    hits.push({
      rank: '阴阳偏用',
      verdict: (allYang1933 ? '纯阳偏用' : '纯阴偏用') + '——其气奋发风飞雷厉，贵气专旺骤进极品（偏官起发退速）',
      quote: Q_YINYANG_PIANYONG,
    });
  }

  // ── B1933 续段㊃：嵗驾禄马（太岁禄马二位系日主财官+日时乘德秀→英雄超迈才业峥嵘）──
  const LUMA_1933: Record<string, string> = { 申: '寅', 寅: '申', 巳: '亥', 亥: '巳' };
  // B4004：同上（未知年支不再兜「亥」）
  const juK1933 = ['申', '子', '辰'].includes(nianZhi) ? '申' : ['寅', '午', '戌'].includes(nianZhi) ? '寅' : ['巳', '酉', '丑'].includes(nianZhi) ? '巳' : ['亥', '卯', '未'].includes(nianZhi) ? '亥' : '';
  const maZhi1933 = juK1933 ? LUMA_1933[juK1933] : undefined;
  const luGuiZhi1933 = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' }[dayGan] ?? '';
  const KE_WO_1933: Record<string, string[]> = { 木: ['金'], 火: ['水'], 土: ['木'], 金: ['火'], 水: ['土'] };
  const CAI_1933: Record<string, string[]> = { 木: ['土'], 火: ['金'], 土: ['水'], 金: ['木'], 水: ['火'] };
  const caiGuanGans = gans.filter((g) => g !== dayGan && ((CAI_1933[GAN_WUXING[dayGan]] ?? []).includes(GAN_WUXING[g]) || (KE_WO_1933[GAN_WUXING[dayGan]] ?? []).includes(GAN_WUXING[g])));
  // B4004：马位未解析（年支非法）⇒ 不判「岁驾禄马」
  const lumaCaiGuan = !!maZhi1933 && (zhis.includes(maZhi1933) || zhis.includes(luGuiZhi1933)) && caiGuanGans.length >= 1;
  const dexiuNote = hits.some((h) => h.rank === '德秀聪明');
  if (lumaCaiGuan) {
    hits.push({
      rank: '嵗驾禄马',
      verdict: '太岁禄（' + luGuiZhi1933 + '）/马（' + maZhi1933 + '）位系财官（' + caiGuanGans.join('') + '）' + (dexiuNote ? '，日时乘德秀二气' : '') + '——英雄超迈才业峥嵘',
      quote: Q_SUIJIA_LUMA,
    });
  }

  // ── B1935 续段㊁：用拙运扶（用神力悭=喜用之气被尅窃/隐藏无冲合→运上引生扶畅意；用神有力运中阻坏→东碍西撞）──
  // 静态盘口径：印（生我）与比劫（同我）为扶身用气——力悭=印比干各≤1 且日主通根≤1
  const SHENG_WO_1935: Record<string, string[]> = { 木: ['水'], 火: ['木'], 土: ['火'], 金: ['土'], 水: ['金'] };
  const fuShenYin1935 = gans.filter((g) => g !== dayGan && (SHENG_WO_1935[wo] ?? []).includes(GAN_WUXING[g]));
  const biGans1935 = gans.filter((g, i) => i !== 2 && g === dayGan);
  const jieGans = gans.filter((g, i) => i !== 2 && g !== dayGan && GAN_WUXING[g] === wo);
  const fuShenTotal = fuShenYin1935.length + biGans1935.length + jieGans.length;
  if (fuShenTotal <= 1 && tonggenCount <= 1) {
    hits.push({
      rank: '用拙运扶',
      verdict: '用神力悭（扶身印比 ' + fuShenTotal + ' 处+通根 ' + tonggenCount + '）——运上引生扶之气悠然畅意（枯鳞济水）',
      quote: Q_YONGZHUO,
    });
  }

  // ── B1935 续段㊂：柔弱偏枯 vs 刚健中正（纯阴柔不入格→小人之象；阳而藏阴刚柔得制无刑冲→君子之风）──
  const allYinGans = gans.every((g) => ['乙', '丁', '己', '辛', '癸'].includes(g));
  const allYinZhis = zhis.every((z) => ['丑', '卯', '巳', '未', '酉', '亥'].includes(z));
  const chongChong1935 = zhis.some((z, i) => zhis.some((w, j) => i < j && ((z === '子' && w === '午') || (z === '午' && w === '子') || (z === '丑' && w === '未') || (z === '未' && w === '丑') || (z === '寅' && w === '申') || (z === '申' && w === '寅') || (z === '卯' && w === '酉') || (z === '酉' && w === '卯') || (z === '辰' && w === '戌') || (z === '戌' && w === '辰') || (z === '巳' && w === '亥') || (z === '亥' && w === '巳'))));
  if (allYinGans && allYinZhis) {
    hits.push({
      rank: '柔弱偏枯',
      verdict: '四柱阴柔（干支全阴不入刚格）——柔懦之象机心用事',
      quote: Q_ROUruo,
    });
  } else if (!allYinGans && gans.filter((g) => ['甲', '丙', '戊', '庚', '壬'].includes(g)).length >= 3 && !chongChong1935 && gans.some((g) => ['乙', '丁', '己', '辛', '癸'].includes(g))) {
    hits.push({
      rank: '刚健中正',
      verdict: '阳而藏阴刚柔得制无破尅刑冲——德行过人中直葢世君子之风',
      quote: Q_ROUruo,
    });
  }

  // ── B1935 续段㊃：过于寒薄（纯阴干生十月根絶日干衰弱→纵遇和暖终难奋发）/过于燥烈（火性燥烈生夏至前水激反害）──
  const winterZhi = ['亥', '子', '丑'].includes(zhis[1]);
  const hanBo = allYinGans && winterZhi && tonggenCount === 0;
  const summerZhi = ['巳', '午', '未'].includes(zhis[1]);
  const huoGans = gans.filter((g) => GAN_WUXING[g] === '火').length;
  const zaoLie = huoGans >= 3 && summerZhi;
  if (hanBo || zaoLie) {
    hits.push({
      rank: hanBo ? '过于寒薄' : '过于燥烈',
      verdict: hanBo
        ? '四柱纯阴生十月（' + zhis[1] + ' 月）五行根絶日干衰弱——纵遇和暖终难奋发（夭折孤贫之象）'
        : '四柱纯火' + huoGans + ' 干生夏至前（' + zhis[1] + ' 月）火性燥烈——岁运水激反致凶灾',
      quote: Q_HANBAO,
    });
  }

  // ── B1935 续段㊄：过于执实（用官无财/用印无煞→事难显豁）/过于清冷（金水清寒十月纯水→思有凄凉）──
  const guanShaGans = gans.filter((g) => g !== dayGan && (KE_WO_1933[wo] ?? []).includes(GAN_WUXING[g]));
  const caiGans1935 = gans.filter((g) => g !== dayGan && (CAI_1933[wo] ?? []).includes(GAN_WUXING[g]));
  const yinGans2 = gans.filter((g) => g !== dayGan && (SHENG_WO_1935[wo] ?? []).includes(GAN_WUXING[g]));
  const zhiShi = guanShaGans.length >= 1 && caiGans1935.length === 0;
  const qingLeng = (dayGan === '庚' || dayGan === '辛') && winterZhi && gans.every((g) => ['金', '水'].includes(GAN_WUXING[g]));
  if (zhiShi || qingLeng) {
    hits.push({
      rank: qingLeng ? '过于清冷' : '过于执实',
      verdict: zhiShi
        ? '用官无财（官杀 ' + guanShaGans.join('') + ' 明透而财不生）——执一不通事难显豁'
        : '金水过于清寒（' + dayGan + ' 日十月柱纯金水）——不遇和暖平生独食孤眠生涯寂寞',
      quote: Q_ZHISHI,
    });
  }

  // ── B1937 续段㊀：天地包藏（亥天申地虚拱：未酉夹申/戌子夹亥+贵气；或申亥包酉戌看天干有用）──
  const jiaShen = !zhis.includes('申') && otherZhis.includes('未') && otherZhis.includes('酉');
  const jiaHai = !zhis.includes('亥') && otherZhis.includes('戌') && otherZhis.includes('子');
  const baoYouXu = zhis.includes('申') && zhis.includes('亥') && zhis.includes('酉') && zhis.includes('戌');
  if (jiaShen || jiaHai || baoYouXu) {
    hits.push({
      rank: '天地包藏',
      verdict: (jiaShen || jiaHai ? '亥天申地虚拱（未酉夹申/戌子夹亥）须兼贵气不落空亡' : '') + (jiaShen && jiaHai ? '；' : '') + (baoYouXu ? '申亥包酉戌（看天干何物有用为贵）' : '') + '——神得用显豁胸襟',
      quote: Q_TIANDI,
    });
  }

  // ── B1937 续段㊁：风雷激烈（巳风门卯雷门虚拱：寅辰夹卯/辰午夹巳+天乙贵人临）──
  const GAN_MAP_JIA: Record<string, string[]> = { 甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'], 乙: ['子', '申'], 己: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'], 壬: ['亥', '酉'], 辛: ['午', '寅'], 癸: ['午', '寅'] };
  const tianyi1937 = GAN_MAP_JIA[dayGan] ?? [];
  const jiaMao = !zhis.includes('卯') && otherZhis.includes('寅') && otherZhis.includes('辰');
  const jiaSi = !zhis.includes('巳') && otherZhis.includes('辰') && otherZhis.includes('午');
  const guiLin1937 = zhis.some((z) => tianyi1937.includes(z));
  if ((jiaMao || jiaSi) && guiLin1937) {
    hits.push({
      rank: '风雷激烈',
      verdict: (jiaMao ? '寅辰虚拱卯（雷门）' : '') + (jiaMao && jiaSi ? '；' : '') + (jiaSi ? '辰午虚拱巳（风门）' : '') + '更有贵人——岁运冲起必能发达',
      quote: Q_FENGLEI,
    });
  }

  // ── B1937 续段㊂：贼地成家（月支五阴+岁日有神争合+时支乘机合月支）──
  const WUYIN_1937 = ['丑', '卯', '巳', '未', '酉'];
  const LIUHE_1937: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  const yueZhi1937 = zhis[1];
  if (WUYIN_1937.includes(yueZhi1937)) {
    const zhengHe = (zhis[0] === LIUHE_1937[yueZhi1937] || zhis[2] === LIUHE_1937[yueZhi1937]);
    const shiHe = zhis[3] === LIUHE_1937[yueZhi1937];
    if (zhengHe && shiHe) {
      hits.push({
        rank: '贼地成家',
        verdict: '月支' + yueZhi1937 + '（五阴）陷溺——岁日争合+时支乘机合月支，贼地成家富贵不浅（大运去贼则安再见贼乱则凶）',
        quote: Q_ZEIDI,
      });
    }
  }

  // ── B1937 续段㊃：过于有情（日干之财支临+财支又乘六合+外无财官印绶动日干之心）──
  const caiZhi1937: Record<string, string[]> = { 木: ['辰', '戌', '丑', '未'], 火: ['申', '酉'], 土: ['亥', '子'], 金: ['寅', '卯'], 水: ['巳', '午'] };
  const caiZhiList = caiZhi1937[wo] ?? [];
  const caiZaiZhi = zhis.some((z) => caiZhiList.includes(z));
  const caiZhiHe = zhis.some((z) => caiZhiList.includes(z) && zhis.includes(LIUHE_1937[z]));
  const hasGuanYin1937 = gans.some((g) => g !== dayGan && ((KE_WO_1933[wo] ?? []).includes(GAN_WUXING[g]) || (SHENG_WO_1935[wo] ?? []).includes(GAN_WUXING[g])));
  if (caiZaiZhi && caiZhiHe && !hasGuanYin1937) {
    hits.push({
      rank: '过于有情',
      verdict: '财支下乘合（' + caiZhiList.filter((z) => zhis.includes(z)).join('') + '）内外加合而外无财官印绶动心——牵迷不能自脱其志安能远达',
      quote: Q_YOUQING,
    });
  }

  // ── B1939 续段㊀：纯阳地户包阴（四干全阳+四支全阳支 子寅辰午申戌→暗拱阴二象相济）──
  const YANG_GANS = ['甲', '丙', '戊', '庚', '壬'];
  const YANG_ZHIS = ['子', '寅', '辰', '午', '申', '戌'];
  const chunYang1939 = gans.every((g) => YANG_GANS.includes(g)) && zhis.every((z) => YANG_ZHIS.includes(z));
  if (chunYang1939) {
    hits.push({
      rank: '纯阳地户包阴',
      verdict: '八字纯阳（干支全阳）——子寅辰午申戌暗拱丑卯巳未酉亥之阴二象相济，兵权显赫权施边塞位至公侯（须四柱无空亡天干有生意）',
      quote: Q_CHUNYANG,
    });
  }

  // ── B1939 续段㊁：独虎天门带木（岁月支寅+时支天门亥+卯未合木局→台阁清高；刑冲尅破无用）──
  const yueNianYin1939 = zhis[0] === '寅' || zhis[1] === '寅';
  const shiHai1939 = zhis[3] === '亥';
  const muJu1939 = zhis.includes('卯') && zhis.includes('未');
  const yinChong1939 = zhis.includes('申');
  if (yueNianYin1939 && shiHai1939 && muJu1939 && !yinChong1939) {
    hits.push({
      rank: '独虎天门',
      verdict: '岁月寅虎+时朝天门亥+卯未合木盛生风——台阁清高（忌刑冲尅破无印绶财官）',
      quote: Q_DUHU,
    });
  }

  // ── B1939 续段㊂：学堂逢驿马（日支=日干长生学堂+驿马交驰一冲一合+财煞贵人→山斗文章）──
  const CHANGSHENG_1939: Record<string, string> = { 甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申', 乙: '午', 丁: '酉', 己: '酉', 辛: '子', 癸: '卯' };
  const YIMA_1939: Record<string, string> = { 寅: '申', 午: '申', 戌: '申', 申: '寅', 子: '寅', 辰: '寅', 巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' };
  const xueTang1939 = zhis[2] === CHANGSHENG_1939[dayGan];
  const yiMaZhi1939 = YIMA_1939[nianZhi] ?? '';
  const hasYiMa1939 = yiMaZhi1939 && zhis.includes(yiMaZhi1939);
  const hasCaiShaGui1939 = gans.some((g) => g !== dayGan && (CAI_1933[wo] ?? []).includes(GAN_WUXING[g])) || zhis.some((z) => (GAN_MAP_JIA[dayGan] ?? []).includes(z));
  if (xueTang1939 && hasYiMa1939 && hasCaiShaGui1939) {
    hits.push({
      rank: '学堂逢驿马',
      verdict: '日坐长生学堂（' + zhis[2] + '）+驿马' + yiMaZhi1939 + '交驰+财煞贵人——山斗文章挺防出尘',
      quote: Q_XUEMA,
    });
  }

  // ── B1939 续段㊃：日主坐咸池（日支=年支局咸池正位→江湖花酒；财官贵德同宫则清竒）──
  const xianChiZhi1939 = XIANCHI_1929[nianZhi] ?? '';
  const riZuoXianchi = xianChiZhi1939 && zhis[2] === xianChiZhi1939;
  const caiGuanTong1939 = gans.some((g) => g !== dayGan && ((CAI_1933[wo] ?? []).includes(GAN_WUXING[g]) || (KE_WO_1933[wo] ?? []).includes(GAN_WUXING[g])));
  if (riZuoXianchi) {
    hits.push({
      rank: caiGuanTong1939 ? '咸池清奇' : '日主坐咸池',
      verdict: caiGuanTong1939
        ? '日支坐咸池' + xianChiZhi1939 + '而财官贵德同宫——反得标格清竒富贵安享'
        : '日支坐咸池' + xianChiZhi1939 + '——江湖花酒流落（大忌刑合只喜空亡）',
      quote: Q_XIANCHI,
    });
  }

  // ── B1941 续段㊀/㊁：福满须防有祸 + 凶多未必无祯（用印生身福满生祸；官煞多而印化否极泰来）──
  const YIN_GANS_1941 = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' } as Record<string, string>;
  const GUANSHA_WU_1941 = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' } as Record<string, string>;
  const CAI_WU_1941 = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' } as Record<string, string>;
  const yinGan1941 = gans.some((g) => g !== dayGan && GAN_WUXING[g] === YIN_GANS_1941[wo]);
  const guanGan1941 = gans.filter((g) => GAN_WUXING[g] === GUANSHA_WU_1941[wo]);
  const caiGan1941 = gans.some((g) => GAN_WUXING[g] === CAI_WU_1941[wo]);
  if (yinGan1941 && guanGan1941.length >= 1 && !caiGan1941) {
    hits.push({
      rank: '福满须防有祸',
      verdict: '用印生身（印透+官煞转生印旺+不遇财伤）柱中原有官煞' + guanGan1941.length + '位转生印旺——福满处防生祸（君子怕处其盛）',
      quote: Q_FUMAN,
    });
  }
  if (guanGan1941.length >= 2 && yinGan1941) {
    hits.push({
      rank: '凶多未必无祯',
      verdict: '局中原多官煞（' + guanGan1941.length + '位透）而印绶化煞制伏——否极泰来凶多未必无祯（印运有救）',
      quote: Q_FUMAN,
    });
  }

  // ── B1941 续段㊂/㊃：马头带箭（驿马在日时+对冲刑破断缰）+马后加鞭（驿马在日时+带合聨缰）──
  const MA_1941 = YIMA_1939[nianZhi] ?? '';
  const MA_CHONG_1941: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
  const maRiShi1941 = MA_1941 && (zhis[2] === MA_1941 || zhis[3] === MA_1941);
  const LIUHE_MA_1941: Record<string, string> = { 寅: '亥', 申: '巳', 巳: '申', 亥: '寅' };
  if (maRiShi1941) {
    const maChong1941 = zhis.includes(MA_CHONG_1941[MA_1941]);
    const maHe1941 = zhis.includes(LIUHE_MA_1941[MA_1941]);
    if (maChong1941) {
      hits.push({
        rank: '马头带箭',
        verdict: '驿马' + MA_1941 + '在日时而马前见' + MA_CHONG_1941[MA_1941] + '冲——带箭断缰之象主他乡丧亡（来冲属金受尅属木其祸尤甚）',
        quote: Q_MAJIAN,
      });
    } else if (maHe1941) {
      hits.push({
        rank: '马后加鞭',
        verdict: '驿马' + MA_1941 + '在日时而' + LIUHE_MA_1941[MA_1941] + '带合——聨缰聚大财福干事过人（朝北暮南）',
        quote: Q_MAJIAN,
      });
    }
  }

  // ── B1943 续段㊀/㊁：性灵形寝（浊里流清：刑冲错乱中有暗藏孤清）+貌俊心葢（清中涵浊：清奇特立中藏伤）──
  const ZHI_CANG_1943 = { 子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '乙', '丁'], 申: ['庚', '壬', '戊'], 酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'] } as Record<string, string[]>;
  const KE_ME_1943 = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' } as Record<string, string>;
  const WO_KE_1943 = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' } as Record<string, string>;
  const GAN_CHONG_1943: Record<string, string> = { 甲: '庚', 庚: '甲', 乙: '辛', 辛: '乙', 丙: '壬', 壬: '丙', 丁: '癸', 癸: '丁' };
  const ganChongPairs1943 = gans.filter((g) => gans.includes(GAN_CHONG_1943[g] ?? '')).length;
  // 浊里流清：干有冲克错乱（浊）+某支藏干含印（我生之五行所生=印=生我）孤清无伤
  const yinElem1943 = (SHENG_WO_1935[wo] ?? [])[0] ?? '';
  const hasHiddenYin1943 = zhis.some((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => GAN_WUXING[cg] === yinElem1943));
  if (ganChongPairs1943 >= 2 && hasHiddenYin1943) {
    hits.push({
      rank: '性灵形寝',
      verdict: '用神错乱刑冲而浊里流清——暗藏' + yinElem1943 + '印孤清，人虽朴陋性情颖悟机谋异常',
      quote: Q_XINGQING,
    });
  }
  // 清中涵浊：干清奇特立（无干对冲）+支藏干中有克我之物（煞藏）其病终不可去
  const hiddenSha1943 = zhis.some((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => GAN_WUXING[cg] === KE_ME_1943[wo]));
  if (ganChongPairs1943 === 0 && hiddenSha1943) {
    hits.push({
      rank: '清中涵浊',
      verdict: '用神清奇特立不为混杂而清中涵浊——暗藏' + KE_ME_1943[wo] + '煞有伤，人虽貌美失学无成昏迷酒色',
      quote: Q_XINGQING,
    });
  }

  // ── B1943 续段㊂/㊃：一将当关（制煞之神透出羣邪自服）+众凶尅主（煞重身轻无救夭疾）──
  const shaGans1943 = gans.filter((g) => g !== dayGan && GAN_WUXING[g] === KE_ME_1943[wo]);
  const shiZhi1943 = gans.filter((g) => g !== dayGan && GAN_WUXING[g] === WO_KE_1943[wo]);
  const hasYin1943 = gans.some((g) => g !== dayGan && GAN_WUXING[g] === yinElem1943);
  if (shaGans1943.length >= 1 && shiZhi1943.length >= 1) {
    hits.push({
      rank: '一将当关',
      verdict: '煞旺为邪而' + WO_KE_1943[wo] + '食神透出制煞为权——一将当关羣邪自服（甲乙用丙/壬癸用庚辛印同理）',
      quote: Q_YIJIANG,
    });
  }
  if (shaGans1943.length >= 2 && shiZhi1943.length === 0 && !hasYin1943) {
    hits.push({
      rank: '众凶尅主',
      verdict: '煞重身轻孤独无助（煞' + shaGans1943.length + '位齐透无食制无印化）——不能胜所尅决主夭疾',
      quote: Q_ZHONGXIONG,
    });
  }

  // ── B1945 续段㊀/㊁：从化成真（脱此辈化斯神喜见斯神）+从化带忌（忌见此辈比肩争妬）──
  const WUHE_1945: Record<string, { other: string; hua: string }> = { 甲: { other: '己', hua: '土' }, 己: { other: '甲', hua: '土' }, 乙: { other: '庚', hua: '金' }, 庚: { other: '乙', hua: '金' }, 丙: { other: '辛', hua: '水' }, 辛: { other: '丙', hua: '水' }, 丁: { other: '壬', hua: '木' }, 壬: { other: '丁', hua: '木' }, 戊: { other: '癸', hua: '火' }, 癸: { other: '戊', hua: '火' } };
  const wuhe1945 = WUHE_1945[dayGan];
  const hasPartner1945 = wuhe1945 && gans.some((g) => g !== dayGan && g === wuhe1945.other);
  const huaZhi1945 = wuhe1945 && zhis.some((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => GAN_WUXING[cg] === wuhe1945.hua));
  const huaGan1945 = wuhe1945 && gans.some((g, i) => i !== 0 && GAN_WUXING[g] === wuhe1945.hua);
  const biJian1945 = gans.filter((g) => g === dayGan).length;
  const hasBi1945 = gans.some((g, i) => i !== 2 && g === dayGan) || zhis.some((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => cg === dayGan));
  if (hasPartner1945 && huaZhi1945 && huaGan1945 && !hasBi1945) {
    hits.push({
      rank: '从化成真',
      verdict: '日干' + dayGan + '与' + wuhe1945.other + '五合化' + wuhe1945.hua + '，化神支藏干透（喜见斯神）——脱木气而从妻家化格有成',
      quote: Q_CONGHUA,
    });
  }
  if (hasPartner1945 && huaZhi1945 && hasBi1945) {
    hits.push({
      rank: '从化带忌',
      verdict: '五合化' + wuhe1945.hua + '而比肩争妬（忌见此辈）——化不成反有离间之恨，不成名卿巨公则为孤儿异姓',
      quote: Q_CONGHUA,
    });
  }

  // ── B1945 续段㊂/㊃：驿马无缰（马无合→飘零）+桃花带煞（日时桃花+煞透）──
  const ma1945 = YIMA_1939[nianZhi] ?? '';
  const hasMa1945 = ma1945 && zhis.includes(ma1945);
  if (hasMa1945) {
    const maHeZhi1945 = LIUHE_MA_1941[ma1945];
    if (maHeZhi1945 && !zhis.includes(maHeZhi1945)) {
      hits.push({
        rank: '驿马无缰',
        verdict: '驿马' + ma1945 + '在柱而无合（无缰马）——南北东西无所不至必主飘零',
        quote: Q_YIMA_WUJ,
      });
    }
  }
  const taoHua1945 = XIANCHI_1929[nianZhi] ?? '';
  const isRiShi1945 = taoHua1945 && (zhis[2] === taoHua1945 || zhis[3] === taoHua1945);
  const shaTou1945 = gans.some((g) => g !== dayGan && GAN_WUXING[g] === KE_ME_1943[wo]);
  if (isRiShi1945 && shaTou1945) {
    hits.push({
      rank: '桃花带煞',
      verdict: '桃花' + taoHua1945 + '在日时而五煞同处（煞干透）——娼优隶卒之徒不受礼义廉耻之教',
      quote: Q_TAOHUA_SHA,
    });
  }

  // ── B1947 续段㊀/㊁：母子有终始之靠（土日坐辰+申月：子养于母位老得子有靠）+夫妻生死相依（火日坐子+酉月：赖妻财活命）──
  const pill1947 = [{ gan: gans[0], zhi: zhis[0] }, { gan: gans[1], zhi: zhis[1] }, { gan: gans[2], zhi: zhis[2] }, { gan: gans[3], zhi: zhis[3] }];
  if (wo === '土' && zhis[2] === '辰' && zhis[1] === '申') {
    hits.push({
      rank: '母子有靠',
      verdict: '土日坐辰生于申月——土以金为子金养于辰少倚母自强，土生申老得子有靠（此象甚竒，忌岁运破）',
      quote: Q_MUZI,
    });
  }
  if (wo === '火' && zhis[2] === '子' && zhis[1] === '酉') {
    hits.push({
      rank: '夫妻相依',
      verdict: '火日坐子月用酉金——辛金生子适夫家养身，火至酉赖妻财活命（此象贵用财官，大怕刑冲防局）',
      quote: Q_MUZI,
    });
  }

  // ── B1947 续段㊂：双眼无瞳（癸日火土月日时坐土塞源+木火耗不成从化→目疾）──
  const huoTuMonth1947 = ['巳', '午', '未', '辰', '戌', '丑'].includes(zhis[1]);
  const tuRiShi1947 = ['辰', '戌', '丑', '未'].includes(zhis[2]) || ['辰', '戌', '丑', '未'].includes(zhis[3]);
  const muHuoHao1947 = gans.some((g) => GAN_WUXING[g] === '木' || GAN_WUXING[g] === '火') || ['寅', '卯', '午', '巳'].includes(zhis[0]) || ['寅', '卯', '午', '巳'].includes(zhis[3]);
  if (dayGan === '癸' && huoTuMonth1947 && tuRiShi1947 && muHuoHao1947) {
    hits.push({
      rank: '双眼无瞳',
      verdict: '癸水生于火土月日时坐土塞源而柱中木火耗——水涸肾虚瞳无所倚，多患目疾（忌西北木火太炎运）',
      quote: Q_SHUANGYAN,
    });
  }

  // ── B1947 续段㊃：大肠有病（庚金临柱+丙丁透尅损+寅卯局无制无水救）──
  const hasGeng1947 = gans.includes('庚');
  const bingDing1947 = gans.filter((g) => g === '丙' || g === '丁').length;
  const wuShui1947 = !gans.some((g) => g === '壬' || g === '癸');
  if (hasGeng1947 && bingDing1947 >= 1 && wuShui1947) {
    hits.push({
      rank: '大肠有病',
      verdict: '庚金大肠临柱而丙丁尅损无壬癸制——宜临水土嫌火木，水土衰处便有此疾',
      quote: Q_DACHANG,
    });
  }

  // ── B1949 续段扅：土行湿地（土日无生旺通根+阴湿时+水浸土虚）→脾疾；火值炎天（火日九夏+寅午戌局无水）→顔子无忧乐道──
  const tuRi1949 = wo === '土';
  const shiZhi1949 = zhis.filter((z) => ['子', '亥', '丑'].includes(z)).length;
  const shuiGan1949 = gans.filter((g, i) => i !== 2 && GAN_WUXING[g] === '水').length;
  const wuGen1949 = !zhis.some((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => cg === dayGan));
  if (tuRi1949 && wuGen1949 && shiZhi1949 >= 1 && shuiGan1949 >= 1) {
    hits.push({
      rank: '土行湿地',
      verdict: '戊土属脾不有生旺通根生遇阴湿时又加水浸土虚——运行湿地岁见土尅脾土受伤因而有疾（伯牛有恨）',
      quote: Q_SHINIU_1949,
    });
  }
  const huoRi1949 = wo === '火';
  const xia1949 = ['巳', '午', '未'].includes(zhis[1]);
  const yanJu1949 = ['寅', '午', '戌'].every((z) => zhis.includes(z));
  const wuShuiPo1949 = !gans.some((g) => GAN_WUXING[g] === '水') && !zhis.some((z) => ['亥', '子'].includes(z));
  if (huoRi1949 && xia1949 && yanJu1949 && wuShuiPo1949) {
    hits.push({
      rank: '火值炎天',
      verdict: '火乃文明生于九夏三合寅午戌局火愈发辉少用木资不见水拖根遇火之燄——人生得此乐道无忧（顔子无忧）',
      quote: Q_SHINIU_1949,
    });
  }

  // ── B1949 续段扆：水泛木浮（木日柱支多水无土遇死绝对冲并煞→坠崖落水横害）+火炎土燥（土日火炎无湿初运南行孤贫）──
  const muRi1949 = wo === '木';
  const shuiDuo1949 = gans.filter((g) => GAN_WUXING[g] === '水').length + zhis.filter((z) => ['子', '亥'].includes(z)).length;
  const wuTuDi1949 = !gans.some((g, i) => i !== 2 && GAN_WUXING[g] === '土') && !zhis.some((z) => ['辰', '戌', '丑', '未'].includes(z));
  if (muRi1949 && shuiDuo1949 >= 3 && wuTuDi1949) {
    hits.push({
      rank: '水泛木浮',
      verdict: '木从水泛不遇运土隄拦更值死绝对乡逢冲并煞——堕崖落水横害毒亡多不为美（死无棺楟）',
      quote: Q_SHUIFAN_1949,
    });
  }
  const tuRiYan1949 = wo === '土' && gans.filter((g) => GAN_WUXING[g] === '火').length + zhis.filter((z) => ['巳', '午', '未'].includes(z)).length >= 3;
  const wuShiRun1949 = !gans.some((g) => GAN_WUXING[g] === '水') && !zhis.some((z) => ['子', '亥', '丑', '辰'].includes(z));
  if (tuRiYan1949 && wuShiRun1949) {
    hits.push({
      rank: '火炎土燥',
      verdict: '土因火燥万物不生初运南行废而无用后虽遇财官不能为用——孤贫奔走无家之命（生受孤单）',
      quote: Q_SHUIFAN_1949,
    });
  }

  // ── B1949 续段払：妻多力弱（财多财乱日主孤弱→因妻获利养身）+马弱比多（财轻比多→飘泊逐财）──
  const caiGans1949 = gans.filter((g, i) => i !== 2 && GAN_WUXING[g] === WO_KE_1943[wo]);
  const caiDuo1949 = caiGans1949.length >= 2 || zhis.some((z) => (ZHI_CANG_1943[z] ?? []).filter((cg) => GAN_WUXING[cg] === WO_KE_1943[wo]).length >= 2);
  const riRuo1949 = !zhis.some((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => cg === dayGan)) && !gans.some((g, i) => i !== 2 && GAN_WUXING[g] === yinElem1943);
  if (caiDuo1949 && riRuo1949) {
    hits.push({
      rank: '妻多力弱',
      verdict: '用财为妻最要得时得位日主孤弱不能任用——必因妻获利以养其身（花粉生涯）',
      quote: Q_QIDUO_1949,
    });
  }
  const caiQing1949 = caiGans1949.length === 0 && !zhis.some((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => GAN_WUXING[cg] === WO_KE_1943[wo]));
  const biDuo1949 = gans.filter((g, i) => i !== 2 && g === dayGan).length + zhis.filter((z) => (ZHI_CANG_1943[z] ?? []).some((cg) => cg === dayGan)).length >= 2;
  if (caiQing1949 && biDuo1949) {
    hits.push({
      rank: '马弱比多',
      verdict: '财轻比多不足其用——飘泊江湖逐财劳苦安享何能（形骸飘泊）',
      quote: Q_QIDUO_1949,
    });
  }

  if (hits.length === 0) return empty;
  const summary = '喜忌总论后段+续段：闉实火土/流行根源/德秀聪明/偏气鄙俗/独煞虚张/露刃聚敛/财库悭鄙/木火倨傲/水火动摇/木金和协/坎离交会/魁罡权重/驿马外邦/马上空亡/桃花簪主/旺刃不兼/重驾身强/白虎兼刃/华盖自墓/十恶大败/水火之象/金土之源/泉石家风/吞啖势繁/论文学业/妻遇比肩/娶婚服讼/阴错阳差/重拜双生/巫医酒色/自缢河井/拱将拱座/四干天乙/四面宣明/金水文华/登金歩玉/翰苑标名/魁罡夹贵/阴阳偏用/嵗驾禄马/用拙运扶/柔弱偏枯/刚健中正/过于寒薄/过于燥烈/过于执实/过于清冷/天地包藏/风雷激烈/贼地成家/过于有情/纯阳地户包阴/独虎天门/学堂逢驿马/日主坐咸池/咸池清奇/福满须防有祸/凶多未必无祯/马头带箭/马后加鞭/性灵形寝/清中涵浊/一将当关/众凶尅主/从化成真/从化带忌/驿马无缰/桃花带煞/母子有靠/夫妻相依/双眼无瞳/大肠有病/土行湿地/火值炎天/水泛木浮/火炎土燥/妻多力弱/马弱比多有命中，定性注记不评总分';
  return { hits, summary };
}
