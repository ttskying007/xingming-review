/**
 * 步天经警句·十二宫喜忌（B2237）
 * 语源：xingxue_dacheng.txt L1833-L1843（警句韵文 + 斋曰注解）
 * 口径：立命宫支 → 喜星/忌星注记级（不评分）。韵文与斋曰注解冲突处从韵文（诚实注明）；
 *       昼生限定（巳宫火罗）、季节令差异（亥冬令木/寅春令木）同宫级不装，诚实登记。
 */
import type { StarPosition } from "../types.ts";

export interface ButianNote { rule: string; verdict: string; quote: string; }

export interface ButianInput {
  stars: Record<string, StarPosition>;
  mingGongName: string;
}

/** 宫支 → 喜/忌星名表（B2237 工程口径） */
export const BUTIAN_XIJI: Record<string, { xi: string[]; ji: string[]; zh: string }> = {
  '子': { xi: ['金星'], ji: ['木星'], zh: '宝瓶最怕飞来木紫炁临之不必忧' },
  '丑': { xi: ['金星', '火星', '罗睺'], ji: ['月孛', '木星', '紫气'], zh: '丑宫又喜金临照木炁分明是我仇大喜火罗为福气若还水孛转为仇' },
  '寅': { xi: ['水星', '月孛'], ji: ['土星', '计都', '金星'], zh: '寅宫亥宫皆属木惟有水孛能为福逢金端的是焦枯更嫌土计两陆梁' },
  '亥': { xi: ['水星', '月孛'], ji: ['土星', '计都', '金星', '火星', '罗睺'], zh: '寅宫亥宫皆属木惟有水孛能为福逢金端的是焦枯遇火亦能为恶毒' },
  '卯': { xi: ['木星', '紫气'], ji: ['水星', '月孛', '金星'], zh: '卯宫不以罗为忌最此两宫喜木炁但于水孛莫相逢' },
  '戌': { xi: ['木星', '紫气'], ji: ['水星', '月孛', '金星', '罗睺'], zh: '戌上逢罗定是凶最此两宫喜木炁但于水孛莫相逢' },
  '辰': { xi: ['土星', '计都', '水星', '月孛'], ji: ['火星', '罗睺'], zh: '辰宫又喜水孛逢若遇火罗必消烁土计能为命母星' },
  '酉': { xi: ['土星', '计都'], ji: ['水星', '月孛', '火星', '罗睺'], zh: '酉垣最忌水孛侵水孛必能为我泄' },
  '巳': { xi: [], ji: ['土星', '计都', '月孛', '火星', '罗睺'], zh: '最是已宫忧土计昼生尤怕火罗临二宫之水皆防孛' },
  '申': { xi: [], ji: ['土星', '计都', '月孛', '木星', '紫气'], zh: '申宫独得水之清何怕当头土计侵二宫之水皆防孛' },
  '午': { xi: ['金星', '水星'], ji: ['木星'], zh: '狮子之宫有太阳明知金水必为祥至尊之地皆无忌只怕当年木作殃' },
  '未': { xi: ['木星', '紫气', '火星', '罗睺'], ji: ['土星', '计都'], zh: '未上分明是巨蟹独以大阴为主宰喜逢木炁火罗星土计却能为蚀晦' },
};

export const BUTIAN_QUOTE =
  '十二宫中何所忌加临原守细推求宝瓶最怕飞来木紫炁临之不必忧丑宫又喜金临照木炁分明是我仇大喜火罗为福气若还水孛转为仇';

export function assessButianJingju(input: ButianInput): ButianNote[] {
  const notes: ButianNote[] = [];
  const { stars, mingGongName } = input;
  const conf = BUTIAN_XIJI[mingGongName];
  if (!conf) return notes;
  const gongStars = Object.keys(stars).filter((n) => stars[n].palaceName === mingGongName);
  const xihit = gongStars.filter((n) => conf.xi.includes(n));
  const jihit = gongStars.filter((n) => conf.ji.includes(n));
  if (xihit.length > 0) {
    notes.push({
      rule: '步天经喜星临命',
      verdict: '命宫' + mingGongName + '喜星' + xihit.join('、') + '加临为吉（' + conf.zh.slice(0, 16) + '…）',
      quote: BUTIAN_QUOTE,
    });
  }
  if (jihit.length > 0) {
    notes.push({
      rule: '步天经忌星临命',
      verdict: '命宫' + mingGongName + '忌星' + jihit.join('、') + '加临为害（' + conf.zh.slice(0, 16) + '…）',
      quote: BUTIAN_QUOTE,
    });
  }
  return notes;
}

