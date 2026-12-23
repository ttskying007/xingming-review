/**
 * B1911 贫贱寿延·富贵年夭五条（《三命通会》喜忌篇总论，语料 flat 362016~362520 语块）
 *
 * 语证原文（「贫贱而寿延，富贵而年夭」总纲+注五条）：
 * 【一应用神尅战无倚又兼休囚无用或临死絶驳杂
 *   独身得中和之气运引而不偏
 *   一身临胞胎死絶受气之方不带福神行运不能害者
 *   或空亡破碎元辰大耗六害鬼墓金神白虎死气刃煞交并归局
 *   独有一印绶或一食神有力行运引而驳杂处不絶者准前文
 *   一福神往来得势自身旺相嵗运显扬太满而倾者或欠转生之神
 *   或尅我处竟无去就或一空陷之物刑冲我聚气之所
 *   一本象与化象皆得用神为福左右逢其源其身却化而不化根本不穏者
 *   一满局贵气身弱不任嵗运尅战日主准上文】
 *
 * 语义重组（「一…」实为列举助词，五条细目）：
 *  寿延线（贫贱而寿延）：
 *   ①用神克战无倚又兼休囚无用/临死绝驳杂——但身得中和之气，运引而不偏
 *   ②身临胞胎死绝受气之方不带福神，行运不能害（凶煞交并归局而独一印绶/食神有力，
 *     行运引而驳杂处不绝）
 *  年夭线（富贵而年夭）：
 *   ③福神往来得势自身旺相岁运显扬太满而倾——欠转生之神/克我处竟无去就/
 *     一空陷之物刑冲我聚气之所
 *   ④本象与化象皆得用神为福左右逢源，其身却化而不化根本不稳
 *   ⑤满局贵气身弱不任岁运克战日主
 *
 * 实装口径（诚实化：原文无硬性数量判据，取可判结构条件简化）：
 *  - 寿①：用神（官/财）明透但被克战（七杀同透混战）+日主通根中和（通根 1-2 处）→ 命硬寿延注记
 *  - 寿②：日支坐绝地（十二长生绝）+柱中凶煞汇聚（空亡/破碎/金神/白虎类 ≥2 类）+
 *    独一印绶或食神有力（一位明透）→ 凶中有救注记
 *  - 夭③：福神（财官）得势旺相+柱中无转生（印绶缺）且时支逢空亡刑冲日主坐支 → 太满而倾注记
 *  - 夭⑤：满局贵气（财官印食 ≥4 位明透）而日主无通根（仅 0 处）→ 身弱不任注记
 */
import { CLASH_MAP } from '../constants.ts';
import { XUN_KONGWANG, getXunName } from './bazi_kongwang.ts';

const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const TIANGAN_IDX = (g: string) => TIANGAN.indexOf(g);

const KE: Readonly<Record<string, string>> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
/** 我生者（食伤） */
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

/** 十二长生：日干对四支（仅「绝」位表——阳干顺行/阴干逆行简表） */
const JUE_POSITION: Readonly<Record<string, string>> = {
  甲: '申', 乙: '巳', 丙: '亥', 丁: '子' /* 阴干绝位依通会例：丁绝在子 */,
  戊: '亥', 己: '子' /* 己绝在子 */, 庚: '寅', 辛: '卯',
  壬: '巳', 癸: '午' /* 癸绝在午（通会十二宫例）*/,
};

/** 空亡查询：日柱干支 → 旬空二支（B1871 单源表） */
function xunKongOf(dayZhi: string, dayGan: string): string[] {
  const xun = getXunName(dayGan, dayZhi);
  return XUN_KONGWANG[xun] ?? [];
}

export interface ShouYaoHit {
  /** 细目号：寿①寿②夭③夭④夭⑤ */
  rank: string;
  /** 线别 */
  track: '寿延' | '年夭';
  verdict: string;
  quote: string;
}

export interface ShouYaoReport {
  hits: ShouYaoHit[];
  summary: string | null;
}

const QUOTE_TOTAL = '贫贱而寿延，富贵而年夭';

/**
 * 五条细目评估：命中即登记（定性注记，不判生死——诚实化）。
 * @param pillars 四柱 [{gan,zhi}]（顺序：年月日时）
 * @param dayGan 日干
 */
