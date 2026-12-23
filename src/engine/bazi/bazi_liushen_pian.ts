/**
 * B1951 六神篇第 1 批（三命通会·六神篇，flat @391203~392121）
 * 语证（《三命通会》六神篇正文，喜忌总论之后、消息赋之前）：
 * ①正官佩印不如乘马——身旺官轻多见印绶则日主愈强而官愈弱，喜财旺之地生官尅印表里中和
 * ②七煞用财岂宜得禄——煞旺太过日主无依又加用财生煞日愈弱煞愈旺，弃命相从后岁运归禄恃强与煞战以寡敌众凶
 * ③印逢财而罢职——原用印绶不以官煞为倚，运行印官之地仕路得名，一遇财乡尅了印绶柱无比肩为救不免罢职投闲
 * ④财逢印以迁官——身旺用财再行财旺之地主不能胜，却要印旺流年助我根本反能进爵迁官不为贪财坏印之论
 * ⑤命当夭折食神孑立逢枭——七煞伤身原无正印为解，独食神一位制煞，柱无偏财遇枭神有力夺我食神纵煞伤身为祸滋烈
 * ⑥运至凶危羊刃重逢破局——専言用财无煞者大忌羊刃，岁运重逢羊刃劫财破局必有丧家囚狱之苦伤妻尅子之悲
 * ⑦争正官不可无伤——柱中多见比刃只有一位官星必然争夺有祸，不如运至伤官伤尽官星则比肩无争夺始可安
 * ⑧归七煞最嫌有制——四柱多见比肩争禄争财，年月透一七煞比肩知畏势必归之；岁运一遇食神制煞则柱无主制之神使比肩复乱如初散财破业
 * ⑨官居煞地难守其官——官为纯雅之人煞乃奸邪之暴客，官居煞党其势不能独立必混化为煞
 * ⑩煞在官乡岂能变煞——煞乃刚暴之人虽在官星礼义之乡终不由礼义而化故不能变煞为官
 * ⑪贪财坏印擢高科印分轻重——印重煞轻终不为贵要行财旺之运尅太过之印生不及之煞煞印相停必能超越；印轻逢财乃为大害
 * ⑫遇比用财纒万贯比得资扶——局中一七煞専权日主被制无暇用财，得比劫透露帮身岁运生扶可以敌煞而财始为我用
 * ⑬运到旺乡身反弱——从财从煞未成之象日主衰弱不肯弃命而从，运遇资扶之地必与财煞争敌不胜反遭其害
 * ⑭财逢劫处祸犹轻——身弱财多当之不能行，遇比劫分财助气而祸反轻
 *
 * B1953 六神篇第 2 批（@392253~394140 续 16 判据 ⑮~㉚）；B1955 第 3 批（㉛刃强财薄见煞生官 @399664 六神篇末条）
 * 口径（六神篇全部为「局象定性注记」，不评总分，诚实化标注）：
 * - 判据全部用可计算条件近似（干透/月令/三合/位次），与《三命通会》原文对照落锁；
 * - 原文中「运行」「岁运」类语义（②的后半/③的行运段）不实装，仅在 verdict 中以（运未见）诚实标注；
 * - 羊刃=日主临官前一位（阳刃）；阴干刃变按 B1851 口径不展开，六神篇「羊刃」统一按五行劫财位（帝旺前位）近似。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface LiuShenHit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface LiuShenReport {
  hits: LiuShenHit[];
  summary: string | null;
}

// 十干正官/七煞/正印/偏印（枭）/食神/伤官/正财/偏财/比肩/劫财
const LS_GAN: Record<string, { guan: string; sha: string; yin: string; xiao: string; shi: string; shang: string; cai: string; pian: string; bi: string; jie: string }> = {
  甲: { guan: '辛', sha: '庚', yin: '癸', xiao: '壬', shi: '丙', shang: '丁', cai: '己', pian: '戊', bi: '甲', jie: '乙' },
  乙: { guan: '庚', sha: '辛', yin: '壬', xiao: '癸', shi: '丁', shang: '丙', cai: '戊', pian: '己', bi: '乙', jie: '甲' },
  丙: { guan: '癸', sha: '壬', yin: '乙', xiao: '甲', shi: '戊', shang: '己', cai: '辛', pian: '庚', bi: '丙', jie: '丁' },
  丁: { guan: '壬', sha: '癸', yin: '甲', xiao: '乙', shi: '己', shang: '戊', cai: '庚', pian: '辛', bi: '丁', jie: '丙' },
  戊: { guan: '乙', sha: '甲', yin: '丁', xiao: '丙', shi: '庚', shang: '辛', cai: '癸', pian: '壬', bi: '戊', jie: '己' },
  己: { guan: '甲', sha: '乙', yin: '丙', xiao: '丁', shi: '辛', shang: '庚', cai: '壬', pian: '癸', bi: '己', jie: '戊' },
  庚: { guan: '丁', sha: '丙', yin: '己', xiao: '戊', shi: '壬', shang: '癸', cai: '乙', pian: '甲', bi: '庚', jie: '辛' },
  辛: { guan: '丙', sha: '丁', yin: '戊', xiao: '己', shi: '癸', shang: '壬', cai: '甲', pian: '乙', bi: '辛', jie: '庚' },
  壬: { guan: '己', sha: '戊', yin: '辛', xiao: '庚', shi: '甲', shang: '乙', cai: '丁', pian: '丙', bi: '壬', jie: '癸' },
  癸: { guan: '戊', sha: '己', yin: '庚', xiao: '辛', shi: '乙', shang: '甲', cai: '丙', pian: '丁', bi: '癸', jie: '壬' },
};

// 引文常量（语料逐字）
const Q_GUAN_YIN = '正官佩印不如乘马';
const Q_SHA_CAI = '七煞用财岂宜得禄';
const Q_YIN_CAI = '印逢财而罢职财逢印以迁官';
const Q_SHI_XIAO = '命当夭折食神孑立逢枭';
const Q_YANG_REN = '运至凶危羊刃重逢破局';
const Q_ZHENG_SHANG = '争正官不可无伤归七煞最嫌有制';
const Q_GUAN_SHA = '官居煞地难守其官煞在官乡岂能变煞';
const Q_TAN_CAI = '贪财坏印擢高科印分轻重';
const Q_BI_CAI = '遇比用财纒万贯比得资扶';
const Q_WANG_RUO = '运到旺乡身反弱财逢刼处祸犹轻'; // 语料原字「刼」
const Q_GUIREN = '贵人头上戴财官门克驷马';
const Q_WANGJIE = '生旺宫中藏亡刼勇夺三军'; // 语料原字「刼」
const Q_KUAMA = '为跨马以亡身因得禄而避位';
const Q_LIANGXIAN = '印解两贤之厄财勾六国之争';
const Q_ZHONGSHA = '众煞混行一仁可化一煞倡乱独力可擒';
const Q_YINSHA = '印居煞地化之以德煞居印地齐之以刑';
const Q_XIONGDI = '兄弟破财财得用煞官欺主主须从';
const Q_YIMA = '一马在廐人不敢逐一马在野人共逐之';
const Q_FUMU = '父母一离一合须知印绶临财';
const Q_FUQI = '夫妻随娶随伤葢为比肩伏马';
const Q_ZIWEI = '子位子填孤嗟伯道妻宫妻守贤齐孟光';
const Q_RUKU = '入库伤官阴生阳死幇身羊刃喜合嫌冲';
const Q_QUANREN = '权刃复行权刃刀药亡身财官再遇财官贪汚罢职';
const Q_LU_SHENG = '禄到长生原有印清任加官马行帝旺旧无伤宦途进爵';
const Q_CAIBO = '财旺身衰逢生即死';
const Q_RENQIANG = '刃强财薄见煞生官';

// 五行计数（干+支藏干主气近似：支以本气计）
const ZHI_ZHU: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};

// 阳干羊刃位（帝旺前一位，B1953 六神篇「羊刃/刼」口径——沿 B1851 阳刃主线，阴干刃变不展开）
const LS_YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 十干长生位
const LS_CHANGSHENG: Record<string, string> = {
  甲: '亥', 乙: '午', 丙: '寅', 丁: '酉', 戊: '寅',
  己: '酉', 庚: '巳', 辛: '子', 壬: '申', 癸: '卯',
};
// 十干墓库位（五行之墓：木未/火戌/金丑/水辰——干从五行）
const LS_MU: Record<string, string> = {
  甲: '未', 乙: '未', 丙: '戌', 丁: '戌', 戊: '戌',
  己: '戌', 庚: '丑', 辛: '丑', 壬: '辰', 癸: '辰',
};
// 天乙贵人位
const LS_TIANGUI: Record<string, string[]> = {
  甲: ['丑', '未'], 乙: ['子', '申'], 丙: ['亥', '酉'], 丁: ['亥', '酉'],
  戊: ['丑', '未'], 己: ['子', '申'], 庚: ['丑', '未'], 辛: ['寅', '午'],
  壬: ['卯', '巳'], 癸: ['卯', '巳'],
};
// 驿马位（三合局冲位）
const LS_YIMA: Record<string, string> = {
  寅: '申', 午: '申', 戌: '申', 申: '寅', 子: '寅', 辰: '寅',
  巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳',
};

/** 六神篇 14 条评估（语序 first-match 独立并列，命中即登记；定性注记不评总分） */
export function assessLiuShenPian(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): LiuShenReport {
  const empty: LiuShenReport = { hits: [], summary: null };
  const ss = LS_GAN[dayGan];
  if (!ss || pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  // 非日干的天干集合（透出）
  const tou = (g: string): number => gans.filter((x, i) => !(i === 2) && x === g).length;
  // 全柱（含支主气）计数
  const cntAll = (g: string): number => gans.filter((x) => x === g).length + zhis.filter((z) => ZHI_ZHU[z] === g).length;

  const guanTou = tou(ss.guan);
  const shaTou = tou(ss.sha);
  const yinTou = tou(ss.yin);
  const xiaoTou = tou(ss.xiao);
  const shiTou = tou(ss.shi);
  const caiTou = tou(ss.cai);
  const pianTou = tou(ss.pian);
  const biTou = tou(ss.bi);
  const jieTou = tou(ss.jie);
  const shangTou = tou(ss.shang);

  // 根：日主在支中通根（本气或藏干近似——用 ZHI_ZHU 主气 + 常见余气）
  const ZHI_CANG_LIGHT: Record<string, string[]> = {
    子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
    辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'],
    未: ['己', '乙', '丁'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
    戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
  };
  const hasRoot = zhis.some((z) => (ZHI_CANG_LIGHT[z] ?? []).includes(dayGan));
  // 身旺近似：通根或月令生扶（月支藏干生日主五行）
  const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
  const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const monthShengWo = (ZHI_CANG_LIGHT[monthZhi] ?? []).some((cg) => WU[cg] === SHENG[WU[dayGan]]);
  const bodyWang = hasRoot || monthShengWo;

  const hits: LiuShenHit[] = [];

  // ①正官佩印不如乘马：身旺近似+官透 1 位+印多透（≥2）+财不透（身旺官轻多见印绶日主愈强官愈弱）
  if (bodyWang && guanTou === 1 && yinTou >= 2 && caiTou === 0 && pianTou === 0) {
    hits.push({
      rank: '正官佩印不如乘马',
      verdict: '身旺官轻多见印绶则日主愈强而官愈弱——喜财旺之地生官尅印表里中和于此足以发福（运未见）',
      quote: Q_GUAN_YIN,
    });
  }

  // ②七煞用财岂宜得禄：煞透≥2+财透≥1+日主无根（煞旺太过日主无依用财生煞日愈弱煞愈旺——弃命从煞后忌归禄）
  if (shaTou >= 2 && (caiTou + pianTou) >= 1 && !hasRoot) {
    hits.push({
      rank: '七煞用财岂宜得禄',
      verdict: '煞旺太过日主无依又加用财生煞则日愈弱而煞愈旺——只得弃命相从以免侵凌之患（运未见；一遇岁运归禄恃强与煞战以寡敌众凶可知矣）',
      quote: Q_SHA_CAI,
    });
  }

  // ③印逢财而罢职：印透（原用印绶不以官煞为倚=官煞不透）+财透+无比肩为救
  if (yinTou >= 1 && guanTou === 0 && shaTou === 0 && (caiTou + pianTou) >= 1 && biTou === 0) {
    hits.push({
      rank: '印逢财而罢职',
      verdict: '原用印绶不以官煞为倚，一遇财乡尅了印绶柱无比肩为救不免罢职投闲（运未见；伤重者必死于异乡）',
      quote: Q_YIN_CAI,
    });
  }

  // ④财逢印以迁官：身旺用财（财透+身旺）+印透流年助本（局有印）——不为贪财坏印之论
  if ((caiTou + pianTou) >= 1 && yinTou >= 1 && bodyWang && guanTou === 0) {
    hits.push({
      rank: '财逢印以迁官',
      verdict: '身旺用财再行财旺之地主不能胜却要印旺助我根本——反能进爵迁官不为贪财坏印之论（运未见）',
      quote: Q_YIN_CAI,
    });
  }

  // ⑤食神孑立逢枭：七煞透伤身+原无正印解+独食神一位制煞+柱无偏财+枭透夺食
  if (shaTou >= 1 && yinTou === 0 && shiTou === 1 && (caiTou + pianTou) === 0 && xiaoTou >= 1) {
    hits.push({
      rank: '食神孑立逢枭',
      verdict: '七煞伤身原无正印为解独食神一位制煞——遇枭神有力夺我食神柱无偏财遇敌不免纵煞伤身为祸滋烈',
      quote: Q_SHI_XIAO,
    });
  }

  // ⑥羊刃重逢破局：用财无煞（财透煞不透）+劫透（羊刃）≥2 位（干+支主气）
  const jieAll = cntAll(ss.jie);
  if ((caiTou + pianTou) >= 1 && shaTou === 0 && jieAll >= 2) {
    hits.push({
      rank: '羊刃重逢破局',
      verdict: '専言用财无煞者大忌羊刃——岁运重逢羊刃劫财破局必有丧家囚狱之苦伤妻尅子之悲（运未见）',
      quote: Q_YANG_REN,
    });
  }

  // ⑦争正官不可无伤：比刃多（比+劫透≥2）+官星一位（透 1）
  if ((biTou + jieTou) >= 2 && guanTou === 1) {
    hits.push({
      rank: '争正官不可无伤',
      verdict: '柱中多见比刃只有一位官星必然争夺见有祸——不如运至伤官伤尽官星则比肩无争夺始可安（运未见）',
      quote: Q_ZHENG_SHANG,
    });
  }

  // ⑧归七煞最嫌有制：比肩多（透≥2）+年月透一七煞（比肩归之）+食神透（制煞则比肩复乱）
  const shaNianYue = gans[0] === ss.sha || gans[1] === ss.sha;
  const shiAny8 = shiTou >= 1 || zhis.some((z) => ZHI_ZHU[z] === ss.shi);
  if (biTou >= 2 && shaNianYue && shiAny8) {
    hits.push({
      rank: '归七煞最嫌有制',
      verdict: '四柱多见比肩必然争禄争财——年月透一七煞比肩知畏势必归之；岁运一遇食神制煞则柱无主制之神使比肩复乱如初（运未见）',
      quote: Q_ZHENG_SHANG,
    });
  }

  // ⑨官居煞地难守其官：官煞齐透（官居煞党混化为煞）
  if (guanTou >= 1 && shaTou >= 1) {
    hits.push({
      rank: '官居煞地难守其官',
      verdict: '官为纯雅之人煞乃奸邪之暴客——官居煞党其势不能独立必混化为煞虽官有纯雅之风安能守乎',
      quote: Q_GUAN_SHA,
    });
  }

  // ⑩煞在官乡岂能变煞：煞透而坐官乡月令（月支主气为官干）——终不由礼义而化
  if (shaTou >= 1 && ZHI_ZHU[monthZhi] === ss.guan) {
    hits.push({
      rank: '煞在官乡岂能变煞',
      verdict: '煞乃刚暴之人虽在官星礼义之乡终不由礼义而化——故不能变煞为官也',
      quote: Q_GUAN_SHA,
    });
  }

  // ⑪贪财坏印擢高科印分轻重：印重（印透≥2 或印透+月令印）+煞轻（煞透 1）——行财运尅太过之印生不及之煞煞印相停
  const yinAll = cntAll(ss.yin);
  if (yinTou >= 2 && shaTou === 1 && guanTou === 0) {
    hits.push({
      rank: '贪财坏印擢高科',
      verdict: '凡命印重煞轻终不为贵——要行财旺之运尅太过之印生不及之煞煞印相停必能超越（运未见；印轻逢财乃为大害）',
      quote: Q_TAN_CAI,
    });
  }

  // ⑫遇比用财纒万贯：一七煞専权（煞透 1 无官混）+日主被制（无根近似）+比劫透露（帮身敌煞）+财透
  if (shaTou === 1 && guanTou === 0 && (biTou + jieTou) >= 1 && (caiTou + pianTou) >= 1) {
    hits.push({
      rank: '遇比用财纒万贯',
      verdict: '局中一七煞専权日主被制则无暇用财——得比劫透露帮身岁运生扶不致衰弱可以敌煞而财始为我用（运未见）',
      quote: Q_BI_CAI,
    });
  }

  // ⑬运到旺乡身反弱：从财从煞未成（财或煞重透≥3+日主无根）——运遇资扶必与财煞争敌不胜
  const caiShaAll = cntAll(ss.cai) + cntAll(ss.pian) + cntAll(ss.sha);
  // 豁免：比劫透干帮身则日主不孤，不入「从财从煞未成」
  if (caiShaAll >= 3 && !hasRoot && shiTou === 0 && (yinTou + xiaoTou) === 0 && biTou === 0 && jieTou === 0) {
    hits.push({
      rank: '运到旺乡身反弱',
      verdict: '从财从煞未成之象日主衰弱不肯弃命而从——运遇资扶之地必与财煞争敌不胜反遭其害愈见弱矣（运未见）',
      quote: Q_WANG_RUO,
    });
  }

  // ⑭财逢劫处祸犹轻：身弱（无根+月不生）财多（财透≥2）+劫透 1（分财助气祸反轻）；注意日支坐比根（子/亥藏癸壬）则身旺不中
  if ((caiTou + pianTou) >= 2 && !bodyWang && jieTou >= 1 && shaTou === 0) {
    hits.push({
      rank: '财逢劫处祸犹轻',
      verdict: '身弱财多当之不能行——遇比劫分财助气而祸反轻',
      quote: Q_WANG_RUO,
    });
  }

  // ⑮贵人头上戴财官门克驷马：日主天乙贵人在支+官/煞透+财透（岁日互换贵人简化为主轴贵人坐支；空亡/劫害煞刃同宫不展开诚实标注）
  const guiZhis1953 = LS_TIANGUI[dayGan] ?? [];
  const guiInZhi = zhis.filter((z) => guiZhis1953.includes(z)).length;
  if (guiInZhi >= 1 && (guanTou >= 1 || shaTou >= 1) && (caiTou + pianTou) >= 1) {
    hits.push({
      rank: '贵人头上戴财官',
      verdict: '岁日互换贵人不遇空亡刼害煞刃同宫——上戴财官又居正位带合有根得时进气乃为贵富权掌兵刑非常之命（是官视财为尤要也；空亡刼害细辨不展开）',
      quote: Q_GUIREN,
    });
  }

  // ⑯生旺宫中藏亡劫勇夺三军：羊刃位与长生位同见支（亡神劫煞以羊刃支近似；年支纳音细辨不展开）
  const yrZhi1953 = LS_YANGREN[dayGan];
  const csZhi1953 = LS_CHANGSHENG[dayGan];
  if (yrZhi1953 && csZhi1953 && zhis.includes(yrZhi1953) && zhis.includes(csZhi1953)) {
    hits.push({
      rank: '生旺宫中藏亡劫',
      verdict: '八字中如带亡神刼煞得遇真正长生及长生临官帝旺——主武畧出羣有举鼎防山之勇也（年支纳音细辨不展开）',
      quote: Q_WANGJIE,
    });
  }

  // ⑰为跨马以亡身：柱中原多比劫无财用+岁运逢财贪其用比劫劫夺——局内近似：比劫（干+支主气）≥3 且财全无
  const biJieAll1953 = cntAll(ss.bi) + cntAll(ss.jie);
  if (biJieAll1953 >= 3 && (caiTou + pianTou) === 0) {
    hits.push({
      rank: '为跨马以亡身',
      verdict: '柱中原多比刼无财用岁运逢财日主乃贪其用比刼必然刼夺——重则损命丧家轻则休官罢职（运未见）',
      quote: Q_KUAMA,
    });
  }

  // ⑱印解两贤之厄：两煞（比一位多）透出并虐+印透化煞+无食（食透则归一煞制他条）
  if (shaTou >= 2 && (yinTou + xiaoTou) >= 1 && shiTou === 0) {
    hits.push({
      rank: '印解两贤之厄',
      verdict: '两煞透出天干并虐日主无食为救（纵有亦被枭神所夺者最凶）——若能用印化煞使降于我不独富贵出人且能享福（一云两贤官与煞也）',
      quote: Q_LIANGXIAN,
    });
  }

  // ⑲众煞混行一仁可化：煞≥3 力不能制+印透（以仁化煞）；⑳一煞倡乱独力可擒：煞恰 1+食透（一食制之自可以服）
  const shaAll1953 = cntAll(ss.sha);
  if ((shaTou >= 3 || (shaTou >= 2 && shaAll1953 >= 5)) && (yinTou + xiaoTou) >= 1) {
    hits.push({
      rank: '众煞混行一仁可化',
      verdict: '煞本待制而后服从若见煞多力不能制制之则必致叛——故不若用印以仁化煞使煞自降为妙喜印旺郷乃益其化（不宜再见制伏）',
      quote: Q_ZHONGSHA,
    });
  } else if (shaTou === 1 && shiTou >= 1) {
    hits.push({
      rank: '一煞倡乱独力可擒',
      verdict: '独煞倡乱势力有限——一食制之自可以服况食神多制者乎',
      quote: Q_ZHONGSHA,
    });
  }

  // ㉑印居煞地化之以德：印之长生宫坐煞支（如甲用申煞水印长生于申自能化煞）
  const yinCS1953 = LS_CHANGSHENG[ss.yin];
  const xiaoCS1953 = LS_CHANGSHENG[ss.xiao];
  const yinAnyCS1953 = (yinCS1953 && zhis.includes(yinCS1953)) || (xiaoCS1953 && zhis.includes(xiaoCS1953));
  if (shaTou >= 1 && yinAnyCS1953 && zhis.some((z) => ZHI_ZHU[z] === ss.sha)) {
    hits.push({
      rank: '印居煞地化之以德',
      verdict: '如甲日主用申为煞尅我无制——殊不知水印长生于申自能化煞不使凶暴（若干支多财乃成下格比旺财轻者用之更美）',
      quote: Q_YINSHA,
    });
  }

  // ㉒兄弟破财财得用：比肩成党（透≥2）柱中不见财官——比肩成党望空冲破财旺之宫而财方为我用（冲宫填实细辨不展开）
  if (biTou >= 2 && (caiTou + pianTou) === 0 && guanTou === 0 && shaTou === 0) {
    hits.push({
      rank: '兄弟破财财得用',
      verdict: '一局比肩日干専禄柱中不见财官则无所用——却要比肩成党望空冲破财旺之宫而财方为我之用（大怕填实冲宫留合比肩）',
      quote: Q_XIONGDI,
    });
  }

  // ㉓一马在廐人不敢逐：财明透干且位无遮拦（年/月位）+比劫不紧贴（近似：财透≥1+比劫透 0）——财伏比下（在野）归㉔
  if ((caiTou + pianTou) >= 1 && biTou === 0 && jieTou === 0) {
    hits.push({
      rank: '一马在廐人不敢逐',
      verdict: '马财也乃比肩必争之物——若财明透干柱中特立无遮拦者譬如马之在廐其分素定比肩不敢明逐（大怕背财运道三合六合之乡比肩乘机暗窃；运未见）',
      quote: Q_YIMA,
    });
  }

  // ㉔夫妻随娶随伤：财下原伏比肩（支藏干含比/劫而财透）+煞制不遂夺之机+食神制煞又纵志夺——近似：财透≥1+支藏比劫≥1+煞透≥1
  const zhiCangBJ1953 = zhis.filter((z) => (ZHI_CANG_LIGHT[z] ?? []).includes(ss.bi) || (ZHI_CANG_LIGHT[z] ?? []).includes(ss.jie)).length;
  if ((caiTou + pianTou) >= 1 && zhiCangBJ1953 >= 1 && shaTou >= 1) {
    hits.push({
      rank: '夫妻随娶随伤',
      verdict: '凡论财为妻室财逢旺用之年当得美妻——若财下原伏比肩因被煞神制伏不遂可夺之机（一遇其财又见食神制煞则纵志夺财妻难久处；岁运细辨不展开）',
      quote: Q_FUQI,
    });
  }

  // ㉕子位子填孤嗟伯道：时支见伤官/食神填实（官煞之子位被食伤占）——近似：时支主气为食或伤
  if (ZHI_ZHU[zhis[3]] === ss.shi || ZHI_ZHU[zhis[3]] === ss.shang) {
    hits.push({
      rank: '子位子填孤嗟伯道',
      verdict: '子者官煞也子位者生时也时上要财及用官煞生旺之气不逢刑害孤虚——若官失其令更有伤官食神为妬径来时上填实反有伯道之叹（时支主气食伤）',
      quote: Q_ZIWEI,
    });
  } else if (ZHI_ZHU[zhis[3]] === ss.cai || ZHI_ZHU[zhis[3]] === ss.pian) {
    // ㉖妻宫妻守贤齐孟光：日支本宫坐财（妻乃得位）+不逢比刃（透 0）
    hits.push({
      rank: '妻宫妻守贤齐孟光',
      verdict: '妻者财也妻宫者日支本宫若见其妻乃得位矣——不逢比刄不遇刑冲不有桃花红艳煞仍得天月二德贵人同处者不惟有过道韫之才且有孟光之德（刑冲桃花德煞细辨不展开）',
      quote: Q_ZIWEI,
    });
  }

  // ㉗入库伤官阴生阳死：伤官透+伤官墓库支（伤官归库岁运逢之多见丧亡横祸；五阴伤官返防无咎——阴干日主诚实豁免）+刃喜合嫌冲近似：刃支与煞干同现
  const shangMu1953 = LS_MU[dayGan];
  const isYinGan1953 = '乙丁己辛癸'.includes(dayGan);
  if (shangTou >= 1 && shangMu1953 && zhis.includes(shangMu1953) && !isYinGan1953) {
    hits.push({
      rank: '入库伤官阴生阳死',
      verdict: '凡伤官归库岁运逢之多见丧亡横祸——殊不知五阴伤官于此返防无咎（岁运细辨不展开；刃乃幇身之物大怕身旺逢之得一重煞与刃作合化为权星若见官与刃冲战乃为恶煞当审其轻重好恶）',
      quote: Q_RUKU,
    });
  }

  // ㉘权刃复行权刃刀药亡身：身旺用煞刃两端（煞透+刃支）——煞旺喜行制乡刃旺喜行煞乡运交细辨诚实标注（运未见）
  if (shaTou >= 1 && yrZhi1953 && zhis.includes(yrZhi1953) && bodyWang) {
    hits.push({
      rank: '权刃复行权刃刀药亡身',
      verdict: '权煞也刄兵也身旺用此两端乃兵刑首出之人也——煞旺喜行制乡刃旺喜行煞乡（若原煞旺复行煞旺之乡立业建功处不免死于刀剑之下刃多再逢羊刃之地进禄得财处必然终于药食之间；运未见）',
      quote: Q_QUANREN,
    });
  }

  // ㉙禄到长生原有印清任加官马：官透衰弱+印透（官遇长生便见清竒成立且有顾印之情三者之用既周必进爵）+财失时（居官未显要待帝旺临官岁运——运未见）
  const guanCS1953 = LS_CHANGSHENG[ss.guan];
  if (guanTou >= 1 && yinTou >= 1 && guanCS1953 && zhis.includes(guanCS1953)) {
    hits.push({
      rank: '禄到长生原有印清',
      verdict: '原用官星衰弱不能称印绶之荣若官遇长生便见清竒成立且有顾印之情——印乃扶身之本三者之用既周于此必然进爵（任加官马行帝旺旧无伤宦途进爵；岁运段运未见）',
      quote: Q_LU_SHENG,
    });
  }

  // ㉚财旺身衰逢生即死：财多（干+支主气≥3）身弱（无根+月不生）+长生位在支（一遇长生之地即便倚强苟图财未得而祸随至）
  const caiAll1953 = cntAll(ss.cai) + cntAll(ss.pian);
  if (caiAll1953 >= 3 && !hasRoot && !bodyWang) {
    hits.push({
      rank: '财旺身衰逢生即死',
      verdict: '财旺身衰力不能任意若与之相忘反见所守安然——一遇长生之地即便倚强苟图财未得而祸随至矣（长生乃岁运遇之局内近似不设；运未见）',
      quote: Q_CAIBO,
    });
  }

  // ㉛刃强财薄见煞生官（B1955）：财薄（财透≤1 且全柱财≤1——薄也）+刃强（羊刃支在局或劫透，劫全柱≥2——羊刃刼财）+官用微眇（官透 1）+一位七煞（透 1）。
  // 合刃机理：阳干七煞与劫财天然天干五合（乙庚/丁壬/甲己/丙辛/戊癸）——煞合刃制劫护财，「弃财以苏财病」财得生官官自旺；
  // 「又不可有见煞混官之嫌」——官煞并透即⑨官居煞地形态，本条并列登记并在 verdict 诚实警示。
  const caiAll1955 = cntAll(ss.cai) + cntAll(ss.pian);
  const jieAll1955 = cntAll(ss.jie);
  const yrZhi1955 = LS_YANGREN[dayGan];
  if (
    yrZhi1955 &&
    guanTou === 1 &&
    shaTou === 1 &&
    (caiTou + pianTou) <= 1 &&
    caiAll1955 <= 1 &&
    ((yrZhi1955 && zhis.includes(yrZhi1955)) || jieTou >= 1) &&
    jieAll1955 >= 2
  ) {
    hits.push({
      rank: '刃强财薄见煞生官',
      verdict: '用官微眇而财又浅薄——葢因羊刃刼财不能生官则官无倚矣；如见一位七煞合刃弃财以苏财病足以生官官自旺矣（学者于此又不可有见煞混官之嫌——官煞并透须审其轻重好恶）',
      quote: Q_RENQIANG,
    });
  }

  if (hits.length === 0) return empty;
  const summary = '六神篇（定性注记不评总分）：正官佩印不如乘马/七煞用财岂宜得禄/印逢财而罢职/财逢印以迁官/食神孑立逢枭/羊刃重逢破局/争正官不可无伤/归七煞最嫌有制/官居煞地难守其官/煞在官乡岂能变煞/贪财坏印擢高科/遇比用财纒万贯/运到旺乡身反弱/财逢劫处祸犹轻/贵人头上戴财官/生旺宫中藏亡劫/为跨马以亡身/印解两贤之厄/众煞混行一仁可化/一煞倡乱独力可擒/印居煞地化之以德/兄弟破财财得用/一马在廐人不敢逐/夫妻随娶随伤/子位子填孤嗟伯道/妻宫妻守贤齐孟光/入库伤官阴生阳死/权刃复行权刃刀药亡身/禄到长生原有印清/财旺身衰逢生即死/刃强财薄见煞生官';
  return { hits, summary };
}
