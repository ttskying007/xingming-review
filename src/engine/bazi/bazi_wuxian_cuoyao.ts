/**
 * B3040 巫咸撮要第一切片（通会卷十 L367615-372269，7 大节 4654 字）
 * 机判 4 组 8 判（纯干支注记级，并列多命中全出——同 B3034/B3035/B3036 决策）：
 *  ① 二德豪富：日/时柱带天德（值干查干值支查支）且日/时柱干为月德→「日时俱逢二德百事无凶」；
 *    再值财官透干→「更值财官定主豪富」（半句分支）。
 *  ② 三合滋荣组：亥卯未全+甲乙日→滋荣；寅午戌全+丙丁日→聚福；申子辰全+壬癸日→
 *    润下文学贵显；巳酉丑全+庚辛日→从革；辰戌丑未全+戊己日→忻逢四季·稼穑经商。
 *  ③ 主本鬼官：主方（比和+印生）干支党数≥4 且大于鬼方（克我）→「主本有力鬼可为官」；
 *    主方≤2 且鬼方≥2→「本主无气官来作鬼」（互斥两分支）。
 *  ④ 宫位组：年支月支同五行（比和）→岁月相扶因祖而发；日支时支六冲→时日相冲妻子无功；
 *    日干十二长生在年支月支均衰/病/死/墓/绝→衰墓平生孤立；均长生/沐浴/冠带/临官/帝旺→
 *    生旺一世峥嵘。
 *
 * 重叠登记（不另立）：官煞混杂=B2375 渊海混杂域；伤官四柱分级=bazi_shangguan_lun 在库；
 * 魁罡/金神=B2371/B2395；建禄无财=建禄格域；归禄月逢羊刃=归禄域；羊刃逢印绶/逢合=羊刃域；
 * 飞刃伏刃/三奇/四旺四生/身弱财旺=各域在库；润下/稼穑格主域在库（本批为巫咸「滋荣/聚福」
 * 日干×三合组合句语境另立）。
 *
 * 诚实登记（不实装）：
 *  - 「化气入格不破大显贵/化气失局有伤」——化格真伪细法（化气失局判据繁）另批。
 *  - 「金神运到水乡身尸分拆」——运触发域句（金神本神 B2395 在库，运级另评）。
 *  - 「五行德性句群」B3041 另评（卷十 L369447-369485）：木败不仁/金衰寡义/火防无礼之軰/
 *    水浊失智/土遭木尅言常失信/金鬼好杀/水盛多淫——「火防」定谳=「妨」形讹（同段互文
 *    「无礼之刑」+L224473「火主礼自絶则无礼」+卷十二 L419784「火主礼」，仿「水浊失智之人」
 *    句式）；「败/衰/浊」失地口径（十二长生绝位 vs 五行计数弱势）未定谳，另批。
 *  - 「绝不能取生下之财/衰不能敌旺中之鬼/身旺禄衰却喜禄生之地」——强弱语义与 yongshen
 *    域同象（喜忌运级另评）。
 *  - 「官煞混杂为人好色多淫有财印者吉」——B2375 同象（财印细法差异登记）。
 *  - B3041 对拍余段同象：煞化为印早擢巍科=B2141 杀印相生域；财旺生官少受贻泽=B1841
 *    正财篇；下一片候选=扶官扶煞/合正合偏（官煞同来治理细法）+暗中藏煞/空中祸害
 *    （藏煞×空亡组合，月下用神语境）。
 *  - 玉井奥诀 167 注（19111 字）=方法论篇为主，逐注机判评估留后续批次。
 *
 * B3043 第二切片（L369425-369515 细法段，同函数追加 4 判，并列多命中全出）：
 *  ⑤ 官煞同来：月支藏干（ZHI_CANG_GAN 主气）与年/时支藏干中同现官（克我异性）与煞
 *    （克我同性）→「官煞同来要知扶官扶煞」注记（治理取舍=扶官扶煞细法，B2375 域）。
 *  ⑥ 合正合偏：日干与邻柱干（月/时）成五合（WUHE）且合神为日干正财/偏财（我克者）
 *    →「偏正相防须知合正合偏」注记（日干五合=合财，正偏财并见则相防）。
 *  ⑦ 暗中藏煞×空中祸害：日柱旬空（ZHIXUN_KONGWANG 表）落年/月/时支且该支藏干有煞
 *    （克我同性=藏煞）→「暗中藏煞须明月下用神见处无财必受空中祸害」——再值四柱干
 *    无日干之财（我克者不透）→全句注记；有财透→半句注记（见处有财免祸）。
 *  ⑧ 羊刃防合+劫财贫窘：日干羊刃支（禄前一辰，阳干取刃）与月/时支六合（LIUHE 表）→
 *    「羊刃更兼防合千里徒流」（「防」=「刑」形讹考证——防无刑义而「羊刃更兼刑合」为
 *    羊刃篇常语，合则引动刃煞）；再值年/时干为劫财（同我异性）且柱有财→追加
 *    「用财若遇劫夺一生贫窘」。
 * B3044 第三切片（C 段 L369965+「平生显迹用神败衰」段，同函数追加 5 判）：
 *  ⑨ 魁罡冲克：日柱魁罡（庚辰/庚戌/壬辰/戊戌）且柱内辰戌并见（冲）→「魁罡相逢冲克
 *    多遭刑狱」（魁罡本神 B2371 在库，冲克细法本批另立）。
 *  ⑩ 阳火墓绝：丙日干+四支含戌（丙墓）或亥（丙绝）→「阳火死于墓绝性凶顽多为酷吏」。
 *  ⑪ 阴火生养：丁日干+四支含酉（丁长生）或戌（丁养，阴干逆行）→「阴火生于长养人
 *    丰厚当为富豪」。
 *  ⑫ 时临鬼地：时支藏干有克我之干（官/煞）且天干无印（生我）无食伤（我生）→
 *    「时临鬼地无制多贫」。
 *  ⑬ 壬趋艮位：壬日+寅时（艮位）→「壬趋艮位遇之则发资财」；再值亥月→追加
 *    「六壬趋艮逢亥月当以贫论」（同段互文，贫论分支）。
 * B3045 第四切片（时柱句群+同段余句，同函数追加 6 判）：
 *  ⑭ 日禄归时不遇财印：时支=日干禄位+天干无财（我克）无印（生我）→「日禄归时不遇
 *    财印亦难发」（归禄域 bazi_guilu_ge 青云得路为「没官星」正向格，本判=财印维度
 *    细法，语境不同首批，头注注明）。
 *  ⑮ 时上偏财：时干=日干偏财（我克同性）→「时上偏财运至兄弟之位主妻灾」（怕兄弟
 *    B2163 同柱位语境不同；运级句作注记）。
 *  ⑯ 时上羊刃：时支=羊刃→「时上羊刃岁遇偏正之财生凶祸」（流年遇财细法注记）。
 *  ⑰ 偏官时上无情：时干=煞（克我同性）+柱无食神→「偏官时上逢无情有祸」；有制=
 *    「时上偏官有制」B2153 域正向不装。
 *  ⑱ 六甲庚辛重：甲日+庚辛干合计≥2（煞官重犯）→「六甲日遇庚辛若重多必主灾厄」。
 *  ⑲ 六丙居亥子无制：丙日+支亥/子合计≥2（官煞旺地）+干无木（印）无土（食伤制化）→
 *    「六丙身居亥子无制伏定是贫儒」。
 * 诚实登记（C 段余句对拍定谳）：用神败衰×禄马权重组（带禄不能为福/有官无马·有马无官/
 * 五行忌沐浴逢伤/木火忌申酉·衰金畏旺火=五行喜忌域/运至财官=运级）另评/羊刃金神遇七煞=金神带煞 B2053 同象/双辰夹角·寡宿
 * 孤辰偏生庶出=B2407·B2413 产育形证域/壬水骑龙=bazi_patterns B2005 总格域/乙木捕
 * 防遇子=六乙鼠贵 B2047 同象（捕防=捕鼠形讹）/月生日干无财气=印绶格域 B 登记重叠/
 * 官印有伤爵位亏停=细法模糊另评/格局无破无刑=泛句需格局引擎配合/妻宫羸弱犯劫损妻·
 * 兄弟位柔见官强=六亲域另批/天元羸弱失时=源髓歌域@76238 同语/日旺无依离祖=IN 已
 * 有同语域/正官被合名利皆虚=readings「正官逢合」同象/七煞被合反凶为吉=煞合去贵域
 * 细法另批/煞旺身衰=杀重身轻同象/官柔煞扰=混杂 B2375 同象/财旺身强叠积=又诀域同
 * 象/甲辰甲戌落寅亥=干音火木 bazi_ganshen_bianti 域/六阴朝阳逢季月降格细法另批。
 * B3053 剩余另评句回扫（同函数追加 3 判，B3044 另评清单清偿）：
 *  ㉖ 败衰禄马双分支：主方党数≤3（败衰）+禄位支在柱→「用神败衰带禄不能为福」
 *    （细分有官无马职微/有马无官身贱）；≥5+禄位+贵合（干五合见）+官干透→「禄
 *    马气旺遇贵合主显荣」。两分支互斥；驿马位=YIMA_ZHI 三合冲位表。
 *  ㉗ 六阴朝阳季月降格：辛日戊子时（bazi_patterns 总格域同源）+月支四库→
 *    「只作印绶」降格注记（防=绶形讹 B3041 定谳口径）。
 *  ㉘ 七煞被合：煞干（克我同性，任意柱位含年干，排除日干）与日干以外干五合→
 *    「七煞被合处世反凶为吉」；正官被合=readings「正官逢合」同象维持不重装。
 * B3055 官印有伤细法（同函数追加 1 判，巫咸余三项再清偿）：
 *  ㉙ 官印有伤：官干（克我异性）+伤官干（我生异性）同柱群→伤官直犯官星；
 *    有印无财=「官印有伤有损爵位亏停」（印在而伤犯）/无印无财=伤官犯官轻案；
 *    见财=财化伤生官 jingfang_1 解救侧不立案。
 * B3053 维持登记：格局无破无刑（泛句需格局引擎）/妻宫羸弱犯劫损妻·
 * 兄弟位柔见官强（六亲域另批）——另评清单余两项。
 * B3048 前段回扫（天元神趣经首段+主本鬼官第三态，同函数追加 3 判）：
 *  ⑳ 季旺遇鬼无害：日干于月支临官/帝旺（土日+月支四库）+四柱干有克我之鬼→
 *    「春生甲乙居寅卯岂怕庚辛…土生四季得时而遇鬼其伤无害」。
 *  ㉑ 阴生四正：阴日干+时支=长生位（乙午/丁酉/己酉/辛子/癸卯，四正旺地）→
 *    「阴生四正时旺者身贵家荣」（⑪丁火专句并列双出，语境不同）。
 *  ㉒ 鬼身皆衰：主方党数≤2 且鬼方干≤1（三分互斥之第三态）→「鬼身皆衰男必
 *    飘蓬女作师尼」（③②分支 verdict 已并入「肢体伤残/凶徒」果报——B3048 回扫
 *    复核实证；性别分支不可机判（PillarLite 无性别），原句照录不分支）。
 * B3048 诚实登记（前段回扫余句）：「金绝艮北火没干西木落坤南水到巽东」五行绝位
 * 句群=⑩阳火墓绝泛化重叠（丙亥双出风险，口径定谳另批）；「时日空亡难为妻子」
 * （旬空口径：日柱旬空不含日支自身，取年柱旬空落日/时支未定谳另批）；「孤鸾再遇
 * 伤煞三刑六害冲击」孤鸾煞 B 域待查（候选盘查全域 grep 未做）另批；「互禄互马
 * 共羡黑头公相」禄马交驰域（紫微侧 B2666 已装，八字侧格域另批）；「印临天乙受
 * 盛世之封」印坐天乙细法另批；「化气失局有伤」维持 B3040 登记。
 * B3050 玉井奥诀前段首实装（通会玉井奥诀 L387840±，两判）：
 *  ㉔ 化气真财官：日干所属五合组化神 X，四柱干见另组化神 Y=X 所克→真化气之财；
 *    Y=克 X→真化气之官（原文例丙辛化水：戊癸化火为财/甲己化土为官，「余皆类
 *    此推之」泛化五组；食伤对组不触发；财官可并列双出）。
 *  ㉕ 财官倚局：柱支三合成财/官五行之局（土局=四库全）→「致精要倚局神器完清纯」。
 * B3050 诚实登记（玉井前段 L382330~391500 方法论句，不可机判）：以日为本象化象/
 * 坐下支神先求其意/月气浅深何者主权/地支至切党盛为强（冲拱刑合五防）/专执用神
 * （用神太过不及倾覆）=yongshen 用神域同象；气气切穷/造物原本体/器完根基/
 * 法如搜检/物须提豁/荣枯显藏/夺胎换骨/得天时得位得权/交战伤残=方法论定性叙述；
 * 「财官杂气吉为库凶为墓」判据繁另批；「上生下脱气子旺母衰三窃一生」细法另批；
 * 「五气布定能培能竭」=十二长生生泄同象；「一辰聚藏贵煞自旺自生」=神煞域另批；
 * 「空亡消息真假轻重（五阳戌切五阴亥切/上肩一位十恶大败）」=B3043 旬空域延伸
 * 细法另批；「官贵抑扶两立称停」泛句另评。
 */