/* ============ B2239 步天经余论（L1850-L1858）============ */
import { STAR_ELEMENTS_MAP } from "./wuxing_constants.ts"; // B3004：纯表拆出
import { anjiaOf } from "./qizheng_angjia.ts";
import { GAN_LU } from "./qizheng_shensha_wei.ts";

const B_YULUN_GONG_WUXING: Record<string, string> = {
  '子': '土', '丑': '土', '寅': '木', '亥': '木', '卯': '火', '戌': '火',
  '辰': '金', '酉': '金', '巳': '水', '申': '水',
};
/** 五行所克：key 克 value */
const B_OVERCOMES: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
/** 五行所生：key 生 value */
const B_GENERATES: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
/** 余气星（五行→余气星名） */
const B_YUQI_STAR: Record<string, string> = { 木: '紫气', 火: '罗睺', 土: '计都', 水: '月孛' };

export const QUOTE_YINKOU = '命入寅宫多口舌骂人骂鬼无分别为人清秀更文章身命因躔壁奎列';
export const QUOTE_TANSHENG = '生尅星辰固易言若言制化诚难取申命不怕土居酉酉命何怕子上火酉宫有土土生金子宫有火火生土纵不为福亦无凶十二宫中皆仿此';
export const QUOTE_QIKANG = '假如命在亥中居却有金来窘室庐三合加临无救解分明最喜炁之余奴星反与敌相抗本主依然得自如';
export const QUOTE_TONGXING = '火忌罗防木忌炁水怕孛兮土怕计假如立命子丑宫木炁同行何足畏';

export function assessButianYulun(input: ButianInput): ButianNote[] {
  const notes: ButianNote[] = [];
  const { stars, mingGongName } = input;
  const mingEl = B_YULUN_GONG_WUXING[mingGongName];
  if (!mingEl) return notes;
  const starNames = Object.keys(stars);

  // ① 寅宫喉舌（L1850）
  if (mingGongName === '寅') {
    notes.push({ rule: '步天经寅宫喉舌', verdict: '安命寅宫（喉舌之府）多口舌骂人骂鬼；为人清秀文章须命躔奎壁（宿级诚实不装）', quote: QUOTE_YINKOU });
  }

  // ② 贪生忘克（L1852）：仇星（克命宫五行者）落宫泄气减凶 / 得生党凶
  for (const n of starNames) {
    const sEl = STAR_ELEMENTS_MAP[n];
    if (!sEl || B_OVERCOMES[sEl] !== mingEl) continue;
    const gEl = B_YULUN_GONG_WUXING[stars[n].palaceName];
    if (!gEl) continue;
    if (B_GENERATES[sEl] === gEl) {
      notes.push({ rule: '步天经贪生忘克', verdict: n + '（克' + mingGongName + '命）居' + stars[n].palaceName + '宫泄气于宫，纵不为福亦无凶', quote: QUOTE_TANSHENG });
    } else if (B_GENERATES[gEl] === sEl) {
      notes.push({ rule: '步天经忌星得生', verdict: n + '（克' + mingGongName + '命）居' + stars[n].palaceName + '宫得宫五行之生，党凶为害', quote: QUOTE_TANSHENG });
    }
  }

  // ③ 亥命炁抗金敌（L1854）
  if (mingGongName === '亥') {
    const gongStars = starNames.filter((n) => stars[n].palaceName === '亥');
    if (gongStars.includes('金星') && gongStars.includes('紫气')) {
      notes.push({ rule: '步天经炁抗金敌', verdict: '亥命金星窘室，紫炁（木之余）同宫抗敌，本主依然得自如', quote: QUOTE_QIKANG });
    }
  }

  // ④ 仇星与余气同行（L1858）：仇星与其余气星同宫→自相仇不侵（余气星自身不作仇星判）
  for (const n of starNames) {
    if (Object.values(B_YUQI_STAR).includes(n)) continue; // 余气星自身不作仇星判（L1858 首句口径另议诚实不装）
    const sEl = STAR_ELEMENTS_MAP[n];
    if (!sEl || B_OVERCOMES[sEl] !== mingEl) continue;
    const yq = B_YUQI_STAR[sEl];
    if (!yq || !stars[yq]) continue;
    if (stars[yq].palaceName === stars[n].palaceName) {
      notes.push({ rule: '步天经仇星同行', verdict: n + '（克' + mingGongName + '命）与余气' + yq + '同宫，自相仇耳何暇为我仇', quote: QUOTE_TONGXING });
    }
  }
  return notes;
}

