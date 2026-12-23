// B1879 《张果星宗·观星要诀二十四秘法》注记引擎
// B1879 起步（本命可判八线）→ B2952/B2953/B2955/B2960/B3354–B3359 扩到 **19 线**（17 本命 + 2 限运）。
// 24 秘法全景（zhangguo_xingzong L1098 目录清单）+ 状态：
//  ✅ 本命 17：看三主 / 分昼夜 / 辨阴阳 / 推迟留 / 明禄贵 / 忌断躔 / 神煞露 / 寿令泄
//     / 六甲空 / 四刑忌 / 值难枵 / 怒失令 / 利添利 / 扶阳势 / 利生旺 / 逢死绝 / 考伏逆（17）
//  ✅ 限运 2：空中空 / 太岁冲——实装于 `qizheng_xianlun_shensha.ts`（B3358，调用方传限宫与流年干支）
//  ❌ 克命度 / 煞迭煞 / 鬼见鬼 / 三灭关（4）
//     （克命度需度级忌宫全表；其余三条需限宫星曜×流星三合或三关切分细则）
//  ⚪ 论四时：另在四时赋/寒暖燥湿域评估（不属本引擎）
//  ❌ 未实装共性原因：均需「限行/流年二限 + 度级躔度对撞」数据（限主躔宿、流星三合对照、
//     流空/流煞迭并等），本引擎入参仅本命 astroChart；「克命度」另需度级忌宫全表（原文举隅非全表）。
//     待限运域基础设施落地后再按批实装（正文逐条语证已备：L1135/L1136/L1140/L1142/L1143）。

// 语料：docs/gj/txt/zhangguo_xingzong.txt【观星要诀、二十四秘法】
// （偏移 72830-76371，全文见 _tmp_b1879_c1.txt 归档删除前已核对）。
// 实装线（本命盘判定）：
//  1 分昼夜：昼生喜日木土计气水孛阳宫阳度；夜生爱月火金罗阴宫
//    阴度；昼曜反夜/夜星背昼→减福（原文「日生怕逢中宵宿…」）。
//  2 辨阴阳：初一~初五日戌亥子丑时、廿六~卅日酉戌亥子丑时生=
//    日月俱晦；三主有二失次+刑煞犯→孤独（原文「阴阳孤晦…」）。
//  3 推迟留：五星近太阳则迟、三方见则留、同宫则伏、对照则逆；
//    「伏逆无光，而顺行有气」（原文）。
//  4 忌断躔：木忌辰酉、火忌申巳、土忌亥寅、金忌卯戌、水忌戌未、
//    计忌寅亥卯、气忌酉、孛忌戌、罗忌酉亥、日月忌卯酉
//    （原文忌躔歌「木凋天秤与金牛…日月无光卯酉头」）。
//  5 四刑忌：金骑人马(寅)/土埋双女(巳)/火烧牛角(酉)/木打宝瓶(子)
//    ——与 B1308 五星忌宫歌同口径（金寅/土巳/火酉/木子）。
//  6 怒失令：春土/夏金/秋木/冬火为黑道休废曜（原文「须知失令
//    怒生嗔…」）；季节按月支（寅卯辰春、巳午未夏、申酉戌秋、
//    亥子丑冬）。
//  7 看三主：宫主/度主/身主(太阴)得局——三主 brightness 明+
//    不落忌躔宫→富贵注记（简化判例，developer 判定面诚实标注）。
//  8 明禄贵：宫度身主坐禄贵马乡→富贵福寿；空亡弱陷→虚禄虚贵
//    （简化：禄=干禄位宫、贵=天贵、马=驿马位宫，按年干/年支查）。
// B2591 增实装（限运篇中本命盘可判两法，注记级）：
//  9 扶阳势：五星扶阳——宫度身主与太阳同宫/对照=引从太阳则吉；
//    克我之星朝阳（克身命度主之星与太阳同宫）→夭疾（原文「但五星扶阳…」）。
//  10 六甲空：命宫/身宫地支犯年柱旬空=「命犯原空」（原文「如命限犯原空…」；
//    限/流太岁空涉行运，本命仅判命身原空一线）。
// B2952 增实装（限运篇第三法，注记级）：
//  11 值难枵：值难月序星（正二太阳/三四月/五六火罗/七八水孛/九十木气/
//    十一十二金）守命身宫=「值难度中安身命」；八杀宫主（疾厄宫主）犯
//    命身=难；变曜天囚天耗（枵神）守命身=枵神莫近命身宫。
// B2953 增实装（限运篇第四法，注记级）：
//  12 神煞露（本命线）：克命度主之杀星与制杀者同宫交战（原文「火金交战：火金相克」
//    同宫定谳 L959 五星忌格）——「假如命限是金行，逢火度火星与水交战…坐命亦然」；
//    「五行一例，而推今，举一隅而知其三」泛化为克命度主五行之杀露于命度。
// B2955 增实装（限运篇第五法，注记级）：
//  13 寿令泄（本命线）：年纳音 X 与命度宿五行 W 成泄克链（W 克 X——原文例纳音火命躔
//    参水：火生土、土克水，泄纳音之气者克命度）——「俱泄乃生…命度身主仿此」；
//    季节应期/限行寿令度/流土刑命限/度主失经=行运线未实装。
// B2960 增实装（限运篇第六法，注记级）：
//  14 利添利（本命线）：恩星互躔互生——原文例「木缠水宿，水躔木度，以木为宫度主者」：
//    命度主木躔水宿（恩宿）+恩星水躔木宿（度主宿）双向互躔；「限行恩星与我有情」=行运线。
// 其余限运法（太岁冲/克命度限线/煞迭煞/
// 鬼见鬼/空中空/三灭关等）涉大小限流年二限数据，不实装（诚实登记）。