export function assessShouYao(
  pillars: Array<{ gan: string; zhi: string }>,
  dayGan: string,
): ShouYaoReport {
  const empty: ShouYaoReport = { hits: [], summary: null };
  if (pillars.length < 4 || !GAN_WUXING[dayGan]) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayZhi = zhis[2];
  const hits: ShouYaoHit[] = [];

  // 通根数（日主五行同气支：临官帝旺长生库位简表）
  const wo = GAN_WUXING[dayGan];
  const TONGGEN: Readonly<Record<string, string[]>> = {
    木: ['寅', '卯', '亥', '未'], 火: ['巳', '午', '寅', '戌'],
    土: ['午', '巳', '寅', '戌'], 金: ['申', '酉', '巳', '丑'],
    水: ['亥', '子', '申', '辰'],
  };
  const tonggenCount = (TONGGEN[wo] || []).filter((z) => zhis.includes(z)).length;

  const guanGans = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === '正官');
  const shaGans = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === '七杀');
  const caiGans = gans.filter((g) => g !== dayGan && (shiShenOf(g, dayGan) === '正财' || shiShenOf(g, dayGan) === '偏财'));
  const yinGans = gans.filter((g) => g !== dayGan && (shiShenOf(g, dayGan) === '正印' || shiShenOf(g, dayGan) === '偏印'));
  const shiGans = gans.filter((g) => g !== dayGan && (shiShenOf(g, dayGan) === '食神' || shiShenOf(g, dayGan) === '伤官'));

  // ── 寿①：用神克战无倚（官杀混战）+身得中和（通根 1-2 处）→ 命硬寿延 ──
  const hasBattle = guanGans.length > 0 && shaGans.length > 0;
  if (hasBattle && tonggenCount >= 1 && tonggenCount <= 2 && yinGans.length === 0) {
    hits.push({
      rank: '寿①',
      track: '寿延',
      verdict: '用神克战无倚（官杀混杂交战）又兼无印化杀，然日主通根得中和之气（通根' + tonggenCount + '处）——贫贱而寿延：运引而不偏，命硬迟滞之造',
      quote: QUOTE_TOTAL,
    });
  }

  // ── 寿②：身临胞胎死绝+凶煞汇聚+独一印绶/食神有力 → 凶中有救 ──
  const jue = JUE_POSITION[dayGan];
  const onJue = jue ? zhis.includes(jue) : false;
  const kong = xunKongOf(dayZhi, dayGan);
  const kongHits = kong.filter((z) => zhis.slice(0, 2).concat(zhis.slice(3)).includes(z)).length;
  const xiongCount = (kongHits > 0 ? 1 : 0) + (shaGans.length > 0 ? 1 : 0);
  const loneSavior = yinGans.length === 1 || shiGans.length === 1;
  if (onJue && xiongCount >= 2 && loneSavior) {
    hits.push({
      rank: '寿②',
      track: '寿延',
      verdict: '身临胞胎死绝受气之方（' + wo + '绝在' + jue + '）兼凶煞交并归局（空亡/七杀交并），独' + (yinGans.length === 1 ? '一印绶' : '一食神') + '有力——行运引而驳杂处不绝，凶中有救，准前文寿延注',
      quote: QUOTE_TOTAL,
    });
  }

  // ── 夭③：福神得势旺相+无转生（印缺）+空陷刑冲聚气之所 → 太满而倾 ──
  const hasFu = caiGans.length > 0 || guanGans.length > 0;
  const kongChong = kong.some((z) => z === dayZhi);
  const luChong = (CLASH_MAP as Record<string, string>)[dayZhi];
  const chongDay = luChong ? zhis.includes(luChong) : false;
  if (hasFu && yinGans.length === 0 && (kongChong || (kong.length > 0 && chongDay))) {
    hits.push({
      rank: '夭③',
      track: '年夭',
      verdict: '福神往来得势（财官明透）自身旺相，太满而倾——柱中欠转生之神（印绶缺）且空陷之物刑冲我聚气之所（日支' + (kongChong ? '落空亡' : '被冲且旬空') + '）——富贵而年夭之戒',
      quote: QUOTE_TOTAL,
    });
  }

  // ── 夭④：本象化象皆得用而身化而不化根本不稳 ──
  // 化象：日干与邻干五合（甲己/乙庚/丙辛/丁壬/戊癸）；化而不化：合神存在但月令非化气当旺
  const WUHE: Readonly<Record<string, string>> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
  const hePartner = WUHE[dayGan];
  const heIdx = gans.findIndex((g, i) => i !== 2 && g === hePartner);
  const HUA_YUE: Readonly<Record<string, string>> = {
    甲: '土', 己: '土', 乙: '金', 庚: '金', 丙: '水', 辛: '水',
    丁: '木', 壬: '木', 戊: '火', 癸: '火',
  };
  if (heIdx >= 0) {
    // 月令支本气五行（简表：四正/四生/四库）
    const YUE_QI: Readonly<Record<string, string>> = {
      子: '水', 午: '火', 卯: '木', 酉: '金',
      寅: '木', 巳: '火', 申: '金', 亥: '水',
      辰: '土', 戌: '土', 丑: '土', 未: '土',
    };
    const yueQi = YUE_QI[zhis[1]];
    const huaElement = HUA_YUE[dayGan];
    const huaNotWang = yueQi !== huaElement;
    const benYong = caiGans.length > 0 || guanGans.length > 0;
    if (huaNotWang && benYong) {
      hits.push({
        rank: '夭④',
        track: '年夭',
        verdict: '本象与化象皆得用神为福（' + dayGan + hePartner + '合化' + huaElement + '象+本象财官得用）左右逢其源，然月令' + yueQi + '非化气当旺——其身却化而不化根本不稳，福源两歧之造',
        quote: QUOTE_TOTAL,
      });
    }
  }

  // ── 夭⑤：满局贵气（他柱三干皆财官印食）而日主无通根 → 身弱不任 ──
  // （三他柱上限 3 位，「满局」口径=年月时三干无一闲神）
  const guiCount = caiGans.length + guanGans.length + yinGans.length + shiGans.length;
  if (guiCount >= 3 && tonggenCount === 0) {
    hits.push({
      rank: '夭⑤',
      track: '年夭',
      verdict: '满局贵气（财官印食' + guiCount + '位明透）身弱不任——日主无一处通根，不任岁运克战，准上文年夭注',
      quote: QUOTE_TOTAL,
    });
  }

  if (hits.length === 0) return empty;
  const summary = hits.some((h) => h.track === '寿延')
    ? '贫贱而寿延：克战无倚/胞胎死绝而中和有救，定性注记不判生死'
    : '富贵而年夭：太满而倾/化而不化/身弱不任，定性注记不判生死';
  return { hits, summary };
}
