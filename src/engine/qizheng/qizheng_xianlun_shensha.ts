/**
 * B3358 果老《观星要诀》限运层两法落地——「空中空」「太岁冲」
 *
 * 语证（zhangguo_xingzong）：
 *  L1140【太岁冲】「太岁者，至尊之煞，当权司令，诸星节制，命坐人君，在家不能为祸，
 *    若在大小限，为祸不可言，如当生太岁冲，犯大限、流太岁、犯小限，以凶断之。」
 *  L1142【空中空】「太岁前一位，即天空煞；太岁后一位，为蓦越杀。又六甲空了身命，
 *    再限行流空与宫度主者，最宜忌之，的死无疑矣。…驾前天空六甲，旬空流年空亡，
 *    三主星与限度临之即死。」
 *
 * 口径（本命 + 限宫 + 流年干支三输入，纯函数，由调用方传入限宫/流年）：
 *  - 空中空：原空（年柱旬空）命中命/身/限 **且** 流空（流年旬空）命中命/身/限 → 合断
 *    「空中空…决死无疑」；仅一侧命中 → 单侧提示（不越断）。
 *  - 太岁冲：流年太岁支 / 当生太岁支 冲限宫支 → 凶注；两者同冲 → 加重注（原文「原流太岁煞，
 *    相冲二限相干」）。
 *
 * 诚实登记：①「天空煞/蓦越杀」（太岁前后一位）未单列：原文与六甲空并列而未给独立判据细则，
 *  若并计易滥报，先只做空亡线；②「三主星与限度临之」未逐星校验（三主=命宫主/命度主/身主，
 *  需度级主星集合），本轮只判宫位线；③「在家不能为祸」=太岁坐命不计凶，本实现亦不因太岁坐命出注。
 */
import { getGanzhiEmpty } from '../bazi/ganzhi.ts';

export interface XianShenshaNote {
  rule: '空中空' | '太岁冲' | '鬼见鬼' | '三灭关' | '煞迭煞';
  verdict: string;
  quote: string;
}

const CHONG: Record<string, string> = {
  子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
};

export interface KongZhongKongInput {
  /** 命宫支 */
  mingGong: string;
  /** 身宫支 */
  shenGong: string;
  /** 限宫支（可选；无则只判命身） */
  limitGong?: string;
  /** 年柱干支（原空依据） */
  natalGanzhi: string;
  /** 流年干支（流空依据） */
  liunianGanzhi: string;
}

/** 空中空：原空 ∧ 流空 同命/身/限 */
export function assessKongZhongKong(input: KongZhongKongInput): XianShenshaNote[] {
  if (!input.natalGanzhi || input.natalGanzhi.length < 2) return [];
  if (!input.liunianGanzhi || input.liunianGanzhi.length < 2) return [];
  const yuan = getGanzhiEmpty(input.natalGanzhi[0], input.natalGanzhi[1]);
  const liu = getGanzhiEmpty(input.liunianGanzhi[0], input.liunianGanzhi[1]);
  const target: Array<[string, string]> = [['命宫', input.mingGong], ['身宫', input.shenGong]];
  if (input.limitGong) target.push(['限宫', input.limitGong]);

  const yuanHits = target.filter(([, z]) => z && yuan.includes(z)).map(([label, z]) => `${label}${z}`);
  const liuHits = target.filter(([, z]) => z && liu.includes(z)).map(([label, z]) => `${label}${z}`);

  const notes: XianShenshaNote[] = [];
  if (yuanHits.length && liuHits.length) {
    notes.push({
      rule: '空中空',
      verdict: `原空（${yuan.join('')}）犯${yuanHits.join('、')}，流空（${liu.join('')}）又犯${liuHits.join('、')}——原流俱空，空中空，最宜忌之（原文「再限行流空与宫度主者，的死无疑矣」）`,
      quote: '又六甲空了身命，再限行流空与宫度主者，最宜忌之，的死无疑矣',
    });
  } else if (yuanHits.length || liuHits.length) {
    notes.push({
      rule: '空中空',
      verdict: `${yuanHits.length ? `原空犯${yuanHits.join('、')}` : `流空犯${liuHits.join('、')}`}——单侧犯空（空中空须原流俱犯，未成合断）`,
      quote: '驾前天空六甲，旬空流年空亡，三主星与限度临之即死',
    });
  }
  return notes;
}