import type { AstroChart } from '../types';
import { getGanzhiEmpty } from '../bazi/ganzhi.ts'; // B2591：六甲空同源复用（B645 律）；B3003 改引 ganzhi 纯工具（免拉 engine-bazi 大 chunk）
import { MANSION_CONFIG } from '../mansion_config.ts'; // B2955：宿五行表（寿令泄命度宿五行判定）
import { getBianYaoTable } from './qizheng_bianyao.ts'; // B2952：枵神=变曜天囚天耗

export interface MifaNote {
  rule: string;
  verdict: string;
  quote: string;
}

const DAY_STARS = ['日', '太阳', '木', '木星', '土', '土星', '计', '计都', '气', '紫气', '水', '水星', '孛', '月孛'];
const NIGHT_STARS = ['月', '太阴', '火', '火星', '金', '金星', '罗', '罗睺'];
const YANG_BRANCHES = ['子', '寅', '辰', '午', '申', '戌'];
const YIN_BRANCHES = ['丑', '卯', '巳', '未', '酉', '亥'];

/** 忌断躔映射（星→忌宫地支） */
const JIDUAN_MAP: Record<string, string[]> = {
  木星: ['辰', '酉'], 火星: ['申', '巳'], 土星: ['亥', '寅'],
  金星: ['卯', '戌'], 水星: ['戌', '未'], 计都: ['寅', '亥', '卯'],
  紫气: ['酉'], 月孛: ['戌'], 罗睺: ['酉', '亥'],
  日: ['卯', '酉'], 太阳: ['卯', '酉'], 太阴: ['卯', '酉'], 月: ['卯', '酉'],
};

/** 四刑忌（怒宫）：星→宫支（与 B1308 五星忌宫歌同口径） */
const SIXING_MAP: Record<string, string> = {
  金星: '寅', 土星: '巳', 火星: '酉', 木星: '子',
};

/** 怒失令：季节→失令星 */
const SHILING_MAP: Record<string, string> = {
  春: '土星', 夏: '金星', 秋: '木星', 冬: '火星',
};

/** 年干禄位（五虎遁口诀简化：甲禄寅乙禄卯丙戊禄巳丁己禄午庚禄申辛禄酉壬禄亥癸禄子） */
const GAN_LU: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 戊: '巳', 丁: '午', 己: '午',
  庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

/** 驿马（年支三合冲位）：申子辰马在寅、寅午戌马在申、巳酉丑马在亥、亥卯未马在巳 */
const ZHI_MA: Record<string, string> = {
  申: '寅', 子: '寅', 辰: '寅',
  寅: '申', 午: '申', 戌: '申',
  巳: '亥', 酉: '亥', 丑: '亥',
  亥: '巳', 卯: '巳', 未: '巳',
};

/** 天乙贵人位（年干）：甲戊庚丑未、乙己子申、丙丁亥酉、壬癸巳卯、辛午 */
const GAN_GUI: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'], 辛: ['午'],
};

function seasonOf(monthBranch: string): string {
  if (['寅', '卯', '辰'].includes(monthBranch)) return '春';
  if (['巳', '午', '未'].includes(monthBranch)) return '夏';
  if (['申', '酉', '戌'].includes(monthBranch)) return '秋';
  return '冬';
}

function starPalace(chart: AstroChart, names: string[]): string | null {
  for (const [key, sp] of Object.entries(chart.stars)) {
    if (names.some((n) => key.includes(n) || sp.name.includes(n))) {
      return sp.palaceName;
    }
  }
  return null;
}

/**
 * B3355 利生旺（本命线）——语证 L1136：
 *  「凡身命度主要居长生之地，帝旺之宫，倘命立败宫，身度主飞入死绝不得地，贫贱的矣。」
 *  「宫身度主旺生乡，名利重重，坐庙堂；若见空亡临败地，贫穷、夭折、绝三纲。」
 *
 * 口径：命度主五行 → 十二长生（通行表，阳顺不分阴阳）判命宫支/身宫支状态：
 *  - 长生/临官/帝旺 → 吉注；沐浴（败）/病/死/绝 → 凶注；其余中性不注（不臆断）
 * 诚实登记：土长生取申（通行一说；另说寅，则土命判据整体前移一位）；「临败地+空亡」叠加需空亡域联动。
 */
const CHANGSHENG_ORDER = ['长生', '沐浴', '冠带', '临官', '帝旺', '衰', '病', '死', '墓', '绝', '胎', '养'];
const CHANGSHENG_START: Record<string, string> = { 木: '亥', 火: '寅', 土: '申', 金: '巳', 水: '申' };
const CS_DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 五行在某支的十二长生状态（通行表；土长生申） */
export function judgeWuxingChangsheng(element: string, branch: string): string | null {
  const start = CHANGSHENG_START[element];
  if (!start) return null;
  const si = CS_DIZHI.indexOf(start);
  const bi = CS_DIZHI.indexOf(branch);
  if (si < 0 || bi < 0) return null;
  return CHANGSHENG_ORDER[(bi - si + 12) % 12];
}