import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { CHANGSHENG_START } from '../constants.ts';

export interface WuXianHit {
  grid: string;
  verdict: string;
  quote: string;
}

const GAN_WX: Readonly<Record<string, string>> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ganWx = (g: string): string => GAN_WX[g] ?? '';

/** 天德表（shensha_calc 同源口径：月支→值干或值支） */
const TIANDE: Readonly<Record<string, string>> = {
  寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲',
  申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚',
};
/** 月德表（月支三合组→干） */
const YUEDE: Readonly<Record<string, string>> = {
  寅: '丙', 午: '丙', 戌: '丙', 申: '壬', 子: '壬', 辰: '壬',
  亥: '甲', 卯: '甲', 未: '甲', 巳: '庚', 酉: '庚', 丑: '庚',
};
/** 六冲表 */
const CHONG: Readonly<Record<string, string>> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
  卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};
/** 三合局组 */
const SANHE_GROUPS: ReadonlyArray<readonly string[]> = [
  ['亥', '卯', '未'], ['寅', '午', '戌'], ['申', '子', '辰'], ['巳', '酉', '丑'],
];
const SIKU = ['辰', '戌', '丑', '未'];

/** 十二长生阶段表（bazi_engine 同序） */
const CHANGSHENG_STAGES = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
const DIZHI_12 = '子丑寅卯辰巳午未申酉戌亥';