export interface TaiSuiChongInput {
  /** 当生太岁支（年支） */
  natalYearZhi: string;
  /** 流年太岁支 */
  liunianZhi: string;
  /** 限宫支（大小限所在宫） */
  limitGong: string;
  /** 命宫支（仅用于「坐命不为祸」排除） */
  mingGong?: string;
}

/** 太岁冲：流太岁/当生太岁 冲限宫 */
export function assessTaiSuiChong(input: TaiSuiChongInput): XianShenshaNote[] {
  if (!input.limitGong) return [];
  // 原文「命坐人君，在家不能为祸」——太岁坐命不计凶
  if (input.mingGong && input.limitGong === input.mingGong) return [];
  const notes: XianShenshaNote[] = [];
  const liuChong = input.liunianZhi && CHONG[input.liunianZhi] === input.limitGong;
  const yuanChong = input.natalYearZhi && CHONG[input.natalYearZhi] === input.limitGong;
  if (liuChong && yuanChong) {
    notes.push({
      rule: '太岁冲',
      verdict: `原太岁${input.natalYearZhi}与流太岁${input.liunianZhi}俱冲限宫${input.limitGong}——原流太岁相冲二限相干，以凶断之`,
      quote: '原流太岁煞，相冲二限相干…天德解援来救，护赀财耗散一场空',
    });
  } else if (liuChong || yuanChong) {
    notes.push({
      rule: '太岁冲',
      verdict: `${liuChong ? `流太岁${input.liunianZhi}` : `当生太岁${input.natalYearZhi}`}冲限宫${input.limitGong}——太岁犯限，为祸不可言（原文以凶断之）`,
      quote: '太岁者，至尊之煞…若在大小限，为祸不可言',
    });
  }
  return notes;
}

/** B3360：限运段一站式构建（空中空 + 太岁冲）——供流年引擎单点调用 */
export function buildXianShenshaForPeriod(p: {
  mingGong: string;
  shenGong: string;
  limitGong: string;
  /** 年柱干支（原空/当生太岁依据） */
  natalGanzhi: string;
  /** 限段首年流年干支（流空/流太岁依据） */
  liunianGanzhi: string;
}): XianShenshaNote[] {
  const out: XianShenshaNote[] = [];
  out.push(...assessKongZhongKong({
    mingGong: p.mingGong,
    shenGong: p.shenGong,
    limitGong: p.limitGong,
    natalGanzhi: p.natalGanzhi,
    liunianGanzhi: p.liunianGanzhi,
  }));
  if (p.natalGanzhi.length >= 2 && p.liunianGanzhi.length >= 2) {
    out.push(...assessTaiSuiChong({
      natalYearZhi: p.natalGanzhi[1],
      liunianZhi: p.liunianGanzhi[1],
      limitGong: p.limitGong,
      mingGong: p.mingGong,
    }));
  }
  return out;
}

/** 地支五行（本气） */
const ZHI_WUXING: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
/** 星曜五行（七政：木火土金水；四余不参与鬼见鬼） */
const STAR_WUXING: Record<string, string> = {
  木星: '木', 火星: '火', 土星: '土', 金星: '金', 水星: '水',
};
const KE_ME: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' }; // 克我者