/** 利生旺：命宫/身宫支 × 命度主五行 的长生状态三态判定 */
export function assessLiShengWang(
  mingDuRuler: string,
  mingGongName: string,
  shenGongName: string,
): MifaNote[] {
  const el = mingDuRuler.includes('木') ? '木'
    : mingDuRuler.includes('火') ? '火'
    : mingDuRuler.includes('土') ? '土'
    : mingDuRuler.includes('金') ? '金'
    : mingDuRuler.includes('水') ? '水'
    : '';
  if (!el) return [];
  const good = ['长生', '临官', '帝旺'];
  const bad = ['沐浴', '病', '死', '绝'];
  const notes: MifaNote[] = [];
  for (const [label, branch] of [['命宫', mingGongName], ['身宫', shenGongName]] as const) {
    if (!branch) continue;
    const st = judgeWuxingChangsheng(el, branch);
    if (!st) continue;
    if (good.includes(st)) {
      notes.push({
        rule: '利生旺',
        verdict: `${label}${branch}为${el}之${st}——宫身度主旺生乡，名利重重（原文「凡身命度主要居长生之地，帝旺之宫」）`,
        quote: '凡身命度主要居长生之地，帝旺之宫……宫身度主旺生乡，名利重重，坐庙堂',
      });
    } else if (bad.includes(st)) {
      notes.push({
        rule: '利生旺',
        verdict: `${label}${branch}为${el}之${st}（${st === '沐浴' ? '败宫' : '死绝之地'}）——身度主失地，贫贱夭折之戒（原文「命立败宫，身度主飞入死绝不得地，贫贱的矣」）`,
        quote: '倘命立败宫，身度主飞入死绝不得地，贫贱的矣',
      });
    }
  }
  return notes;
}

/**
 * B3356 逢死绝（本命线）——语证 L1132：
 *  「命坐败宫，身入死绝，纵吉亦贫，大限又在死绝之地，小限犯原流旬空，太岁天空，决死之兆。」
 *  「死绝休囚不足观，宫身度主怕相干，若逢二限行空地，薤露歌声日落山。」
 *
 * 静态可判面（本命）：命宫支 × 命宫主五行 = 沐浴（败宫）、身宫支 × 身宫主五行 = 死/绝。
 *  - 二者俱见 → 「命坐败宫，身入死绝，纵吉亦贫」
 *  - 仅见其一 → 单项提示（不作「纵吉亦贫」断）
 * 诚实登记：原文「大限在小限…二限行空 → 决死之兆」为限运层，本引擎无二限入参（未实装）。
 */
export function assessFengSiJue(
  mingGongName: string,
  mingGongRuler: string,
  shenGongName: string,
  shenGongRuler: string,
  yuanKong: string[] = [],
): MifaNote[] {
  const elOf = (ruler: string) => (ruler.includes('木') ? '木'
    : ruler.includes('火') ? '火'
    : ruler.includes('土') ? '土'
    : ruler.includes('金') ? '金'
    : ruler.includes('水') ? '水'
    : '');
  const notes: MifaNote[] = [];
  const mgEl = elOf(mingGongRuler);
  const sgEl = elOf(shenGongRuler);
  const mgSt = mgEl && mingGongName ? judgeWuxingChangsheng(mgEl, mingGongName) : null;
  const sgSt = sgEl && shenGongName ? judgeWuxingChangsheng(sgEl, shenGongName) : null;
  const mingBai = mgSt === '沐浴';
  const shenSiJue = sgSt === '死' || sgSt === '绝';
  if (mingBai && shenSiJue) {
    notes.push({
      rule: '逢死绝',
      verdict: `命宫${mingGongName}为${mgEl}之沐浴（败宫）、身宫${shenGongName}为${sgEl}之${sgSt}——命坐败宫身入死绝，纵吉亦贫（原文）${yuanKong.length ? `；且${yuanKong.join('、')}已犯年柱旬空（原空），原文「二限行空则决死」属限运层待复核` : '；二限行空之决死断属限运层未实装'}`,
      quote: '命坐败宫，身入死绝，纵吉亦贫',
    });
  } else if (mingBai || shenSiJue) {
    notes.push({
      rule: '逢死绝',
      verdict: `${mingBai ? `命宫${mingGongName}坐败宫（${mgEl}沐浴）` : `身宫${shenGongName}入${sgSiStr(sgSt)}（${sgEl}）`}——单项见死绝败地，休囚不足观（原文「死绝休囚不足观」；「纵吉亦贫」须命败+身死绝俱见）`,
      quote: '死绝休囚不足观，宫身度主怕相干',
    });
  }
  return notes;
}

/** 身宫状态文案（死/绝） */
function sgSiStr(st: string | null): string {
  return st === '死' ? '死地' : st === '绝' ? '绝地' : String(st ?? '');
}

/**
 * B3359 考伏逆（本命线）——语证 L1130：
 *  「但凡迟留伏逆，在于庙旺受生之地，恩情之度，不相克战，又在君前，礼不相拘，反能为吉；
 *    若迟留伏逆，在于克泄鬼制之宫，相战相克之度，又在君后死绝之地，不祥之甚。」
 * 判据（静态三面）：星处迟/留/伏/逆 × 庙旺受生 vs 克泄鬼制 × 君前/君后。
 *  → 吉侧+君前=吉；凶侧+君后=凶；其余中性不注。
 * 诚实登记：迟留伏逆以宫位关系粗判（同第 3 线）；度级「死绝之地」未引入；四余不参与（原文仅五年星）。
 */
export function judgeKaoFuNi(
  starEl: string,
  mansionEl: string,
  beforeSun: boolean,
  state: '迟' | '留' | '伏' | '逆',
): '吉' | '凶' | null {
  if (!starEl || !mansionEl) return null;
  const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const miaoWang = mansionEl === starEl || SHENG[mansionEl] === starEl;
  const keXie = KE[mansionEl] === starEl || SHENG[starEl] === mansionEl;
  if (miaoWang && beforeSun) return '吉';
  if (keXie && !beforeSun) return '凶';
  return null;
}