function changshengStage(dayGan: string, zhi: string): string {
  const cfg = CHANGSHENG_START[dayGan];
  if (!cfg) return '平';
  const startIdx = DIZHI_12.indexOf(cfg.startZhi);
  const targetIdx = DIZHI_12.indexOf(zhi);
  if (startIdx === -1 || targetIdx === -1) return '平';
  const steps = cfg.direction > 0
    ? (targetIdx - startIdx + 12) % 12
    : (startIdx - targetIdx + 12) % 12;
  return CHANGSHENG_STAGES[steps % 12];
}

const allGans = (ps: PillarLite[]): string[] => ps.map((p) => p.gan).filter(Boolean);
const allZhis = (ps: PillarLite[]): string[] => ps.map((p) => p.zhi).filter(Boolean);

/** 巫咸撮要第一切片主入口：并列多命中全出 */
export function assessWuXianCuoyao(ps: PillarLite[], dayGan: string): WuXianHit[] {
  const out: WuXianHit[] = [];
  if (!ps || ps.length < 4 || !dayGan) return out;
  const gans = allGans(ps);
  const zhis = allZhis(ps);
  const mZhi = ps[1].zhi;
  const dWx = ganWx(dayGan);

  // ① 二德豪富：日/时柱带天德（值干查干值支查支）+日/时柱干为月德
  const tianDeVal = mZhi ? TIANDE[mZhi] : undefined;
  const yuedeGan = mZhi ? YUEDE[mZhi] : undefined;
  if (tianDeVal && yuedeGan) {
    const dayP = ps[2], hourP = ps[3];
    const dayHasTiande = tianDeVal.length === 1 && GAN_WX[tianDeVal]
      ? dayP.gan === tianDeVal || dayP.zhi === tianDeVal
      : dayP.zhi === tianDeVal;
    const hourHasTiande = tianDeVal.length === 1 && GAN_WX[tianDeVal]
      ? hourP.gan === tianDeVal || hourP.zhi === tianDeVal
      : hourP.zhi === tianDeVal;
    const dayHasYuede = dayP.gan === yuedeGan;
    const hourHasYuede = hourP.gan === yuedeGan;
    if ((dayHasTiande || hourHasTiande) && (dayHasYuede || hourHasYuede)) {
      const keWo = KE_WX[dWx];
      const woKe = WOKE_WX[dWx];
      const hasCaiGuan = gans.some((g) => ganWx(g) === keWo || ganWx(g) === woKe);
      out.push({
        grid: hasCaiGuan ? '二德豪富' : '二德日时',
        verdict: hasCaiGuan
          ? '日时俱逢二德百事无凶，更值财官定主豪富'
          : '日时俱逢二德百事无凶（原注更值财官定主豪富——柱无财官透，半句注记）',
        quote: '日时俱逢二徳百事无凶更值财官定主豪富',
      });
    }
  }

  // ② 三合滋荣组（日干×三合全）
  const sanheHit = SANHE_GROUPS.find((grp) => grp.every((z) => zhis.includes(z)));
  if (sanheHit) {
    const grpWx = SANHE_WX[sanheHit.join('')];
    if (grpWx && grpWx === dWx) {
      out.push({
        grid: '三合滋荣',
        verdict: SANHE_NAMES[sanheHit.join('')],
        quote: '亥夘未滋荣甲乙寅午戌聚福丙丁壬癸喜生润下庚辛爱见从革戊巳忻逢四季水润下兮文学贵显土稼穑兮富贵经商',
      });
    }
  }
  // 四库全+戊己日：忻逢四季
  if (dWx === '土' && SIKU.every((z) => zhis.includes(z))) {
    out.push({
      grid: '三合滋荣',
      verdict: '戊己忻逢四季，土稼穑兮富贵经商',
      quote: '戊巳忻逢四季土稼穑兮富贵经商',
    });
  }

  // ③ 主本鬼官（党数口径：主方=比和+印生；鬼方=克我）
  const keWo = KE_WX[dWx];
  const shengWo = SHENG_WX[dWx];
  let zhuCount = 0, guiCount = 0;
  for (const g of gans) {
    const w = ganWx(g);
    if (w === dWx || w === shengWo) zhuCount++;
    if (w === keWo) guiCount++;
  }
  for (const z of zhis) {
    const w = ZHI_WX[z];
    if (w === dWx || w === shengWo) zhuCount++;
    if (w === keWo) guiCount++;
  }
  if (zhuCount >= 4 && zhuCount > guiCount) {
    out.push({
      grid: '主本有力',
      verdict: '主本有力鬼可为官——身旺任官，官来作贵不作鬼',
      quote: '主本有力鬼可为官本主无气官来作鬼',
    });
  } else if (zhuCount <= 2 && guiCount >= 2) {
    out.push({
      grid: '本主无气',
      verdict: '本主无气官来作鬼——身衰鬼旺，肢体伤残凶徒之命慎防',
      quote: '主本有力鬼可为官本主无气官来作鬼',
    });
  }

  // ④ 宫位组
  // 岁月相扶：年支月支同五行（比和）
  const yZhi = ps[0].zhi;
  if (yZhi && mZhi && ZHI_WX[yZhi] === ZHI_WX[mZhi]) {
    out.push({
      grid: '岁月相扶',
      verdict: '岁月相扶因祖而发——年月比和，祖业根基可恃',
      quote: '嵗月相扶因祖而发',
    });
  }
  // 时日相冲：日支时支六冲
  const dZhi = ps[2].zhi, hZhi = ps[3].zhi;
  if (dZhi && hZhi && CHONG[dZhi] === hZhi) {
    out.push({
      grid: '时日相冲',
      verdict: '时日相冲妻子无功——日时冲克，妻宫子位难安',
      quote: '时日相冲妻子无功',
    });
  }
  // 衰墓/生旺：日干十二长生在年支月支
  if (yZhi && mZhi) {
    const s1 = changshengStage(dayGan, yZhi);
    const s2 = changshengStage(dayGan, mZhi);
    const weak = ['衰', '病', '死', '墓', '绝'];
    const strong = ['长生', '沐浴', '冠带', '临官', '帝旺'];
    if (weak.includes(s1) && weak.includes(s2)) {
      out.push({
        grid: '衰墓孤立',
        verdict: `衰墓平生孤立——日干于年月支均处${s1 === s2 ? s1 : s1 + '与' + s2}地`,
        quote: '衰墓平生孤立',
      });
    } else if (strong.includes(s1) && strong.includes(s2)) {
      out.push({
        grid: '生旺峥嵘',
        verdict: `生旺一世峥嵘——日干于年月支均处${s1 === s2 ? s1 : s1 + '与' + s2}地`,
        quote: '生旺一世峥嵘',
      });
    }
  }

  // ⑤ 官煞同来（B3043）：月支主气为我克（财）之外，柱内同见克我异性（官）与克我同性（煞）干
  const guanList = gans.filter((g) => ganWx(g) === KE_WX[dWx]);
  const shaList = guanList.filter((g) => yinYang(g) === yinYang(dayGan));
  const zhengGuanList = guanList.filter((g) => yinYang(g) !== yinYang(dayGan));
  if (shaList.length > 0 && zhengGuanList.length > 0) {
    out.push({
      grid: '扶官扶煞',
      verdict: `官煞同来要知扶官扶煞——${shaList.join('、')}（煞）与${zhengGuanList.join('、')}（官）同见，须明取舍`,
      quote: '官煞同来要知扶官扶煞',
    });
  }

  // ⑥ 合正合偏（B3043）：日干与月/时干五合且合神为我克者（财），正偏财并见→偏正相防
  const myCaiWx = WOKE_WX[dWx];
  const caiGans = gans.filter((g) => ganWx(g) === myCaiWx);
  const zhengCai = caiGans.filter((g) => yinYang(g) !== yinYang(dayGan));
  const pianCai = caiGans.filter((g) => yinYang(g) === yinYang(dayGan));
  const dayHe = WUHE_MAP[dayGan];
  const heTargets = [ps[1].gan, ps[3].gan];
  if (
    dayHe &&
    heTargets.includes(dayHe) &&
    ganWx(dayHe) === myCaiWx &&
    zhengCai.length > 0 &&
    pianCai.length > 0
  ) {
    out.push({
      grid: '合正合偏',
      verdict: `偏正相防须知合正合偏——日干${dayGan}合${dayHe}（财），柱中正偏财并见`,
      quote: '偏正相防须知合正合偏',
    });
  }

  // ⑦ 暗中藏煞×空中祸害（B3043）：年/月/时支落日柱旬空且藏干有煞；四柱干无财→全句
  const dayPillar = `${ps[2].gan}${ps[2].zhi}`;
  const kong = ZHIXUN_KONGWANG[dayPillar];
  if (kong) {
    const otherZhis = [ps[0].zhi, ps[1].zhi, ps[3].zhi];
    const kongZhis = otherZhis.filter((z) => z && kong.includes(z));
    const cangSha = kongZhis.some((z) => (ZHI_CANG_LOCAL[z] ?? []).some((g) => ganWx(g) === KE_WX[dWx] && yinYang(g) === yinYang(dayGan)));
    if (kongZhis.length > 0 && cangSha) {
      const caiTou = gans.some((g) => ganWx(g) === myCaiWx);
      if (!caiTou) {
        out.push({
          grid: '空中祸害',
          verdict: `暗中藏煞须明月下用神，见处无财必受空中祸害——旬空${kong.join('')}支${kongZhis.join('、')}藏煞且明处无财`,
          quote: '暗中藏煞须明月下用神见处无财必受空中祸害',
        });
      } else {
        out.push({
          grid: '藏煞见财',
          verdict: `暗中藏煞须明月下用神——旬空${kong.join('')}支藏煞，幸见处有财引化`,
          quote: '暗中藏煞须明月下用神',
        });
      }
    }
  }

  // ⑧ 羊刃防合+劫财贫窘（B3043）：羊刃（禄前一辰）与月/时支六合；再值劫财透年/时
  const yangRenZhi = yangrenOf(dayGan);
  if (yangRenZhi) {
    const renZhis = [ps[1].zhi, ps[3].zhi].filter((z) => z && LIUHE_MAP[z] === yangRenZhi);
    const zhiHasRen = zhis.includes(yangRenZhi);
    if (zhiHasRen && renZhis.length > 0) {
      out.push({
        grid: '羊刃防合',
        verdict: `羊刃更兼防合千里徒流——刃支${yangRenZhi}与${renZhis.join('、')}六合（「防」=「刑」形讹，合则引动刃煞）`,
        quote: '羊刃更兼防合千里徒流',
      });
    }
    const jieGans = [ps[0].gan, ps[3].gan].filter((g) => g && ganWx(g) === dWx && yinYang(g) !== yinYang(dayGan));
    const caiGansAll = gans.filter((g) => ganWx(g) === myCaiWx);
    if (jieGans.length > 0 && caiGansAll.length > 0) {
      out.push({
        grid: '劫财贫窘',
        verdict: `用财若遇劫夺一生贫窘——${jieGans.join('、')}劫财与${caiGansAll.join('、')}财星并见`,
        quote: '用财若遇劫夺一生贫窘',
      });
    }
  }

  // ⑨ 魁罡冲克（B3044）：日柱魁罡+柱内辰戌并见（冲）
  const dayGZ = `${ps[2].gan}${ps[2].zhi}`;
  if (KUIGANG_DAYS.includes(dayGZ) && zhis.includes('辰') && zhis.includes('戌')) {
    out.push({
      grid: '魁罡冲克',
      verdict: '魁罡相逢冲克多遭刑狱——日坐魁罡而辰戌相冲，性刚招损',
      quote: '魁罡相逢冲尅多遭刑狱',
    });
  }

  // ⑩ 阳火墓绝（B3044）：丙日+支含戌（墓）或亥（绝）
  if (dayGan === '丙') {
    const bad = zhis.filter((z) => z === '戌' || z === '亥');
    if (bad.length > 0) {
      out.push({
        grid: '阳火墓绝',
        verdict: `阳火死于墓绝性凶顽多为酷吏——丙火于${[...new Set(bad)].join('、')}支处${bad.includes('戌') ? '墓' : ''}${bad.includes('亥') ? '绝' : ''}地`,
        quote: '阳火死于墓絶性凶顽多为酷吏',
      });
    }
  }

  // ⑪ 阴火生养（B3044）：丁日+支含酉（长生）或戌（养，阴干逆行）
  if (dayGan === '丁') {
    const good = zhis.filter((z) => z === '酉' || z === '戌');
    if (good.length > 0) {
      out.push({
        grid: '阴火生养',
        verdict: `阴火生于长养人丰厚当为富豪——丁火于${[...new Set(good)].join('、')}支处${good.includes('酉') ? '长生' : ''}${good.includes('戌') ? '养' : ''}地`,
        quote: '隂火生于长养人丰厚当为富豪',
      });
    }
  }

  // ⑫ 时临鬼地（B3044）：时支藏干有克我干+天干无印无食伤（无制）
  const hourCang = ZHI_CANG_LOCAL[ps[3].zhi] ?? [];
  const hasGui = hourCang.some((g) => ganWx(g) === KE_WX[dWx]);
  const yinWx = SHENG_WX[dWx];
  const shiShangWx = WOKE_SHANG_WX[dWx];
  const hasZhi = gans.some((g) => ganWx(g) === yinWx || ganWx(g) === shiShangWx);
  if (hasGui && !hasZhi) {
    out.push({
      grid: '时临鬼地',
      verdict: '时临鬼地无制多贫——时支藏官煞而天干无印食伤制化',
      quote: '时临鬼地无制多贫',
    });
  }

  // ⑬ 壬趋艮位（B3044）：壬日+寅时；亥月贫论分支
  if (dayGan === '壬' && ps[3].zhi === '寅') {
    const isHaiYue = ps[1].zhi === '亥';
    out.push({
      grid: '壬趋艮位',
      verdict: isHaiYue
        ? '六壬趋艮逢亥月当以贫论——壬日寅时而月建亥，趋艮破格'
        : '壬趋艮位遇之则发资财——壬日逢寅时（艮位），食神吐秀生财',
      quote: isHaiYue ? '六壬趋艮逢亥月当以贫论' : '壬趋艮位遇之则发资财',
    });
  }

  // ⑭ 日禄归时不遇财印（B3045）：时支=禄位+天干无财无印
  if (LU_POS[dayGan] && ps[3].zhi === LU_POS[dayGan]) {
    const hasCaiYin = gans.some((g) => ganWx(g) === myCaiWx || ganWx(g) === SHENG_WX[dWx]);
    if (!hasCaiYin) {
      out.push({
        grid: '日禄归时',
        verdict: '日禄归时不遇财印亦难发——禄归时支而财印两虚，难发越',
        quote: '日禄归时不遇财印亦难发',
      });
    }
  }

  // ⑮ 时上偏财（B3045）：时干=偏财（我克同性）
  if (ganWx(ps[3].gan) === myCaiWx && yinYang(ps[3].gan) === yinYang(dayGan)) {
    out.push({
      grid: '时上偏财',
      verdict: '时上偏财运至兄弟之位主妻灾——时干偏财，忌比劫运（怕兄弟同构）',
      quote: '时上偏财运至兄弟之位主妻灾',
    });
  }

  // ⑯ 时上羊刃（B3045）：时支=羊刃
  if (yangrenOf(dayGan) && ps[3].zhi === yangrenOf(dayGan)) {
    out.push({
      grid: '时上羊刃',
      verdict: '时上羊刃岁遇偏正之财生凶祸——刃在时支，流年财星引动刃煞',
      quote: '时上羊刃嵗遇偏正之财生凶祸',
    });
  }

  // ⑰ 偏官时上无情（B3045）：时干=煞+柱无食神（有制=B2153 域不装）
  if (ganWx(ps[3].gan) === KE_WX[dWx] && yinYang(ps[3].gan) === yinYang(dayGan)) {
    const hasShiShen = gans.some((g) => ganWx(g) === WOKE_SHANG_WX[dWx]);
    if (!hasShiShen) {
      out.push({
        grid: '偏官无情',
        verdict: '偏官时上逢无情有祸——时干七煞而柱无食神制化',
        quote: '偏官时上逢无情有祸',
      });
    }
  }

  // ⑱ 六甲庚辛重（B3045）：甲日+庚辛干≥2
  if (dayGan === '甲') {
    const jinGans = gans.filter((g) => g === '庚' || g === '辛');
    if (jinGans.length >= 2) {
      out.push({
        grid: '六甲庚辛',
        verdict: `六甲日遇庚辛若重多必主灾厄——${jinGans.join('、')}官煞重犯`,
        quote: '六甲日遇庚辛若重多必主灾厄',
      });
    }
  }

  // ⑲ 六丙居亥子无制（B3045）：丙日+亥子支≥2+干无木（印）无土（食伤）
  if (dayGan === '丙') {
    const haiZi = zhis.filter((z) => z === '亥' || z === '子');
    const hasZhi2 = gans.some((g) => ganWx(g) === '木' || ganWx(g) === '土');
    if (haiZi.length >= 2 && !hasZhi2) {
      out.push({
        grid: '六丙居亥子',
        verdict: '六丙身居亥子无制伏定是贫儒——官煞旺地而印食俱无',
        quote: '六丙身居亥子无制伏定是贫儒',
      });
    }
  }

  // ⑳ 季旺不怕鬼（B3048 前段回扫·天元神趣经首段）：日干于月支处临官/帝旺（土日+
  //   月支四库=土生四季旺地）且四柱干有克我之鬼（庚辛）→「得时而遇鬼其伤无害」。
  {
    const stage = changshengStage(dayGan, mZhi);
    const isWang = ['临官', '帝旺'].includes(stage) || (dWx === '土' && SIKU.includes(mZhi));
    const hasGui = gans.some((g) => ganWx(g) === KE_WX[dWx]);
    if (isWang && hasGui) {
      const jiWang: Record<string, string> = {
        '木': '春生甲乙居寅卯岂怕庚辛', '火': '夏长丙丁乘己午何愁壬癸',
        '金': '庚辛值兑秋生兮离火难侵', '水': '壬癸逢干冬降兮戊巳怎克',
        '土': '土生四季得时而遇鬼其伤无害',
      };
      out.push({
        grid: '季旺遇鬼无害',
        verdict: `${jiWang[dWx]}——日干乘旺于月令（${stage === '平' ? '四季土' : stage}），虽见克我之鬼，旺而遇鬼其伤无害`,
        quote: '土生四季得时而遇鬼其伤无害',
      });
    }
  }

  // ㉑ 阴生四正（B3048 前段回扫）：阴日干（乙丁己辛癸）+时支=日干长生位（四正
  //   子午卯酉：乙午/丁酉/己酉/辛子/癸卯）→「阴生四正时旺者身贵家荣」。
  //   与⑪丁火生养（C 段专句：丁日酉/戌）语境不同，并列多命中全出。
  if (!yinYang(dayGan) && hZhi && changshengStage(dayGan, hZhi) === '长生') {
    out.push({
      grid: '阴生四正',
      verdict: `阴生四正时旺者身贵家荣——${dayGan}干长生在时支${hZhi}（四正旺地）`,
      quote: '阴生四正时旺者身贵家荣',
    });
  }

  // ㉒ 鬼身皆衰（B3048 前段回扫·主本鬼官第三态）：主方党数≤2 且鬼方干≤1
  //   （主鬼两衰）→「鬼身皆衰男必飘蓬女作师尼」。与③①（主本有力鬼可为官）、
  //   ③②（本主无气官来作鬼）互斥三分。
  if (zhuCount <= 2 && guiCount <= 1) {
    out.push({
      grid: '鬼身皆衰',
      verdict: '鬼身皆衰男必飘蓬女作师尼——主方无气、克我亦微，两衰无依',
      quote: '鬼身皆衰男必飘蓬女作师尼',
    });
  }

  // ㉓ 化气入格/失局（B3049·B3040 登记项回扫）：日干与月干或时干五合且化神
  //   得令（月支∈化神旺地，bazi_patterns B1740 五组月令口径）→「化气入格不破
  //   大显贵者十有八九」；合而不化（月支非化神旺地）或化神被克破（四柱干见克
  //   化神之干）→「化气失局有伤论显荣者百无一二」。月干五合=邻合优先，时干
  //   次之（化气成格主位）。
  {
    const mGan = ps[1].gan;
    const hePartnerMonth = mGan && WUHE_MAP[dayGan] === mGan ? mGan : undefined;
    const hGan = ps[3].gan;
    const hePartnerHour = hGan && WUHE_MAP[dayGan] === hGan ? hGan : undefined;
    const partner = hePartnerMonth ?? hePartnerHour;
    if (partner) {
      const pairKey = HUA_SHEN_WX[dayGan + partner] ? dayGan + partner : partner + dayGan;
      const huaShen = HUA_SHEN_WX[pairKey];
      const huaWangDi = HUA_WANG_DI[pairKey];
      if (huaShen && huaWangDi) {
        const deLing = huaWangDi.includes(mZhi);
        const keHuaShenGan = HUA_KE[pairKey];
        const poByGan = keHuaShenGan
          ? gans.filter((g) => g !== dayGan && g !== partner).some((g) => keHuaShenGan.includes(g))
          : false;
        if (deLing && !poByGan) {
          out.push({
            grid: '化气入格',
            verdict: `${COMBO_HUA_NAME[pairKey]}化气得令成格（月支${mZhi}），柱无克破——化气入格不破，大显贵者十有八九`,
            quote: '化气入格不破大显贵者十有八九',
          });
        } else {
          const why = !deLing
            ? `月支${mZhi}非化神旺地（合而不化）`
            : `干见${keHuaShenGan?.filter((g) => gans.includes(g)).join('、')}克破化神`;
          out.push({
            grid: '化气失局',
            verdict: `${COMBO_HUA_NAME[pairKey]}五合而化气失局（${why}）——化气失局有伤，论显荣者百无一二`,
            quote: '化气失局有伤论显荣者百无一二',
          });
        }
      }
    }
  }

  // ㉔ 化气真财官（B3050·玉井奥诀前段首实装）：日干可化（化神 X），四柱干见
  //   另一五合组其化神 Y=我克（X 所克）→「财官欲真致妙兮须理化气」真化气之
  //   财；Y=克我→真化气之官。原文例丙辛（化水）：见戊癸（化火）为财、甲己
  //   （化土）为官，「余皆类此推之」泛化五组。财官可并列双出。
  {
    const dayPair = HUA_PAIR[dayGan];
    if (dayPair) {
      const huaShen = HUA_SHEN_WX[dayPair];
      for (const [pk, hs] of Object.entries(HUA_SHEN_WX)) {
        if (pk === dayPair) continue;
        const [g1, g2] = HUA_GANS[pk];
        if (!gans.some((g) => g === g1 || g === g2)) continue;
        if (hs === WOKE_WX[huaShen]) {
          out.push({
            grid: '化气真财',
            verdict: `${COMBO_HUA_NAME[pairKeyOf(g1)]}之干见柱——财官欲真致妙兮须理化气（真化气之财）`,
            quote: '财官欲真致妙兮须理化气',
          });
        } else if (hs === KE_WX[huaShen]) {
          out.push({
            grid: '化气真官',
            verdict: `${COMBO_HUA_NAME[pairKeyOf(g1)]}之干见柱——财官欲真致妙兮须理化气（真化气之官）`,
            quote: '财官欲真致妙兮须理化气',
          });
        }
      }
    }
  }

  // ㉕ 财官倚局（B3050·玉井前段）：在化气真财/真官基础上，柱支三合成财/官
  //   五行之局（土=四库全）→「财官有象致精兮要倚局神，器完而清纯」。
  {
    const dayPair = HUA_PAIR[dayGan];
    if (dayPair) {
      const huaShen = HUA_SHEN_WX[dayPair];
      const caiWx = WOKE_WX[huaShen], guanWx = KE_WX[huaShen];
      const sanheWx = SANHE_GROUPS.find((grp) => grp.every((z) => zhis.includes(z)));
      const juWx = sanheWx ? SANHE_WX[sanheWx.join('')] : (SIKU.every((z) => zhis.includes(z)) ? '土' : undefined);
      if (juWx === caiWx || juWx === guanWx) {
        out.push({
          grid: '财官倚局',
          verdict: `${juWx}局成而倚之——财官有象致精兮要倚局神，器完而且清纯`,
          quote: '财官有象致精兮要倚局神',
        });
      }
    }
  }

  // ㉖ 败衰禄马双分支（B3053·B3044 登记项回扫）：「用神败衰带禄不能为福」
  //   主方党数≤3（败衰）而时支=日干禄位（LU_POS）→带禄无福；对侧「禄马气旺
  //   遇贵合主显荣」主方党数≥5（气旺）+禄位支在柱+贵合（天干五合见）→显荣。
  //   两分支互斥；有官无马·有马无官=职微身贱细分级并入 verdict 注记。
  {
    const shengWo = SHENG_WX[dWx];
    let zhu = 0;
    for (const el of [...gans, ...zhis].slice(1)) {
      const w = ZHI_WX[el] ?? GAN_WX[el];
      if (w === dWx || w === shengWo) zhu++;
    }
    const luZhi = LU_POS[dayGan];
    const luInPillars = zhis.includes(luZhi);
    const hasHe = gans.some((g, i) => i > 0 && WUHE_MAP[g] && gans.includes(WUHE_MAP[g]));
    const hasGuan = gans.some((g) => ganWx(g) === KE_WX[dWx]);
    const hasMa = zhis.includes(YIMA_ZHI[dayGan]);
    if (zhu <= 3 && luInPillars) {
      out.push({
        grid: '败衰带禄',
        verdict: '用神败衰带禄不能为福' + (hasGuan && !hasMa ? '（有官无马而职微）' : hasMa && !hasGuan ? '（有马无官而身贱）' : ''),
        quote: '用神败衰带禄不能为福禄马气旺遇贵合主显荣',
      });
    } else if (zhu >= 5 && luInPillars && hasHe && hasGuan) {
      out.push({
        grid: '禄马气旺',
        verdict: '禄马气旺遇贵合主显荣——主方气旺带禄+贵合+官星相济',
        quote: '用神败衰带禄不能为福禄马气旺遇贵合主显荣',
      });
    }
  }

  // ㉗ 六阴朝阳季月降格（B3053·B3044 登记项回扫）：辛日戊子时=六阴朝阳
  //   （bazi_patterns 总格域），月支∈辰戌丑未（季月）→「只作印绶」降格注记。
  if (dayGan === '辛' && ps[3].gan === '戊' && ps[3].zhi === '子' && ['辰', '戌', '丑', '未'].includes(mZhi)) {
    out.push({
      grid: '朝阳降格',
      verdict: `六阴朝阳（辛日戊子时）生于季月（${mZhi}），只作印绶论——降格不再以朝阳贵格取`,
      quote: '六隂朝阳逢季月只作印防',
    });
  }

  // ㉘ 七煞被合反吉（B3053·B3044 登记项回扫）：时干或月干=七煞（克我同性）
  //   （克我同性）与日干以外之干五合（煞被合去，任意柱位含年干）→「七煞被合
  //   处世反凶为吉」；对比正官
  //   被合=readings「正官逢合」仕途有阻（B3044 已登记同象不重装）。
  {
    const shaGan = gans.findIndex((g, i) => i !== 2 && g && g !== dayGan && ganWx(g) === KE_WX[dWx] && yinYang(g) === yinYang(dayGan));
    if (shaGan >= 0) {
      const sha = gans[shaGan];
      const heTo = WUHE_MAP[sha];
      const heIdx = heTo ? gans.findIndex((g, i) => i !== shaGan && g === heTo) : -1;
      if (heIdx >= 0 && gans[heIdx] !== dayGan) {
        out.push({
          grid: '七煞被合',
          verdict: `七煞（${sha}）被${heTo}合去——七煞被合处世反凶为吉`,
          quote: '七煞被合处世反凶为吉',
        });
      }
    }
  }

  // ㉙ 官印有伤（B3055·巫咸余三项清偿）：柱有官干（克我异性）+伤官干（我生
  //   异性）成伤官见官势，而印在（生我干透）→「官印有伤有损爵位亏停」；无印
  //   无财=伤官犯官轻案。见财=财化伤生官=jingfang_1 解救侧，不立案。
  {
    const guanWx = KE_WX[dWx];
    const yinWx = SHENG_WX[dWx];
    const shangWx = WOKE_SHANG_WX[dWx];
    const hasGuan = gans.some((g, i) => i !== 2 && g && g !== dayGan && ganWx(g) === guanWx && yinYang(g) !== yinYang(dayGan));
    const hasYin = gans.some((g) => g && g !== dayGan && ganWx(g) === yinWx);
    const hasShang = gans.some((g, i) => i !== 2 && g && g !== dayGan && ganWx(g) === shangWx && yinYang(g) !== yinYang(dayGan));
    if (hasGuan && hasShang) {
      const hasCai = gans.some((g) => g && g !== dayGan && ganWx(g) === WOKE_WX[dWx]);
      if (hasYin && !hasCai) {
        out.push({
          grid: '官印有伤',
          verdict: '官印相生之势而伤官透干直犯官星——官印有伤，有损爵位亏停',
          quote: '官印有伤有损爵位亏停',
        });
      } else if (!hasYin && !hasCai) {
        out.push({
          grid: '伤官犯官',
          verdict: '伤官透干而官星无印护卫无财通关——伤官见官之轻案（爵位难全）',
          quote: '官印有伤有损爵位亏停',
        });
      }
    }
  }

  return out;
}