/**
 * B3362 鬼见鬼（限运线）——语证 L1140：
 *  「假如坐命斗木，限行亢金，本然失次，加流年金星三合对照犯限，决死，轻则囹圄破败，断之无差矣。」
 *  「鬼中见鬼犯刑星，大限相迎必见倾，若见克星流限内，十生九死决无情。鬼即杀，杀即鬼也，
 *    主旺者当之为杀，主弱者当之为鬼。」
 *
 * 口径：命度主五行 T → 克我者=鬼五行 G（如 T=木 → G=金）。
 *  - 鬼星犯限：流年 G 五行星落「限宫 / 三合 / 对照」位
 *  - 本然失次：限宫地支本气亦克 T
 *  → 鬼星犯限 → 「鬼见鬼…轻则囹圄破败」；叠加本然失次 → 加重「本然失次，鬼中见鬼，决死断之」
 * 诚实登记：①「主旺/主弱」杀鬼之辨未细分（不分旺弱一律作鬼星注记，文案并列原文）；②度级「限行亢金」
 *  以「限宫支五行 + 流年星五行」近似，未取限宫所躔宿度五行；③四余不参与。
 */
export function assessGuiJianGui(input: {
  /** 命度主五行（木/火/土/金/水） */
  mingDuEl: string;
  /** 限宫地支 */
  limitGong: string;
  /** 流年星曜位置（星名 → 地支宫） */
  transitStars: Record<string, { branchPalace?: string }>;
}): XianShenshaNote[] {
  const T = input.mingDuEl;
  const G = KE_ME[T];
  if (!T || !G || !input.limitGong) return [];
  const gui = Object.entries(input.transitStars)
    .filter(([name, pos]) => STAR_WUXING[name] === G && pos?.branchPalace)
    .map(([name, pos]) => ({ name, palace: pos.branchPalace as string }));
  if (gui.length === 0) return [];
  const li = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'].indexOf(input.limitGong);
  if (li < 0) return [];
  const hitPalaces = new Set([input.limitGong, ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][(li + 4) % 12], ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][(li + 8) % 12], ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][(li + 6) % 12]]);
  const hits = gui.filter((g) => hitPalaces.has(g.palace));
  if (hits.length === 0) return [];
  const benRan = ZHI_WUXING[input.limitGong] === G;
  return [{
    rule: '鬼见鬼',
    verdict: benRan
      ? `命度主${T}，限宫${input.limitGong}（${ZHI_WUXING[input.limitGong]}）本然失次，流年${hits.map((h) => `${h.name}在${h.palace}`).join('、')}为鬼星同宫/三合/对照犯限——鬼中见鬼，决死断之，轻则囹圄破败`
      : `命度主${T}，流年${hits.map((h) => `${h.name}在${h.palace}`).join('、')}为鬼五行（${G}）犯限宫${input.limitGong}同宫/三合/对照——鬼见鬼，轻则囹圄破败`,
    quote: '假如坐命斗木，限行亢金，本然失次，加流年金星三合对照犯限，决死，轻则囹圄破败',
  }];
}

/**
 * B3363 三灭关（限运线）——语证 L1143：
 *  「三关者，初关中关末关是也，凡初交限谓之初关限，行居中谓之中关限，行将末谓之末关，
 *    此所谓以限度之出入，而分初中末之三关也。…如有杀刃在初关者，其人必死于本月节之后也，
 *    如有杀刃在末关者，必死于本月节之前也，如有杀刃在中关者，必死于本月节之日也。」
 *
 * 口径：
 *  - 三关 = 限段前/中/后三等分（原文以限宫度分三关：初交限/行居中/行将末；无度级入参时
 *    按限段年龄三等分近似——限段均 10 年）
 *  - 「杀刃在关」= 限宫内见难星（八杀宫主=疾厄宫主）或仇星
 *  → 命中则注记应期三档（初关节后 / 中关节日 / 末关节前）
 * 诚实登记：①度级分关（如「危十一度/虚日五度/女土二度」）未用，按年龄三等分近似；
 *  ②「杀刃」以难星/仇星入限宫近似，未取羊刃/劫煞等七政煞表；③「必死」原文断语照录（仅注记）。
 */