export function assessGuanxingMifa(
  chart: AstroChart,
  lunarDay?: number,
): MifaNote[] {
  const notes: MifaNote[] = [];
  const isDay = chart.isDaytime;
  const bazi = chart.bazi as unknown as { year?: { gan?: string; zhi?: string }; month?: { zhi?: string }; hour?: { zhi?: string } } | undefined;
  const shiZhi = bazi?.hour?.zhi ?? '';
  const yearGan = bazi?.year?.gan ?? '';
  const yearZhi = bazi?.year?.zhi ?? '';
  const monthBranch = bazi?.month?.zhi ?? '';

  // 1 分昼夜
  const dayStarPalace = starPalace(chart, ['太阳']);
  if (dayStarPalace) {
    const dayOk = DAY_STARS.some((s) => {
      const p = starPalace(chart, [s]);
      return p !== null && (isDay ? YANG_BRANCHES.includes(p) : YIN_BRANCHES.includes(p));
    });
    if (dayOk) {
      notes.push({
        rule: '分昼夜',
        verdict: isDay ? '昼生昼曜居阳宫阳度——福禄崇高' : '夜生夜曜居阴宫阴度——福禄崇高',
        quote: '昼生者喜太阳木土计气水孛于阳宫阳度；夜生者爱太阴火金罗于阴宫阴度。合此者则福禄崇高、显贵论之',
      });
    } else {
      notes.push({
        rule: '分昼夜',
        verdict: '昼曜反夜/夜星背昼——孤克刑星减福气',
        quote: '日生怕逢中宵宿，夜里须防日里星',
      });
    }
  }

  // 2 辨阴阳（需农历日；无则诚实跳过）
  if (lunarDay !== undefined && shiZhi) {
    const shiIn = (bs: string[]) => bs.includes(shiZhi);
    const juHui =
      (lunarDay >= 1 && lunarDay <= 5 && shiIn(['戌', '亥', '子', '丑'])) ||
      (lunarDay >= 26 && lunarDay <= 30 && shiIn(['酉', '戌', '亥', '子', '丑']));
    if (juHui) {
      notes.push({
        rule: '辨阴阳',
        verdict: '日月俱晦——若三主有二失次兼刑煞有犯，主孤独',
        quote: '阴阳孤晦，主孤恓不损儿兮，便损妻。日月分明，妻子盛；无光，父母主生离',
      });
    }
  }

  // 3 推迟留（五星与太阳关系：speed/角距）
  const sun = Object.values(chart.stars).find((s) => s.name.includes('太阳') || s.name === '日');
  if (sun) {
    for (const sp of Object.values(chart.stars)) {
      if (sp === sun || sp.isRetrograde === undefined) continue;
      if (!['木星', '火星', '土星', '金星', '水星'].includes(sp.name)) continue;
      let diff = Math.abs(sp.longitude - sun.longitude);
      if (diff > 180) diff = 360 - diff;
      let rel = '';
      if (diff < 15) rel = '伏（同宫）';
      else if (Math.abs(diff - 60) < 10 || Math.abs(diff - 300) < 10) rel = '留（三方见阳）';
      else if (Math.abs(diff - 180) < 10) rel = '逆（对照）';
      else if (diff < 45) rel = '迟（近阳）';
      if (rel) {
        const bad = rel.startsWith('伏') || rel.startsWith('逆');
        notes.push({
          rule: '推迟留',
          verdict: `${sp.name}${rel}——${bad ? '伏逆无光' : '群下尊君之礼，惟顺而吉'}`,
          quote: '五星遇日，须当伏，三合逢阳，便是留；要识对宫为逆度，不逢阳处，顺行周',
        });
        break; // 每盘记一条代表线
      }
    }
  }

  // 4 忌断躔
  for (const sp of Object.values(chart.stars)) {
    const taboo = JIDUAN_MAP[sp.name];
    if (taboo && taboo.includes(sp.palaceName)) {
      notes.push({
        rule: '忌断躔',
        verdict: `${sp.name}躔${sp.palaceName}宫——忌躔，主晦昧反复`,
        quote: '木凋天秤与金牛、火怕申乡巳亦忧、土走双鱼人马位、金销天蝎白羊州、水漂羊角流巨蟹…日月无光卯酉头',
      });
      break;
    }
  }

  // 5 四刑忌
  for (const sp of Object.values(chart.stars)) {
    const nu = SIXING_MAP[sp.name];
    if (nu && sp.palaceName === nu) {
      notes.push({
        rule: '四刑忌',
        verdict: `${sp.name}居${nu}宫——命限逢此怒星（${sp.name === '金星' ? '金骑人马' : sp.name === '土星' ? '土埋双女' : sp.name === '火星' ? '火烧牛角' : '木打宝瓶'}）`,
        quote: '凡金骑人马土埋双女，火烧牛角木打宝瓶，命限逢此怒星者，决死之道也',
      });
      break;
    }
  }

  // 6 怒失令
  if (monthBranch) {
    const shilingStar = SHILING_MAP[seasonOf(monthBranch)];
    const sp = Object.values(chart.stars).find((s) => s.name === shilingStar);
    const mingDu = chart.mingDuName ?? '';
    if (sp && (sp.palaceName === chart.mingGongName || sp.mansionName === mingDu)) {
      notes.push({
        rule: '怒失令',
        verdict: `${seasonOf(monthBranch)}季${shilingStar}为黑道休废曜躔命宫/命度——彼无力我何施`,
        quote: '须知失令怒生嗔，黑道无光暗昧，身限主无情君切忌，无常一到作泉人',
      });
    }
  }

  // 7 看三主（简化判例：三主星 brightness 明 + 不落忌躔宫）
  const sanZhu: Array<[string, string | undefined]> = [
    ['宫主', chart.mingGongRuler],
    ['度主', chart.mingDuRuler],
    ['身主', '太阴'],
  ];
  const ok: string[] = [];
  const lost: string[] = [];
  for (const [label, starName] of sanZhu) {
    if (!starName) continue;
    const sp = Object.values(chart.stars).find((s) => s.name === starName || starName.includes(s.name));
    if (!sp) continue;
    const taboo = JIDUAN_MAP[sp.name];
    if (sp.brightness === '明' && !(taboo && taboo.includes(sp.palaceName))) ok.push(label);
    else lost.push(label);
  }
  if (ok.length === 3) {
    notes.push({
      rule: '看三主',
      verdict: '宫度身三主得局不泄气、不迟留伏逆恶地——富贵始终良',
      quote: '三主要得局，不泄气，不迟留伏逆于恶地，极喜朝元升殿垣局…三主高强福寿昌',
    });
  } else if (lost.length >= 2) {
    notes.push({
      rule: '看三主',
      verdict: `三主有${lost.length}失次（${lost.join('、')}）——纵恩援二星于失次亦论`,
      quote: '主犹人身，禀气强壮且居廊庙之上，不受克制，近于天庭终为贵也',
    });
  }

  // 8 明禄贵（宫度身主坐禄/贵/马位宫）
  if (yearGan && yearZhi) {
    const lu = GAN_LU[yearGan];
    const ma = ZHI_MA[yearZhi];
    const gui = GAN_GUI[yearGan] ?? [];
    const luckyPalaces = [lu, ma, ...gui].filter(Boolean);
    const hits: string[] = [];
    for (const [label, starName] of sanZhu) {
      if (!starName) continue;
      const sp = Object.values(chart.stars).find((s) => s.name === starName || starName.includes(s.name));
      if (sp && luckyPalaces.includes(sp.palaceName)) hits.push(label);
    }
    if (hits.length >= 2) {
      notes.push({
        rule: '明禄贵',
        verdict: `${hits.join('、')}坐禄贵马乡（禄${lu}/马${ma}/贵${gui.join('')}）——富贵福寿`,
        quote: '凡宫身度主俱坐禄贵马乡，或禄贵拱之，或禄贵夹之为上…宫身度主贵人宫，禄贵相生富寿翁',
      });
    }
  }

  // 9 扶阳势（B2591）：三主引从太阳（同宫/对照）→吉；克我之星朝阳→凶
  if (sun) {
    const relToSun = (starName?: string) => {
      if (!starName) return null;
      const sp = Object.values(chart.stars).find((x) => x.name === starName || starName.includes(x.name));
      if (!sp) return null;
      if (sp.palaceName === sun.palaceName) return '同宫';
      let d = Math.abs(sp.longitude - sun.longitude);
      if (d > 180) d = 360 - d;
      return Math.abs(d - 180) < 10 ? '对照' : null;
    };
    const fu = sanZhu.map(([l, n]) => [l, relToSun(n)] as const).filter(([, r]) => r);
    if (fu.length >= 1) {
      notes.push({
        rule: '扶阳势',
        verdict: `${fu.map(([l, r]) => `${l}${r}太阳`).join('、')}——五星扶阳，有用者最吉`,
        quote: '但五星扶阳，有用者最吉，如宫度身主极妙…扶阳生岁福滔天，命度朝阳都显达',
      });
    } else {
      // 克我之星朝阳：以五行克三主之星与太阳同宫近似（注记级）
      const KE: Record<string, string> = { 木星: '土星', 土星: '水星', 水星: '火星', 火星: '金星', 金星: '木星' };
      for (const [, starName] of sanZhu) {
        if (!starName) continue;
        const target = Object.values(chart.stars).find((x) => x.name === starName || (starName as string).includes(x.name));
        if (!target) continue;
        const keStar = Object.entries(KE).find(([, k]) => k === target.name);
        if (!keStar) continue;
        const keSp = Object.values(chart.stars).find((x) => x.name === keStar[0]);
        if (keSp && keSp.palaceName === sun.palaceName) {
          notes.push({
            rule: '扶阳势',
            verdict: `${keStar[0]}克${target.name}（${[chart.mingGongRuler, chart.mingDuRuler].includes(starName) ? '命度主' : '身主'}）朝阳——克身命度之星朝阳，主夭疾`,
            quote: '若克身命度之星朝阳者，必主夭疾论之…克我之星步莫前，杀神随势夭天年',
          });
          break;
        }
      }
    }
  }

  // 10 六甲空（B2591）：命宫/身宫地支犯年柱旬空=命犯原空
  if (yearGan && yearZhi) {
    const kongWang = getGanzhiEmpty(yearGan, yearZhi);
    const kongHits: string[] = [];
    if (chart.mingGongName && kongWang.includes(chart.mingGongName)) kongHits.push(`命宫${chart.mingGongName}`);
    if (chart.shenGongName && kongWang.includes(chart.shenGongName)) kongHits.push(`身宫${chart.shenGongName}`);
    if (kongHits.length > 0) {
      notes.push({
        rule: '六甲空',
        verdict: `${kongHits.join('、')}犯年柱旬空（空${kongWang.join('')}）——命犯原空，限流再空则凶甚（行运线未实装）`,
        quote: '如命限犯原空，流太岁又空，或限度主又空，决死而无疑矣…空命空限并空神，纵尔聪明志不灵',
      });
    }
  }

  // 11 值难枵（B2952）：值难月序星守命身 + 八杀宫主犯命身 + 枵神（天囚天耗）莫近命身
  // 语证：《张果星宗》L1138「值者，正二太阳之类也；难者，八杀宫主也；枵者，天囚天耗也。
  //  且如宫身度主犯此三端者，或值难度中安身命，或又限行此恶星，再加流星迭逢，如雪上加霜，
  //  必死无疑也。枵神莫近命身宫…值难相刑犹可畏，莫教限犯死囚凶。一云：八杀宫主，即疾厄之宫主也」
  // 值难月序诀 L554-560「正二太阳三四月，五六火罗君莫说。七八水孛更为灾，九十木气为难绝。
  //  十一十二怕金星，此是神仙真口诀」；《星命溯源》「若同杀难守命度或守夹身度主夭」互证。
  if (monthBranch) {
    const M = monthBranch;
    const ZHI_ORD: Record<string, number> = { '寅': 0, '卯': 1, '辰': 2, '巳': 3, '午': 4, '未': 5, '申': 6, '酉': 7, '戌': 8, '亥': 9, '子': 10, '丑': 11 };
    // B3986：月支不在表内 ⇒ 报错（旧写法兜 0=寅月：整段观星秘法按月令错位推）
    const mIdx = ZHI_ORD[M];
    if (mIdx === undefined) throw new Error(`观星秘法月令定位失败：月支「${String(M)}」不在十二支表内`);
    const ZHINAN: Array<{ names: string[]; label: string }> = [
      { names: ['太阳', '日'], label: '太阳' },
      { names: ['太阴', '月'], label: '太阴' },
      { names: ['火星', '罗睺'], label: '火罗' },
      { names: ['水星', '月孛'], label: '水孛' },
      { names: ['木星', '紫气'], label: '木气' },
      { names: ['金星'], label: '金星' },
    ];
    const zhinan = ZHINAN[Math.floor(mIdx / 2)];
    const zhinanHits: string[] = [];
    for (const sp of Object.values(chart.stars)) {
      if (!zhinan.names.some((n) => sp.name === n || sp.name.includes(n))) continue;
      if (sp.palaceName === chart.mingGongName || sp.palaceName === chart.shenGongName) {
        zhinanHits.push(`${sp.name}(${sp.palaceName})`);
      }
    }
    if (zhinanHits.length > 0) {
      notes.push({
        rule: '值难枵',
        verdict: `值难${zhinan.label}（${zhinanHits.join('、')}）守命身宫——值难度中安身命，忌见他煞尤凶（限行此恶星/流星迭逢二线涉行运未实装）`,
        quote: '值者，正二太阳之类也…或值难度中安身命，或又限行此恶星，再加流星迭逢，如雪上加霜',
      });
    }
    // 难：八杀宫主（疾厄宫主）犯命身宫
    if (chart.palaces?.['疾厄']?.rulerStar) {
      const nanStar = chart.palaces['疾厄'].rulerStar;
      const nanSp = Object.values(chart.stars).find((s) => s.name === nanStar || nanStar.includes(s.name));
      if (nanSp && (nanSp.palaceName === chart.mingGongName || nanSp.palaceName === chart.shenGongName)) {
        notes.push({
          rule: '值难枵',
          verdict: `八杀宫主${nanStar}（疾厄宫主）犯命${nanSp.palaceName === chart.mingGongName ? '' : '身'}宫——难星临命身，忌再会杀难尤凶`,
          quote: '难者，八杀宫主也…一云：八杀宫主，即疾厄之宫主也',
        });
      }
    }
    // 枵：变曜天囚天耗守命身宫（枵神莫近命身宫）
    if (yearGan) {
      const by = getBianYaoTable(yearGan);
      const xiaoHits: string[] = [];
      for (const nm of ['囚', '耗'] as const) {
        const starName = by[nm];
        const sp = Object.values(chart.stars).find((s) => s.name === starName || starName.includes(s.name));
        if (sp && (sp.palaceName === chart.mingGongName || sp.palaceName === chart.shenGongName)) {
          xiaoHits.push(`天${nm}(${starName}@${sp.palaceName})`);
        }
      }
      if (xiaoHits.length > 0) {
        notes.push({
          rule: '值难枵',
          verdict: `枵神${xiaoHits.join('、')}近命身宫——枵神莫近命身宫，碌碌浮生一世穷`,
          quote: '枵者，天囚天耗也…枵神莫近命身宫，碌碌，浮生一世穷',
        });
      }
    }
  }

  // 12 神煞露（B2953 本命线）：克命度主之杀星与制杀者同宫交战（「火金交战：火金相克」
  // 同宫定谳 L959 五星忌格）+ 杀犯命度——原文 L1133「假如命限是金行，逢火度火星与水交战，
  // 流水或三方对照正犯之，决死无疑，坐命亦然…五行一例，而推今，举一隅而知其三矣。
  // 根源乃原守之辰，流星乃流岁之曜」；「露杀交争气散倾，根源最怕忌流星」。
  // 判据：杀星（克命度主五行者）躔命度宿=露；同宫有制杀者（克杀星五行者/泄杀者）=交战；
  // 流年流水三方对照犯=行运线未实装（诚实登记）。
  {
    const XING5: Record<string, string> = { 木星: '木', 火星: '火', 土星: '土', 金星: '金', 水星: '水', 太阳: '日', 太阴: '月', 罗睺: '火', 计都: '土', 紫气: '木', 月孛: '水' };
    const KE5: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
    const mingDuRuler5 = XING5[chart.mingDuRuler] ?? null;
    if (mingDuRuler5) {
      const sha5 = KE5[mingDuRuler5]; // 克命度主之五行
      const mingDu = chart.mingDuName ?? '';
      const starsArr = Object.values(chart.stars);
      const shaStars = starsArr.filter((s) => XING5[s.name] === sha5 && s.mansionName === mingDu);
      for (const sha of shaStars) {
        // 交战=同宫（同 palaceName）有制杀者（克杀者）或泄杀者
        const SAME: Record<string, string[]> = { 木: ['金星'], 火: ['水星'], 土: ['木星'], 金: ['火星'], 水: ['土星'] };
        const controllers = starsArr.filter((s) => s !== sha && s.palaceName === sha.palaceName && (SAME[sha5] ?? []).includes(s.name));
        if (controllers.length > 0) {
          notes.push({
            rule: '神煞露',
            verdict: `杀星${sha.name}（克命度主${chart.mingDuRuler}）露躔命度${mingDu}宿，与${controllers.map((s) => s.name).join('、')}同宫交战——坐命亦然，露杀交争（流年流水三方对照犯=行运线未实装）`,
            quote: '假如命限是金行，逢火度火星与水交战…决死无疑，坐命亦然…露杀交争气散倾，根源最怕忌流星',
          });
          break;
        }
      }
    }
  }

  // 13 寿令泄（B2955 本命线）：年纳音 X 与命度宿五行 W 成泄克链（W 克 X）。
  // 语证 L1134「如纳音属火，命躔参水，夏生之人，限行胃土度为寿令，俱泄乃生，土克度之，
  // 故度主又失经者，决死断之，命度身主仿此。从来土宿能克水，寿令生彼号死鬼，流土再逢
  // 刑命限，仙人救助无道理。纳音鬼谷子所作，如甲子乙丑海中金之类是也」。
  // 原文例拆解：纳音火→火生土（泄）→土克水（命度参水）——即命度宿五行克年纳音五行
  // （水克火），中间泄神（X 所生=S）同时克 W（S 所胜恒=X 所不胜，五行闭环唯一解）。
  // 判据（静态结构）：年纳音五行 X ∈ 五行 且 命度宿五行 W ∈ 五行 且 W 克 X → 注记。
  // 日/月宿（星日马/鬼月/张月/心月/房日）非五行诚实跳过；季节应期/限行寿令度/流土刑限/
  // 度主失经=行运线未实装（verdict 明示）。
  {
    const KE5_SHOU: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }; // key 克 value
    const nayinName = (bazi as unknown as { year?: { nayin?: string } })?.year?.nayin ?? '';
    const nayinX = nayinName && ['金', '木', '水', '火', '土'].includes(nayinName[nayinName.length - 1]) ? nayinName[nayinName.length - 1] : '';
    const mingDu = chart.mingDuName ?? '';
    const mansionEl = (MANSION_CONFIG.CLASSICAL_LIMIT ?? []).find((m) => m.name === mingDu)?.element ?? '';
    const shenDu = chart.shenDuName ?? '';
    const shenEl = (MANSION_CONFIG.CLASSICAL_LIMIT ?? []).find((m) => m.name === shenDu)?.element ?? '';
    // 「命度身主仿此」：身度宿五行 W 同构成 W 克 X → 同注（身度线 B2956 展开）
    const isMing = nayinX && mingDu && ['金', '木', '水', '火', '土'].includes(mansionEl) && KE5_SHOU[mansionEl] === nayinX;
    const isShen = nayinX && shenDu && ['金', '木', '水', '火', '土'].includes(shenEl) && KE5_SHOU[shenEl] === nayinX;
    if (isMing) {
      const S = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }[nayinX]; // X 所生（泄神）
      notes.push({
        rule: '寿令泄',
        verdict: `年纳音${nayinName}（${nayinX}）命躔${mingDu}（${mansionEl}）宿——命度宿克纳音、纳音所泄之${S}克命度，泄克链成（原文例：纳音火命躔参水）`,
        quote: '如纳音属火，命躔参水…俱泄乃生，土克度之…从来土宿能克水，寿令生彼号死鬼',
      });
    }
    if (isShen) {
      notes.push({
        rule: '寿令泄',
        verdict: `年纳音${nayinName}（${nayinX}）身躔${shenDu}（${shenEl}）宿——身度宿克纳音，泄克链成（「命度身主仿此」身度线）`,
        quote: '故度主又失经者，决死断之，命度身主仿此',
      });
    }
  }

  // 14 利添利（B2960 本命线）：恩星互躔互生结构。
  // 语证 L1141「凡宫度身主在于生局之地，如受父母之荫，或限行恩星与我有情，当以显达富贵论之；
  // 又如木缠水宿，水躔木度，以木为宫度主者，亦曰利添利也。利中添利见恩星，源流生我转精神，
  // 富贵荣华人所欲，聪明智巧更通灵。如遇恩星，生我之父母也，三主过之，则受庇荫之下，
  // 如木有本，水有源，岂不为利泽于人哉」。
  // 原文例拆解：木缠（躔）水宿 + 水躔木度 + 以木为宫度主——木（度主）生水？非，水生木
  // （水为木之恩星=生我者父母）。结构=恩星与度主互躔对方五行之宿：木躔水宿（度主躔恩宿）、
  // 水躔木宿（恩星躔度主宿），双向互躔互生（利中添利）。
  // 判据（静态结构，泛化原文例）：命度主五行 T 之恩星五行 E（E 生 T，恩=生我）——
  // ①度主星本身躔 E 宿（chart.stars 中度主星所在宿的五行=E，原文「木缠水宿」=木星躔水宿）
  // ②任一 E 五行星躔 T 宿（原文「水躔木度」=水星躔木宿，双向互躔）→「利添利」注记。
  // 「限行恩星与我有情」=行运线未实装（verdict 明示）。
  {
    const XING5_LTL: Record<string, string> = { 木星: '木', 火星: '火', 土星: '土', 金星: '金', 水星: '水' };
    const SHENG5: Record<string, string> = { 水: '木', 木: '火', 火: '土', 土: '金', 金: '水' }; // key 生 value
    const duRuler5 = XING5_LTL[chart.mingDuRuler] ?? null;
    if (duRuler5) {
      const en5 = Object.entries(SHENG5).find(([, v]) => v === duRuler5)?.[0] ?? ''; // 生 T 者=恩五行
      const mansionElOf = (mansion: string) => (MANSION_CONFIG.CLASSICAL_LIMIT ?? []).find((m) => m.name === mansion)?.element ?? '';
      const starsArrLtl = Object.values(chart.stars);
      // ①度主星本身躔恩五行宿（原文「木缠水宿」：木星即度主星躔水宿）
      const duStar = starsArrLtl.find((s) => s.name === chart.mingDuRuler || chart.mingDuRuler.includes(s.name) || s.name.includes(chart.mingDuRuler));
      const duStarInEn = !!duStar && mansionElOf(duStar.mansionName) === en5;
      // ②恩五行星躔度主五行宿（原文「水躔木度」：水星躔木宿，互躔另一半）
      const enStarInDu = starsArrLtl.find((s) => XING5_LTL[s.name] === en5 && s !== duStar && mansionElOf(s.mansionName) === duRuler5);
      if (duStarInEn && enStarInDu) {
        notes.push({
          rule: '利添利',
          verdict: `度主星${duStar!.name}（${duRuler5}）躔${duStar!.mansionName}（${en5}）宿，恩星${enStarInDu.name}（${en5}）躔${enStarInDu.mansionName}（${duRuler5}）宿，命度主${chart.mingDuRuler}——恩星互躔互生，利中添利（限行恩星与我有情=行运线未实装）`,
          quote: '又如木缠水宿，水躔木度，以木为宫度主者，亦曰利添利也。利中添利见恩星，源流生我转精神',
        });
      }
    }
  }

  // 15 利生旺（B3355）：命宫/身宫支 × 命度主五行长生状态
  notes.push(...assessLiShengWang(chart.mingDuRuler, chart.mingGongName, chart.shenGongName));

  // 16 逢死绝（B3356）：命宫败 + 身宫死绝（静态面）
  const fengSiYuanKong: string[] = [];
  if (yearGan && yearZhi) {
    const kw = getGanzhiEmpty(yearGan, yearZhi);
    if (chart.mingGongName && kw.includes(chart.mingGongName)) fengSiYuanKong.push(`命宫${chart.mingGongName}`);
    if (chart.shenGongName && kw.includes(chart.shenGongName)) fengSiYuanKong.push(`身宫${chart.shenGongName}`);
  }
  notes.push(...assessFengSiJue(chart.mingGongName, chart.mingGongRuler, chart.shenGongName, chart.shenGongRuler, fengSiYuanKong));

  // 17 考伏逆（B3359）：迟留伏逆 × 庙旺受生/克泄鬼制 × 君前君后
  {
    const sun = chart.stars['太阳'] ?? chart.stars['日'];
    const XING5_KFN: Record<string, string> = { 木星: '木', 火星: '火', 土星: '土', 金星: '金', 水星: '水' };
    const mansionElOfK = (m: string) => (MANSION_CONFIG.CLASSICAL_LIMIT ?? []).find((x) => x.name === m)?.element ?? '';
    const ZK = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    if (sun) {
      for (const star of Object.values(chart.stars)) {
        const el = XING5_KFN[star.name];
        if (!el) continue;
        const si = ZK.indexOf(sun.palaceName), pi = ZK.indexOf(star.palaceName);
        if (si < 0 || pi < 0) continue;
        const d = (pi - si + 12) % 12;
        const state: '迟' | '留' | '伏' | '逆' | null = pi === si ? '伏' : d === 6 ? '逆' : d === 4 || d === 8 ? '留' : Math.min(d, 12 - d) === 1 ? '迟' : null;
        if (!state) continue;
        const diff = ((star.longitude - sun.longitude) % 360 + 360) % 360;
        const verdict = judgeKaoFuNi(el, mansionElOfK(star.mansionName), diff < 180, state);
        if (!verdict) continue;
        notes.push({
          rule: '考伏逆',
          verdict: `${star.name}处${state}，宿${star.mansionName}（${mansionElOfK(star.mansionName) || '未知'}）${verdict === '吉' ? '庙旺受生在君前——礼不相拘，反能为吉' : '克泄鬼制又在君后——不祥之甚'}`,
          quote: '迟留伏逆，在于庙旺受生之地…又在君前，反能为吉；在于克泄鬼制之宫…又在君后死绝之地，不祥之甚',
        });
      }
    }
  }

  return notes;
}