/** 干阴阳（阳干 true） */
function yinYang(g: string): boolean {
  return '甲丙戊庚壬'.includes(g);
}

/** 五合化神五行+旺地+克破表（B1740 bazi_patterns 化格月令口径同源） */
const HUA_SHEN_WX: Readonly<Record<string, string>> = {
  '丁壬': '木', '乙庚': '金', '丙辛': '水', '甲己': '土', '戊癸': '火',
};
const HUA_WANG_DI: Readonly<Record<string, readonly string[]>> = {
  '丁壬': ['寅', '卯', '辰'], '乙庚': ['申', '酉', '戌'], '丙辛': ['亥', '子', '丑'],
  '甲己': ['辰', '戌', '丑', '未'], '戊癸': ['巳', '午', '戌'],
};
/** 克破化神之干（干克化神五行=失局破点） */
const HUA_KE: Readonly<Record<string, readonly string[]>> = {
  '丁壬': ['庚', '辛'], '乙庚': ['丙', '丁'], '丙辛': ['戊', '己'],
  '甲己': ['甲', '乙'], '戊癸': ['壬', '癸'],
};
const COMBO_HUA_NAME: Readonly<Record<string, string>> = {
  '丁壬': '丁壬化木', '乙庚': '乙庚化金', '丙辛': '丙辛化水', '甲己': '甲己化土', '戊癸': '戊癸化火',
};
/** 日干→所属五合组（B3050 玉井化气真财官用） */
const HUA_PAIR: Readonly<Record<string, string>> = {
  甲: '甲己', 己: '甲己', 乙: '乙庚', 庚: '乙庚', 丙: '丙辛', 辛: '丙辛',
  丁: '丁壬', 壬: '丁壬', 戊: '戊癸', 癸: '戊癸',
};
/** 五合组→两干 */
const HUA_GANS: Readonly<Record<string, [string, string]>> = {
  '甲己': ['甲', '己'], '乙庚': ['乙', '庚'], '丙辛': ['丙', '辛'], '丁壬': ['丁', '壬'], '戊癸': ['戊', '癸'],
};
function pairKeyOf(gan: string): string {
  return HUA_PAIR[gan];
}
/** 日干→驿马位支（三合局冲位：申子辰马在寅/寅午戌马在申/巳酉丑马在亥/亥卯未马在巳；B3053 禄马气旺用） */
const YIMA_ZHI: Readonly<Record<string, string>> = {
  甲: '巳', 乙: '巳', 丙: '申', 丁: '申', 戊: '申',
  己: '申', 庚: '寅', 辛: '寅', 壬: '亥', 癸: '亥',
};
/** 日干羊刃支（禄前一辰，阳干取刃——阴干刃另评） */
function yangrenOf(g: string): string | undefined {
  const lu = LU_POS[g];
  if (!lu) return undefined;
  if (!yinYang(g)) return undefined;
  const order = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return order[(order.indexOf(lu) + 1) % 12];
}