export function judgeSanGuan(age: number, startAge: number, endAge: number): '初关' | '中关' | '末关' | null {
  const span = endAge - startAge;
  if (!(span > 0) || age < startAge || age > endAge) return null;
  const f = (age - startAge) / span;
  return f < 1 / 3 ? '初关' : f < 2 / 3 ? '中关' : '末关';
}

export function assessSanMieGuan(input: {
  guan: '初关' | '中关' | '末关';
  limitGong: string;
  /** 限宫内凶星（难星/仇星名） */
  shaStars: string[];
}): XianShenshaNote[] {
  if (!input.shaStars.length) return [];
  const when = input.guan === '初关' ? '死于本月节之后' : input.guan === '中关' ? '死于本月节之日' : '死于本月节之前';
  return [{
    rule: '三灭关',
    verdict: `限宫${input.limitGong}${input.guan}见${input.shaStars.join('、')}——杀刃在${input.guan}，原文断「${when}」（应期三档照录，仅作注记不作判死）`,
    quote: '如有杀刃在初关者，其人必死于本月节之后也；在末关者，必死于本月节之前；在中关者，必死于本月节之日',
  }];
}

/**
 * B3364 煞迭煞（限运线）——语证 L1140：
 *  「如限见原天雄，再犯流天雄，并的刃劫亡等杀是也，故云：刃并天雄劫加地雌限路危则亡…
 *    天雄的劫刃宫中，怕迭流年太岁冲，祸起萧墙生百出，官灾死败转为凶。」
 *
 * 口径（天雄=驾前第九位，即白虎宫）：
 *  - 原天雄（生年太岁 +8 位）与流天雄（流年太岁 +8 位）同临限宫 → 「煞迭煞」凶注
 *  - 仅一方到限 → 「单煞临限」提示（不改合断）
 *  - 限宫另见劫煞/羊刃 → 追加「刃并天雄劫加地雌，限路危则亡」加重语
 * 诚实登记：①的煞/亡神/地雌无独立七政表未接（原文并列的煞名），仅取劫煞/羊刃（项目已有表）；
 *  ②天雄取驾前第九位与 liunian_engine 白虎天雄同源，未另立星曜。
 */
const ZHI12_SDS = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 由太岁支推天雄（白虎）宫：太岁 +8 位 */
export function tianxiongGong(yearZhi: string): string | null {
  const i = ZHI12_SDS.indexOf(yearZhi);
  return i < 0 ? null : ZHI12_SDS[(i + 8) % 12];
}

export function assessShaDieSha(input: {
  limitGong: string;
  natalYearZhi: string;
  liunianYearZhi: string;
  /** 限宫内已有煞（劫煞/羊刃等，项目已有表） */
  extraSha?: string[];
}): XianShenshaNote[] {
  const natalTx = tianxiongGong(input.natalYearZhi);
  const liuTx = tianxiongGong(input.liunianYearZhi);
  if (!natalTx || !liuTx) return [];
  const notes: XianShenshaNote[] = [];
  const extra = (input.extraSha ?? []).filter(Boolean);
  const extraText = extra.length ? `，并见${extra.join('、')}——刃并天雄劫加地雌，限路危则亡` : '';
  if (natalTx === input.limitGong && liuTx === input.limitGong) {
    notes.push({
      rule: '煞迭煞',
      verdict: `限宫${input.limitGong}既为原天雄（${input.natalYearZhi}年）又逢流天雄（${input.liunianYearZhi}年）——煞迭煞，祸起萧墙生百出，官灾死败转为凶${extraText}`,
      quote: '如限见原天雄，再犯流天雄，并的刃劫亡等杀是也…限路危则亡',
    });
  } else if (liuTx === input.limitGong) {
    notes.push({
      rule: '煞迭煞',
      verdict: `流天雄（${input.liunianYearZhi}年）临限宫${input.limitGong}——单煞临限，防刑伤官灾${extraText}`,
      quote: '天雄的劫刃宫中，怕迭流年太岁冲',
    });
  }
  return notes;
}