/* ============ B2241 步天经富贵篇（L1866-L1881）============ */
const B_GAN_WUXING: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土',
  庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const B_OVERCOME_BY: Record<string, string> = { 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' };

export const QUOTE_ZHOUYE = '日生専取日木土夜生却以火金月若是当年有用星以是发用皆无阻设若闲神无用处背时生旺皆为祸却将昼夜细推详不宜拘泥三方主';
export const QUOTE_SHAFU = '煞神为煞最难当煞地无星不必防更有凶星来煞位相逢必定见灾殃闲神入煞何干预吉曜临垣始吉祥若遇空亡难着脚斗乡午位更无伤';
export const QUOTE_CHAOJUN = '主星若是朝君位定是当朝作贵臣设若母星依日月必能大富润其身崇勲嵗驾相闗摄日月朝之定出伦若是凶神侵禄驾阴阳相拱反为迍';
export const QUOTE_GUANXING = '若论功名何所据甲人端的将金取先看官禄次临官又看此宫星所制为官蹭蹬老无成第十宫中逢难火爵星若陷印星制懦弱无权椎且鲁';
export const QUOTE_GUANCAI = '官当迁转论官星财主尊隆定富人财若压官官不显资财必重决名轻官星若把财星尅纵合为官彻底清两主相生俱壮健必膺富贵一般荣';
export const QUOTE_XIANGGUI = '安身安命如向贵职掌文书为吏辈命身若在贵人边职在堦墀无坐位若是刑囚破贵元为胥不了终编配贵星生我我星强出入贵人终见爱';
export const QUOTE_POKU = '有甚星辰能致富不论田财先论库水人端的在辰宫破夺侵欺财不聚财帛宫神不必论若还木命须观土生成旺相必兴财若陷刑囚拘不住';
export const QUOTE_YINMA = '最怕闲神来守驾又怕淫星奔坐马更忌飞星破驾勲尤嫌余宿侵吾舍背星入限黯无光孤曜当头孤且寡阴阳无辅各单行到老艰难无片瓦';
export const QUOTE_SIMA = '坐命如居四马宫动摇不定飏心风田财二位如逢此成败兴亡顷刻中若是女人临马位嫁夫招婿必重重临官帝旺那逢着多是逾墙暗里通';
export const QUOTE_MULUO = '那个合为僧道格分明木炁为孤尅不于华盖上安身或者孤神为命宅若是木罗相会遇终身只作山林客炁星在命好安闲亡刼临之闲不得';
export const QUOTE_JINSHUI = '水金原来是情星相顺相生必有情中有闲神来间断为人刻薄义恩轻女人却把为淫宿生旺其间必杂行若是朝君居嵗驾君前父侧不行淫';
export const QUOTE_JIESHA = '刼煞原来是煞魁身空命主不须来若为鬼局应当死煞曜临之不必猜若是无星居此位更于三合细推排天盘加得凶星到命似风灯不久摧';
export const QUOTE_YANGREN = '煞中阳刃最为凶身命同临主破刑大限若交当畏惧煞星在上恐难行若无凶曜尤当忌局势防详判死生三合更加神煞拱才离阳刃入幽防';
export const QUOTE_WANGSHEN = '皆言七煞是亡神莫道亡神祸患轻身命若还居此地贫穷蹇滞过平生凶星恶曜加临到大限浑如履薄氷三合更须明审察煞来夹拱更难行';
export const JIESHA_GONG: Record<string, string> = { 申: '巳', 子: '巳', 辰: '巳', 寅: '亥', 午: '亥', 戌: '亥', 巳: '寅', 酉: '寅', 丑: '寅', 亥: '申', 卯: '申', 未: '申' };
export const WANGSHEN_GONG: Record<string, string> = { 申: '亥', 子: '亥', 辰: '亥', 寅: '巳', 午: '巳', 戌: '巳', 巳: '申', 酉: '申', 丑: '申', 亥: '寅', 卯: '寅', 未: '寅' };
export const YANGREN_GONG: Record<string, string> = { 甲: '卯', 乙: '辰', 丙: '午', 戊: '午', 丁: '未', 己: '未', 庚: '酉', 辛: '戌', 壬: '子', 癸: '丑' };

export interface GuijianInput {
  stars: Record<string, StarPosition>;
  mingGongName: string;
  mingDuRuler: string;
  isDaytime: boolean;
  yearGan: string;
  yearZhi?: string; // B2243 淫星坐马驿马表用
}

export function assessButianGuijian(input: GuijianInput): ButianNote[] {
  const notes: ButianNote[] = [];
  const { stars, mingGongName, mingDuRuler, isDaytime, yearGan, yearZhi } = input;
  const mingEl = B_YULUN_GONG_WUXING[mingGongName]; // 午未宫无映射（B2243：仅煞星自伏/母依需用，不再早退）
  const starNames = Object.keys(stars);
  const gongStars = starNames.filter((n) => stars[n].palaceName === mingGongName);

  // ① 昼夜用星（L1866）：昼生金临命闲神为祸 / 昼生火临命有用为吉（原文土命例泛化诚实注明）
  if (isDaytime) {
    if (gongStars.includes('金星')) {
      notes.push({ rule: '步天经昼生金曜', verdict: '昼生金星当道乃闲神，非惟泄气又能为祸', quote: QUOTE_ZHOUYE });
    }
    if (gongStars.includes('火星')) {
      notes.push({ rule: '步天经昼生火曜', verdict: '昼生火为有用之星（原文土命昼遇火例，全泛化诚实注明），必能为吉', quote: QUOTE_ZHOUYE });
    }
  }

  // ② 巳午宫煞星自伏（L1872-73）：仇星（克命宫五行者）居南斗/狮子之乡
  for (const n of starNames) {
    if (Object.values(B_YUQI_STAR).includes(n)) continue;
    const sEl = STAR_ELEMENTS_MAP[n];
    if (!sEl || B_OVERCOMES[sEl] !== mingEl) continue;
    if (stars[n].palaceName === '巳' || stars[n].palaceName === '午') {
      notes.push({ rule: '步天经煞星自伏', verdict: n + '（克' + mingGongName + '命）居' + stars[n].palaceName + '宫（南斗/狮子之乡），煞星自伏何暇杀人', quote: QUOTE_SHAFU });
    }
  }

  // ③ 主星朝君/母星依日月（L1878）：同宫级（引从前后细分诚实不装）
  const muEl0 = Object.keys(B_GENERATES).find((e) => B_GENERATES[e] === mingEl);
  const muStars = muEl0 ? starNames.filter((n) => STAR_ELEMENTS_MAP[n] === muEl0) : [];
  if (stars['太阳'] || stars['太阴']) {
    const riGong = stars['太阳'] ? stars['太阳'].palaceName : '';
    const yueGong = stars['太阴'] ? stars['太阴'].palaceName : '';
    if (riGong && stars[mingDuRuler] && stars[mingDuRuler].palaceName === riGong) {
      notes.push({ rule: '步天经主星朝君', verdict: '命主' + mingDuRuler + '与太阳同宫（居前为引居后为从细分不装），当朝作贵臣', quote: QUOTE_CHAOJUN });
    }
    for (const ms of muStars) {
      const g = stars[ms] ? stars[ms].palaceName : '';
      if ((g && g === riGong && ms !== '太阳') || (g && g === yueGong && ms !== '太阴')) { // 自指排除：太阳/太阴不作母星依自己
        notes.push({ rule: '步天经母依日月', verdict: '母星' + ms + '依' + (g === riGong ? '太阳' : '太阴') + '同宫，必能大富润其身', quote: QUOTE_CHAOJUN });
      }
    }
  }

  // ④ 官星受制（L1880-81）：官星=克年干五行者；官星所在宫有克官星之星→蹭蹬
  const ganEl = B_GAN_WUXING[yearGan];
  if (ganEl) {
    const guanEl = B_OVERCOME_BY[ganEl]; // 克年干五行者=官星五行
    const zhiEl = B_OVERCOME_BY[guanEl]; // 克官星五行者
    for (const n of starNames) {
      if (STAR_ELEMENTS_MAP[n] !== guanEl) continue;
      const g = stars[n].palaceName;
      const zhiStar = starNames.find((m) => m !== n && stars[m].palaceName === g && STAR_ELEMENTS_MAP[m] === zhiEl);
      if (zhiStar) {
        notes.push({ rule: '步天经官星受制', verdict: guanEl + '官星' + n + '居' + g + '宫受' + zhiStar + '制，为官蹭蹬老无成', quote: QUOTE_GUANXING });
      }
    }
  }

  // ⑤ 官财两全（L1882）：盘中官星（克年干五行者）与财星（年干所克者）俱现→比和无尅战两全。
  // 诚实不装：财压官/官清要二态需财帛/官禄宫主星定义；年干推导下官财五行恒相生（隔位），二态永不触发。
  const ganEl0 = B_GAN_WUXING[yearGan];
  if (ganEl0) {
    const guanEl0 = B_OVERCOME_BY[ganEl0];
    const caiEl = B_OVERCOMES[ganEl0];
    const hasGuan = starNames.some((n) => STAR_ELEMENTS_MAP[n] === guanEl0);
    const hasCai = starNames.some((n) => STAR_ELEMENTS_MAP[n] === caiEl);
    if (hasGuan && hasCai) {
      notes.push({ rule: '步天经财官两全', verdict: '官星（' + guanEl0 + '）财星（' + caiEl + '）俱现比和无尅战，两全造化富贵命', quote: QUOTE_GUANCAI });
    }
  }
  // ⑥ 命主向贵（L1884）：命主星居年干天乙贵人宫
  const GUIREN: Record<string, string[]> = {
    甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
    乙: ['子', '申'], 己: ['子', '申'],
    丙: ['亥', '酉'], 丁: ['亥', '酉'],
    壬: ['卯', '巳'], 癸: ['卯', '巳'], 辛: ['午', '寅'],
  };
  if (stars[mingDuRuler] && GUIREN[yearGan]?.includes(stars[mingDuRuler].palaceName)) {
    notes.push({ rule: '步天经命主向贵', verdict: '命主' + mingDuRuler + '居' + stars[mingDuRuler].palaceName + '宫（年干天乙贵人），命身向贵出入贵人见爱', quote: QUOTE_XIANGGUI });
  }

  // ⑦ 凶神破库（L1886）：仇星（克命主五行者）居命主库宫
  const zhuEl = STAR_ELEMENTS_MAP[mingDuRuler];
  const KU_GONG: Record<string, string> = { 木: '未', 火: '戌', 金: '丑', 水: '辰', 土: '辰' };
  if (zhuEl && KU_GONG[zhuEl]) {
    const kuGong = KU_GONG[zhuEl];
    for (const n of starNames) {
      if (Object.values(B_YUQI_STAR).includes(n)) continue;
      if (STAR_ELEMENTS_MAP[n] && B_OVERCOMES[STAR_ELEMENTS_MAP[n]] === zhuEl && stars[n].palaceName === kuGong) {
        notes.push({ rule: '步天经凶神破库', verdict: n + '（克命主' + zhuEl + '）居命主库宫' + kuGong + '，破夺侵欺财不聚', quote: QUOTE_POKU });
      }
    }
  }

  // ⑧ 淫星坐马（L1892）：金/水星居年支驿马宫（金水淫星俗例泛化诚实注明；飞星破驾与十一断例⑭同域跳过）
  const YIMA: Record<string, string> = {
    申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申',
    巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳',
  };
  if (yearZhi && YIMA[yearZhi]) {
    const maGong = YIMA[yearZhi];
    for (const n of ['金星', '水星']) {
      if (stars[n] && stars[n].palaceName === maGong) {
        notes.push({ rule: '步天经淫星坐马', verdict: n + '（金水淫星俗例泛化）居驿马宫' + maGong + '，妖邪无制奔走不停', quote: QUOTE_YINMA });
      }
    }
  }

  // ⑨ 四马安命（L1896）：命宫在寅申巳亥（女人临马/临官帝旺细分需性别诚实不装）
  if (['寅', '申', '巳', '亥'].includes(mingGongName)) {
    notes.push({ rule: '步天经四马安命', verdict: '命居四马之地（' + mingGongName + '），动摇不定飏心风', quote: QUOTE_SIMA });
  }

  // ⑩ 僧道格·木罗相会（L1902）：木星与罗睺同宫（孤神命宅域需煞星数据诚实不装）
  if (stars['木星'] && stars['罗睺'] && stars['木星'].palaceName === stars['罗睺'].palaceName) {
    notes.push({ rule: '步天经木罗山林', verdict: '木星罗睺相会于' + stars['木星'].palaceName + '宫，终身只作山林客', quote: QUOTE_MULUO });
  }

  // ⑪ 金水情星两态（L1906）：金水同宫相顺相生必有情；同宫有第三星间断→刻薄无义（朝君嵗驾例外不装）
  if (stars['金星'] && stars['水星'] && stars['金星'].palaceName === stars['水星'].palaceName) {
    const gong = stars['金星'].palaceName;
    const third = starNames.find((n) => n !== '金星' && n !== '水星' && stars[n].palaceName === gong);
    if (third) {
      notes.push({ rule: '步天经金水间断', verdict: '金星水星同宫' + gong + '而有' + third + '间断其中，为人刻薄义恩轻', quote: QUOTE_JINSHUI });
    } else {
      notes.push({ rule: '步天经金水有情', verdict: '金星水星相顺相生同宫' + gong + '，必有情有恩义', quote: QUOTE_JINSHUI });
    }
  }
  // ⑫ 劫煞居命（L1918）：命宫在年支三合劫煞之位（缺 yearZhi 跳过；鬼局/天盘加合行限域不装）
  if (yearZhi && JIESHA_GONG[yearZhi] === mingGongName) {
    notes.push({ rule: '步天经劫煞居命', verdict: '命居劫煞之位（' + mingGongName + '），煞魁临命命似风灯', quote: QUOTE_JIESHA });
  }
  // ⑬ 阳刃居命（L1920）：命宫在年干阳刃之位（禄前一位）
  if (YANGREN_GONG[yearGan] === mingGongName) {
    notes.push({ rule: '步天经阳刃居命', verdict: '命居阳刃之位（' + mingGongName + '），身命同临主破刑', quote: QUOTE_YANGREN });
  }
  // ⑭ 亡神居命（L1921）：命宫在年支三合亡神之位
  if (yearZhi && WANGSHEN_GONG[yearZhi] === mingGongName) {
    notes.push({ rule: '步天经亡神居命', verdict: '命居亡神之位（' + mingGongName + '），贫穷蹇滞过平生', quote: QUOTE_WANGSHEN });
  }
  // ⑮ 通关吉（L1951）：命宫通关宫为年干禄宫或天乙贵人宫（泛化注明：原文含殿驾/火罗命母多义，取禄贵最小可核判据；通刃劫破碎凶态缺破碎/鬼星定义不装）
  const tg = anjiaOf(mingGongName);
  const guis = GUIREN[yearGan] || [];
  if (tg && (tg === GAN_LU[yearGan] || guis.includes(tg))) {
    notes.push({ rule: '步天经通关吉', verdict: '命宫通闗' + tg + '（禄/贵位），一生吉利', quote: '从卯上起子逆数如人立命子通闗夘若卯宫有禄有殿驾有火罗命母则一生吉利如通刃刼破碎有煞气鬼星则一生屯蹇学者宜知之' });
  }
  return notes;
}