/** 魁罡四日（与 shensha_calc KUI_GANG_DAYS 同源：庚辰/庚戌/壬辰/戊戌） */
const KUIGANG_DAYS = ['庚辰', '庚戌', '壬辰', '戊戌'];
/** 我生者五行（食伤：木生火→木日食伤=火） */
const WOKE_SHANG_WX: Readonly<Record<string, string>> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE_WX: Readonly<Record<string, string>> = { 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' };
const WOKE_WX: Readonly<Record<string, string>> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const SHENG_WX: Readonly<Record<string, string>> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };

const ZHI_WX: Readonly<Record<string, string>> = {
  寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土',
  申: '金', 酉: '金', 戌: '土', 亥: '水', 子: '水', 丑: '土',
};

const SANHE_WX: Readonly<Record<string, string>> = {
  '亥卯未': '木', '寅午戌': '火', '申子辰': '水', '巳酉丑': '金',
};

/** 五合表（与 bazi_ziping_juyao WUHE 同构，本地复制避免跨模块循环引用） */
const WUHE_MAP: Readonly<Record<string, string>> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
/** 六合表 */
const LIUHE_MAP: Readonly<Record<string, string>> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
/** 禄位表（日干禄，羊刃=禄前一辰） */
const LU_POS: Readonly<Record<string, string>> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
/** 旬空表：日柱→旬空二支（B3043 暗中藏煞×空中祸害用） */
const ZHIXUN_KONGWANG: Readonly<Record<string, [string, string]>> = {
  甲子: ['戌', '亥'], 乙丑: ['戌', '亥'], 丙寅: ['戌', '亥'], 丁卯: ['戌', '亥'], 戊辰: ['戌', '亥'],
  己巳: ['戌', '亥'], 庚午: ['戌', '亥'], 辛未: ['戌', '亥'], 壬申: ['戌', '亥'], 癸酉: ['戌', '亥'],
  甲戌: ['申', '酉'], 乙亥: ['申', '酉'], 丙子: ['申', '酉'], 丁丑: ['申', '酉'], 戊寅: ['申', '酉'],
  己卯: ['申', '酉'], 庚辰: ['申', '酉'], 辛巳: ['申', '酉'], 壬午: ['申', '酉'], 癸未: ['申', '酉'],
  甲申: ['午', '未'], 乙酉: ['午', '未'], 丙戌: ['午', '未'], 丁亥: ['午', '未'], 戊子: ['午', '未'],
  己丑: ['午', '未'], 庚寅: ['午', '未'], 辛卯: ['午', '未'], 壬辰: ['午', '未'], 癸巳: ['午', '未'],
  甲午: ['辰', '巳'], 乙未: ['辰', '巳'], 丙申: ['辰', '巳'], 丁酉: ['辰', '巳'], 戊戌: ['辰', '巳'],
  己亥: ['辰', '巳'], 庚子: ['辰', '巳'], 辛丑: ['辰', '巳'], 壬寅: ['辰', '巳'], 癸卯: ['辰', '巳'],
  甲辰: ['寅', '卯'], 乙巳: ['寅', '卯'], 丙午: ['寅', '卯'], 丁未: ['寅', '卯'], 戊申: ['寅', '卯'],
  己酉: ['寅', '卯'], 庚戌: ['寅', '卯'], 辛亥: ['寅', '卯'], 壬子: ['寅', '卯'], 癸丑: ['寅', '卯'],
  甲寅: ['子', '丑'], 乙卯: ['子', '丑'], 丙辰: ['子', '丑'], 丁巳: ['子', '丑'], 戊午: ['子', '丑'],
  己未: ['子', '丑'], 庚申: ['子', '丑'], 辛酉: ['子', '丑'], 壬戌: ['子', '丑'], 癸亥: ['子', '丑'],
};
/** 月支藏干主气表（官煞同来判月令主气用——以本气为准） */
const YUEZHU_ZHUQI: Readonly<Record<string, string>> = {
  寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬', 子: '癸', 丑: '己',
};
/** 支藏干表（B3043 本地复制自 bazi_engine ZHI_CANG_GAN，避免循环引用） */
const ZHI_CANG_LOCAL: Readonly<Record<string, string[]>> = {
  子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'],
  巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '乙', '丁'], 申: ['庚', '壬', '戊'],
  酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'],
};

const SANHE_NAMES: Readonly<Record<string, string>> = {
  '亥卯未': '亥卯未滋荣甲乙——木局助身，抱怀仁德',
  '寅午戌': '寅午戌聚福丙丁——火局聚福，胸藏明辨之才',
  '申子辰': '壬癸喜生润下，水润下兮文学贵显',
  '巳酉丑': '庚辛爱见从革——金局从革，性多刚毅',
};
