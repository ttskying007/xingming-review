import {
  resolveMansionSystem,
  getMansionFrameOffset,
  type MansionSchool,
  matchMansion,
  resolveMansionArc,
} from "../mansion_config.ts";

// ════════════════════════════════════════════════════════════════════
// 七政宫级庙旺表（《张果星宗·喜宫歌》段 入庙/乘旺/乐宫/喜宫/殿垣 五歌）
// ════════════════════════════════════════════════════════════════════
// 语证来源（双源逐句互证）：
//   A = docs/gj/txt/zhangguo_xingzong.txt @166700-167700（喜宫歌段后【入庙】【乘旺】【乐宫】+喜宫+【殿垣】）
//   B = docs/gj/txt/xingxue_dacheng.txt @6379（星曜喜宫歌）
// 两源位次完全一致（仅虚词异文）；四余乐位/喜宫罗戌为 B 单源，喜宫月位两源异文（A「月卯」/B「月亥」）照录不硬断。
//
// ⚠️ 状态：候选基础设施（B385 有界实装）。双源语证经 B382/B384 两轮登记，
// B384 评估 natal 层 brightness 庙旺扩展影响面大（激活 BRIGHTNESS_SCORE 死键
// 庙95/旺85 → totalPower → natalDignity → B381/B382 官禄链全链亮度重分布），
// 无命例库标定不轻动。本文件仅固化查询表+语证锚定，**未被任何现有行为链消费**。
// 宿度级《登殿入庙》表（B384）因单源+三歧义（月次庙毕9-1归属/木角度数/罗缺席）
// 与本文件互斥口径（月躔牛 vs 月正庙娄），维持零消费，不在此收录。
//
// 总纲（A 段「星辰本宫为庙堂」歌）：「星辰本宫为庙堂，生我之宫为乐乡，我生之宫
// 为旺度……如寅亥二宫属木乃木之庙堂，余仿此」——宫五行本位为庙、生我宫为乐、
// 我生宫为旺（与下文乘旺歌位次为古籍并列两说，照录不调和）。
//
// 体系独立性红线：本表为七政原生概念，不混八字模型。

/** 宫级庙旺条目 */
export interface QizhengMiaoEntry {
  /** 星曜名（七政：太阳/太阴/火星/水星/木星/金星/土星；四余：罗睺/计都/紫气/月孛） */
  star: string;
  /** 地支宫列表 */
  palaces: string[];
  /** 语证层级：dual=双源逐句互证 | dacheng=星学大成单源 | zhangguo=张果星宗单源 */
  source: 'dual' | 'dacheng' | 'zhangguo';
  /** 异文/注记 */
  note?: string;
}

/** 宫级歌诀（原文+结构化表） */
export interface QizhengMiaoVerse {
  /** 命海卷二四歌对拍锚（B1304；无对应歌则缺省） */
  minghaiText?: string;
  /** 命海卷二对拍注记（异读/OCR 讹字/一致性结论） */
  minghaiNote?: string;
  key: 'rumiao' | 'chengwang' | 'legong' | 'xigong' | 'dianyuan';
  title: string;
  /** 张果星宗原文 */
  zhangguoText: string;
  /** 星学大成原文 */
  dachengText: string;
  entries: QizhengMiaoEntry[];
}

/** 张果星宗·喜宫歌段（A 源锚文本，@166700-167700） */
export const ZHANGGUO_XIGONG_ANCHOR =
  '欲识星辰入庙宫，土丑罗寅火卯中，金在辰宫计在巳，水罗午位总招荣，孛星惟向未宫取，紫气申宫总一同，日月戌上云入庙，计都木亥尽亨通。';

/** 星学大成·星曜喜宫歌（B 源锚文本，@6379） */
export const DACHENG_XIGONG_ANCHOR =
  '欲识星辰躔庙宫土丑罗寅火卯中金在辰宫计在巳水罗午地好相逢孛星惟向未中取紫炁申宫总一同日月戌方云入庙计都木亥尽亨通';

/**
 * 星辰霄鉴经·陈卓注（C 源锚，@282418）——B391 第三源审计
 *
 * 原文：「旺者日戌月酉金亥木未水巳火丑土辰紫亥孛未罗寅计巳正庙者日戌月戌金辰水亥水午火卯土丑紫丑孛未罗午」
 * 对照结论：
 * - 七政五星旺列与乘旺歌完全一致（日戌/月酉/金亥/木未/水巳/火丑/土辰）——强交叉印证；
 * - 正庙列与入庙歌高度重合（日戌/金辰/水午/火卯/土丑/孛未）；
 * - 四余乘旺存在流派异文（霄鉴：紫亥孛未罗寅计巳 vs 乘旺歌：紫申孛寅罗计卯），
 *   异文照录不仲裁（同 B385 月卯/月亥口径）；
 * - 孛未入庙另获两处独立印证：@260903「月孛者水之余气其庙鹑首(未)」、
 *   @297382 太乙抱蟾注「孛在未入庙」；紫气申庙印证 @260903「炁者木之余气其庙实沈(申)」。
 */
export const XIAOJIAN_MIAO_WANG_ANCHOR =
  '旺者日戌月酉金亥木未水巳火丑土辰紫亥孛未罗寅计巳正庙者日戌月戌金辰水亥水午火卯土丑紫丑孛未罗午';

/**
 * 霄鉴经正庙列后段（「讨戌」起）——B393 形讹考据
 *
 * 原文：「…火卯土丑紫丑孛未罗午讨戌迟留者应数所许也」
 * 「讨戌」疑为「计戌」形讹（讨/计形近）：旺列 11 星全列，正庙列至此
 * （讨→计后）亦 11 星全列，结构对称；且「计戌」与全书传统相合
 * （@71108「计都要在戌亥宫」、@245729「计都临戌亥之位」）。
 * 无版本直证，存疑照录不实装（developer_note）。
 */
export const XIAOJIAN_ZHENGMIAO_TAIL_ANCHOR = '紫丑孛未罗午讨戌迟留者应数所许也';

export const QIZHENG_MIAO_VERSES: QizhengMiaoVerse[] = [
  {
    key: 'rumiao',
    title: '入庙（星辰登于廊庙之中，犹人出仕立于殿陛之间，所以为贵也）',
    zhangguoText: ZHANGGUO_XIGONG_ANCHOR,
    dachengText: DACHENG_XIGONG_ANCHOR,
    minghaiText: '先看入廟在何宫土丑羅寅火卯中金在辰宫計在巳水羅午卯好招逢孛星推向未中取紫炁申宫總一同日月午未云入廟計都木亥喜亨通',
    minghaiNote: '命海卷二对拍（B1304）：土丑/罗寅/火卯/金辰/计巳/水午/孛未/炁申/木亥与果老全一致；两处异读：①「日月午未云入廟」vs 果老「日月戌上」——日月庙位派别异读（B1299 已登记，B385 张果锁维持不混装）；②「水羅午卯」卯字两拆（水午/罗卯 或 水罗午/卯承前火卯）不仲裁；「計都木亥」计亥+木亥与既有 dual 口径一致',
    entries: [
      { star: '土星', palaces: ['丑'], source: 'dual' },
      { star: '罗睺', palaces: ['寅', '午'], source: 'dual' }, // 「土丑罗寅火卯中」+「水罗午位」
      { star: '火星', palaces: ['卯'], source: 'dual' },
      { star: '金星', palaces: ['辰'], source: 'dual' },
      { star: '计都', palaces: ['巳', '亥'], source: 'dual', note: '霄鉴正庙列「讨戌」疑计戌形讹（11/11 结构对称+计喜戌亥传统@71108/@245729），存疑照录' }, // 「金在辰宫计在巳」+「计都木亥」
      { star: '水星', palaces: ['午'], source: 'dual', note: '霄鉴正庙列增水亥（水亥+水午双列），照录' },
      { star: '月孛', palaces: ['未'], source: 'dual', note: '霄鉴经三处印证：@260903「其庙鹑首」+@282418 旺列+@297382 太乙抱蟾注' },
      { star: '紫气', palaces: ['申'], source: 'dual', note: '霄鉴@260903「其庙实沈(申)」印证；正庙列异文紫丑（旺列异文紫亥），照录' },
      { star: '太阳', palaces: ['戌'], source: 'dual', note: '霄鉴正庙列日戌印证' },
      { star: '太阴', palaces: ['戌'], source: 'dual', note: '霄鉴正庙列月戌印证' },
      { star: '木星', palaces: ['亥'], source: 'dual' },
    ],
  },
  {
    key: 'chengwang',
    title: '乘旺（星辰居于强旺之地而得其任用，犹人之身壮至于三十而立者可以仕则仕）',
    zhangguoText: '更有诸星乘旺方，水子火丑孛寅当，土罗计星卯中旺，辰宫土宿主荣昌，水日巳宫金到午，木居未上紫申方，太阴在酉太阳戌，金木之星亥上藏。',
    dachengText: '更有诸星乘旺方水瓶火丑孛寅当土罗计在卯中旺辰位土宿再荣昌水日巳宫金到午木居未上紫干扬太隂在酉天尾戌金木之星亥上藏',
    minghaiText: '更有諸星乘旺方水子火丑孛寅當土羅計火卯中旺辰位土秀南榮昌水日巳宫金到午木居未上紫申方太陰在酉太陽戍金木之星亥上藏',
    minghaiNote: '命海卷二乘旺与果老逐星一致（水子/火丑/孛寅/土卯/土辰/水巳/日巳/金午/木未/炁申/月酉/日戌/金亥/木亥）；异文：「土羅計火卯」多一火字（火卯已在入庙，不重复入表）、秀/再、紫申方/紫干扬、「太陽戍」戍=戌混排 OCR 照录',
    entries: [
      { star: '水星', palaces: ['子', '巳'], source: 'dual' }, // 「水子」+「水日巳宫」；霄鉴旺列水巳印证
      { star: '火星', palaces: ['丑'], source: 'dual', note: '霄鉴旺列火丑印证' },      { star: '月孛', palaces: ['寅'], source: 'dual', note: '霄鉴经旺列异文孛未（@282418），照录不仲裁' },
      { star: '土星', palaces: ['卯', '辰'], source: 'dual', note: '霄鉴旺列土辰印证' }, // 「土罗计星卯中旺，辰宫土宿主荣昌」
      { star: '罗睺', palaces: ['卯'], source: 'dual', note: '霄鉴旺列异文罗寅（@282418），照录不仲裁' },
      { star: '计都', palaces: ['卯'], source: 'dual', note: '霄鉴旺列异文计巳（@282418），照录不仲裁' },
      { star: '太阳', palaces: ['巳', '戌'], source: 'dual', note: '霄鉴旺列日戌印证' }, // 「水日巳宫」+「太阳戌」
      { star: '金星', palaces: ['午', '亥'], source: 'dual', note: '霄鉴旺列金亥印证' }, // 「金到午」+「金木之星亥上藏」
      { star: '木星', palaces: ['未', '亥'], source: 'dual', note: '霄鉴旺列木未印证' },
      { star: '紫气', palaces: ['申'], source: 'dual', note: '霄鉴旺列异文紫亥（@282418）；申庙另获@260903「其庙实沈」印证' },
      { star: '太阴', palaces: ['酉'], source: 'dual', note: '霄鉴旺列月酉印证' },
    ],
  },
  {
    key: 'legong',
    title: '乐宫（星辰居极樂之地，犹人之身闲心安岂不乐乎）',
    zhangguoText: '又看诸星好乐宫，只将主星认取踪，土子丑兮木寅亥，火居卯戌最亨通，金居辰酉皆为乐，水到巳申总一同，惟有太阳独居午，太阴未上好相逢。',
    dachengText: '又防诸星入乐乡但寻宫主在何方土星子丑金辰酉未属太隂午太阳火星卯戌水巳申木星躔到亥兼寅罗防午上计都子紫来戌上孛逢辰',
    minghaiText: '又看諸星好樂宫只是主星忍取蹤土子丑兮木寅亥火居卯戍最亨通金居辰酉皆爲樂水到巳申總一同惟有太陽獨居午太陰未上好相逄',
    minghaiNote: '命海卷二好乐与果老逐星全一致（土子丑/木寅亥/火卯戌/金辰酉/水巳申/日午/月未）；OCR：忍=认、𫝕=辰、逄=逢、戍=戌混排照录；命海无四余句（大成四余单源条目维持）',
    entries: [
      { star: '土星', palaces: ['子', '丑'], source: 'dual' },
      { star: '木星', palaces: ['寅', '亥'], source: 'dual' }, // A「木寅亥」/B「木星躔到亥兼寅」
      { star: '火星', palaces: ['卯', '戌'], source: 'dual' },
      { star: '金星', palaces: ['辰', '酉'], source: 'dual' },
      { star: '水星', palaces: ['巳', '申'], source: 'dual' },
      { star: '太阳', palaces: ['午'], source: 'dual' },
      { star: '太阴', palaces: ['未'], source: 'dual' }, // B「未属太隂」/A「太阴未上好相逢」
      { star: '罗睺', palaces: ['午'], source: 'dacheng', note: 'B 单源（罗防午上）；A 乐宫歌无四余' },
      { star: '计都', palaces: ['子'], source: 'dacheng', note: 'B 单源（计都子）' },
      { star: '紫气', palaces: ['戌'], source: 'dacheng', note: 'B 单源（紫来戌上）' },
      { star: '月孛', palaces: ['辰'], source: 'dacheng', note: 'B 单源（孛逢辰）' },
    ],
  },
  {
    key: 'xigong',
    title: '喜宫（十二宫中有喜星）',
    zhangguoText: '喜宫十二宫中有喜星，日寅月卯水辰清，金居巳上土居午，木未火申便发荣。',
    dachengText: '十二宫中有喜星日寅月亥水辰清土居午上木居未火申罗戌便昌荣',
    minghaiText: '中有喜星日寅月卯水辰清金居已上土居午朩未火申便發榮',
    minghaiNote: '命海卷二喜星与果老逐星一致（日寅/月卯/水辰/金巳/土午/木未/火申）；OCR：已=巳、朩=木、𫝕=辰照录；命海无罗戌句（大成单源罗戌条目维持）',
    entries: [
      { star: '太阳', palaces: ['寅'], source: 'dual' },
      { star: '太阴', palaces: ['卯'], source: 'zhangguo', note: '两源异文：A「月卯」/B「月亥」，语证不可仲裁，照录两说（B 异文=亥）' },
      { star: '水星', palaces: ['辰'], source: 'dual' },
      { star: '金星', palaces: ['巳'], source: 'dual' },
      { star: '土星', palaces: ['午'], source: 'dual' },
      { star: '木星', palaces: ['未'], source: 'dual' },
      { star: '火星', palaces: ['申'], source: 'dual' },
      { star: '罗睺', palaces: ['戌'], source: 'dacheng', note: 'B 单源（罗戌便昌荣）；A 无' },
    ],
  },
  {
    key: 'dianyuan',
    title: '殿垣（殿垣者天子居之，五星升殿入垣，犹仕人登天子之殿，近天子之光者）',
    zhangguoText: '更得星辰所好局，但得次舍星所属，太阳太阴与土星，子午卯酉为殿局，木星辰戌及丑未，水火寅申及巳亥，罗计卯酉福偏奢，孛紫寅申邦国泰。',
    dachengText: '更识星辰所好局但寻次舍星何属太隂太阳与土星子午卯酉为垣局木星辰戌及丑未水火寅申及巳亥罗计卯酉福犹奢孛紫寅申邦国防',
    entries: [
      { star: '太阳', palaces: ['子', '午', '卯', '酉'], source: 'dual' },
      { star: '太阴', palaces: ['子', '午', '卯', '酉'], source: 'dual' },
      { star: '土星', palaces: ['子', '午', '卯', '酉'], source: 'dual' },
      { star: '木星', palaces: ['辰', '戌', '丑', '未'], source: 'dual' },
      { star: '水星', palaces: ['寅', '申', '巳', '亥'], source: 'dual' },
      { star: '火星', palaces: ['寅', '申', '巳', '亥'], source: 'dual' },
      { star: '罗睺', palaces: ['卯', '酉'], source: 'dual' },
      { star: '计都', palaces: ['卯', '酉'], source: 'dual' },
      { star: '月孛', palaces: ['寅', '申'], source: 'dual' },
      { star: '紫气', palaces: ['寅', '申'], source: 'dual' },
    ],
  },
];

/** 按歌诀 key 查某星宫列表（无记录返回 undefined） */
export function getMiaoPalaces(star: string, key: QizhengMiaoVerse['key']): string[] | undefined {
  const verse = QIZHENG_MIAO_VERSES.find((v) => v.key === key);
  return verse?.entries.find((e) => e.star === star)?.palaces;
}

/** 某星是否在某歌诀的某地支宫 */
export function isInMiaoPalace(star: string, branch: string, key: QizhengMiaoVerse['key']): boolean {
  return getMiaoPalaces(star, key)?.includes(branch) ?? false;
}

// ════════════════════════════════════════════════════════════════════
// 星度怒表（宿度级五怒细化）—— B395 语证落表
// ════════════════════════════════════════════════════════════════════
// 语证来源：docs/gj/txt/xingxue_dacheng.txt 论怒地段（紧承「星曜怒宫歌」@6634），
// 五星度级怒逐句：
//   「金星不喜躔尾宿 荣华太过终受辱」「土星到轸不为良 害义伤廉遭法戮」
//   「岁星不欲经行女 罔法奸邪难制御」「火星度昴祸偏多 子告父愆臣反主」
//   「水星最怒奎戌度 日月相同非曰怒」
// 与宫级「星曜怒宫歌」（火烧牛角/水漂羊/土埋双女/木打宝瓶/金骑人马）层级自洽：
//   怒宿均落其怒宫内——尾在寅(金骑人马)/女在子(木打宝瓶)/昴在酉(火烧牛角)/
//   奎在戌(水漂羊)/轸在巳(土埋双女)——宫级细化宿级，双层级并列照录。
// 异文（同段前文）：「木怕玄枵金怕卯戌娄遭水被漂流土嫌巳上无飱食火到大梁尽焚灸」
//   「遭水被漂流」句疑脱主语（文本讹脱），照录不仲裁、不据此改表。
// ⚠️ 边界口径：宿度解算用 resolveMansionSystem(school)（缺省 CLASSICAL_LIMIT
//   万氐「约二十八宿度数歌」黄道 360 近似体系，与歌诀宿界有 ±0.5~2.5° 误差，
//   见 mansion_config.ts 溯源头注），边界宿归属含该近似误差——developer
//   操作化注记，诚实化标注。
// ⚠️ B395 发现→B396 已修复：CLASSICAL_LIMIT 各体系 startArc 均为「角宿距星=0°」
//   累计弧，而消费链传入标准天文黄经。B396 起 getMansionNameAt/isInXingduNu 与
//   生产 locatePalaceAndMansion 同步经 getMansionFrameOffset 移位后查表（缺省
//   J2000 锚，可选 jd 历元）；详见 mansion_config.ts 框架锚溯源头注。
// ⚠️ 状态：候选基础设施（B385 先例），**未被任何现有行为链消费**，接线须经审计。

/** 星度怒条目：星 → 怒宿（宿度级） */
export interface XingduNuEntry {
  /** 星曜名（五星；日月四余语证无度级怒条目，不臆补） */
  star: string;
  /** 怒宿名（二十八宿单字名，与 mansion_config 命名对齐） */
  mansions: string[];
  /** 宫级怒宫（星曜怒宫歌口径，与 star_conjunction STAR_FALL_PALACES 同宫） */
  palace: string;
  /** 原文锚句（无标点连排） */
  quote: string;
}

/** 论怒地段原文锚（五星度级怒连排） */
export const XINGDU_NU_ANCHOR =
  '金星不喜躔尾宿荣华太过终受辱土星到轸不为良害义伤廉遭法戮岁星不欲经行女罔法奸邪难制御火星度昴祸偏多子告父愆臣反主水星最怒奎戌度日月相同非曰怒';

/** 宫级星曜怒宫歌原文锚 */
export const XINGDU_NU_PALACE_ANCHOR =
  '星曜怒宫歌火烧牛角水漂羊土埋双女命寻常木打宝瓶须粉碎金骑人马实恓惶';

/** 异文锚（讹脱照录）：「遭水被漂流」句主语缺位（原文含 PUA 字） */
export const XINGDU_NU_VARIANT_ANCHOR =
  '木怕枵金怕卯戌娄遭水被漂流土嫌巳上无飱食火到大梁尽焚灸';

export const XINGDU_NU_ENTRIES: XingduNuEntry[] = [
  { star: '金星', mansions: ['尾'], palace: '寅', quote: '金星不喜躔尾宿荣华太过终受辱' },
  { star: '土星', mansions: ['轸'], palace: '巳', quote: '土星到轸不为良害义伤廉遭法戮' },
  { star: '木星', mansions: ['女'], palace: '子', quote: '岁星不欲经行女罔法奸邪难制御' },
  { star: '火星', mansions: ['昴'], palace: '酉', quote: '火星度昴祸偏多子告父愆臣反主' },
  { star: '水星', mansions: ['奎'], palace: '戌', quote: '水星最怒奎戌度日月相同非曰怒' },
];

/** 取星之怒宿列表（无度级怒语证的星返回 undefined） */
export function getXingduNuMansions(star: string): string[] | undefined {
  return XINGDU_NU_ENTRIES.find((e) => e.star === star)?.mansions;
}

// ════════════════════════════════════════════════════════════════════
// 五星忌宫·解神登记（B1309，命海卷二对拍；声明式登记无 check，B1303 体例）
// ════════════════════════════════════════════════════════════════════
// 语源：docs/gj/txt/minghai_quanbian_juan2.txt @5136（五星忌宫歌）/@5302（五星觧神歌，B1297 落盘）。
// 忌宫歌：「火燒牛角水漂羊，土埋雙女命尋常。朩打寶瓶須粉碎，金騎人馬實恓惶」。
// 宫名→支换算：牛角=金牛宫（大梁）=酉、羊=白羊宫（降娄）=戌、雙女=双女宫=巳、
// 寶瓶=子、人馬=寅——与星学大成怒宫表 XINGDU_NU_ENTRIES palace **逐星全一致**（B1309 对拍）。
// 解神歌：「水漂白羊喜太陽，火燒牛角月增光，木打寶瓶羅觧救，金騎人馬土爲祥。
// 土埋雙女如逢炁，反禍爲祥不必防」——解神=忌宫星受解星救援反祸为祥。
// 判定面（同宫/对照/三方）原文未明：照 B1308 红线 3/4 体例纯登记不做命中率判定。
// OCR 照录：朩=木、觧=解、𣣂=衍字（歌题后衍文）、陷=陥异体。
export interface XingyaoJieshenEntry {
  /** 忌星 */
  star: string;
  /** 忌宫宫名（黄道十二宫中名） */
  palaceName: string;
  /** 忌宫支位（与 XINGDU_NU_ENTRIES palace 同口径） */
  palaceBranch: string;
  /** 解神星曜 */
  jieshen: string;
  /** 忌宫歌锚句 */
  tabooQuote: string;
  /** 解神歌锚句 */
  jieshenQuote: string;
}

export const XINGYAO_JIESHEN_ENTRIES: XingyaoJieshenEntry[] = [
  { star: '水星', palaceName: '白羊', palaceBranch: '戌', jieshen: '日', tabooQuote: '水漂羊', jieshenQuote: '水漂白羊喜太陽' },
  { star: '火星', palaceName: '金牛', palaceBranch: '酉', jieshen: '月', tabooQuote: '火燒牛角', jieshenQuote: '火燒牛角月增光' },
  { star: '木星', palaceName: '宝瓶', palaceBranch: '子', jieshen: '罗', tabooQuote: '朩打寶瓶', jieshenQuote: '木打寶瓶羅觧救' },
  { star: '金星', palaceName: '人马', palaceBranch: '寅', jieshen: '土', tabooQuote: '金騎人馬', jieshenQuote: '金騎人馬土爲祥' },
  { star: '土星', palaceName: '双女', palaceBranch: '巳', jieshen: '炁', tabooQuote: '土埋雙女', jieshenQuote: '土埋雙女如逢炁' },
];

/** 黄经 → 宿名（指定宿度体系，缺省 CLASSICAL_LIMIT；不出表返回 undefined）。
 *  输入为标准天文黄经（春分点=0°），经 Spica 框架锚移位后查距星累计弧表（B396）；
 *  CHINESE_EQUATORIAL 为赤经累计弧——黄经先回退 J2000 历元再黄赤变换查表（B397）；
 *  jd 可选历元（岁差时变），缺省 J2000。 */
export function getMansionNameAt(lon: number, school: MansionSchool = 'CLASSICAL_LIMIT', jd?: number): string | undefined {
  // B954：框架解析统一走 resolveMansionArc（岁差移位 + CHINESE_EQUATORIAL 赤经分支合一）
  const arc = resolveMansionArc(lon, resolveMansionSystem(school), jd);
  // B953：经 matchMansion 统一缩放（非 360 总跨体系不再错宿）
  const m = matchMansion(arc, resolveMansionSystem(school));
  return m?.name;
}

/** 星黄经是否落其怒宿（宿度级怒判定操作化入口） */
export function isInXingduNu(star: string, lon: number, school: MansionSchool = 'CLASSICAL_LIMIT', jd?: number): boolean {
  const mansions = getXingduNuMansions(star);
  if (!mansions) return false;
  const m = getMansionNameAt(lon, school, jd);
  return m !== undefined && mansions.includes(m);
}

// ══════════════════════════════════════════════════════════════════
// 七政旺宫星度表（度级旺度）—— B1292 语证落表（《命海全编》卷一）
// ══════════════════════════════════════════════════════════════════
// 语证来源：docs/gj/txt/minghai_quanbian_juan1_xingzong_qili.txt（识典 HY1442
// 卷之首，万历辛亥积善堂刊本），「七政旺宫星度歌」全段：
//   「日據白羊十九間，月入金牛第三度，土在天秤二十一，火居磨蝎四典七，
//    水居女土三五中。金占雙魚必當室，不離七典十三前，據此求之始爲的。
//    木經巨蟹初入鬼，此生所㪉多如意。但於旺處逢一星，斷然莫作常人視。
//    星辰宫爲樂鄉，我生之宫爲旺度，福與禍兮堪審詳。」
// 与 B395 宿度级怒表对称：宫级（QIZHENG_MIAO_VERSES 五歌）之上的
// **度级旺度**新维度。现有引擎此前无度级旺度（仅有度级怒 XINGDU_NU_*）。
// ⚠️ 单源标注：《命海全编》为唯一已知明文源（霄鉴/大成/张果无逐度旺列），
//   source 固定 'minghai' 不标 dual；OCR 讹字「典」=「與」照录。
// ⚠️ 状态：候选基础设施（B385/B395 先例），**未被任何现有行为链消费**，
//   接线须经审计。

/** 度级旺度原文锚（OCR 原样，讹字「典」「㪉」照录） */
export const MINGHAI_WANGDU_ANCHOR =
  '日據白羊十九間月入金牛第三度土在天秤二十一火居磨蝎四典七水居女土三五中金占雙魚必當室不離七典十三前據此求之始爲的木經巨蟹初入鬼此生所㪉多如意但於旺處逢一星斷然莫作常人視';

/** 度级旺度条目 */
export interface MinghaiWangduEntry {
  /** 星曜名（七政；四余歌无逐度旺列，不臆补） */
  star: string;
  /** 地支宫（戌=白羊/酉=金牛/辰=天秤/丑=磨蝎/巳=女土/亥=双鱼/未=巨蟹） */
  palace: string;
  /** 旺度点（宫内整数度）或旺度段 [from, to)（宫内弧 0-30） */
  degrees: number[];
  /** 度值语义：points=离散旺度点；range=闭开区间 [from, to) */
  kind: 'points' | 'range';
  /** 原文锚句（无标点连排） */
  quote: string;
  /** 语义注记 */
  note?: string;
}

export const MINGHAI_WANGDU_ENTRIES: MinghaiWangduEntry[] = [
  { star: '太阳', palace: '戌', degrees: [19], kind: 'points', quote: '日據白羊十九間', note: '「間」语义存疑（度间段/度点），取 19 度点，无容差依据不设容差' },
  { star: '太阴', palace: '酉', degrees: [3], kind: 'points', quote: '月入金牛第三度' },
  { star: '土星', palace: '辰', degrees: [21], kind: 'points', quote: '土在天秤二十一' },
  { star: '火星', palace: '丑', degrees: [4, 7], kind: 'points', quote: '火居磨蝎四典七', note: '「典」=「與」讹：四與七两旺度点' },
  { star: '水星', palace: '巳', degrees: [3, 5], kind: 'points', quote: '水居女土三五中', note: '三五=3、5 两点（或 3-5 段，语义不可仲裁，取两点照录）' },
  { star: '金星', palace: '亥', degrees: [7, 13], kind: 'range', quote: '金占雙魚必當室不離七典十三前', note: '「不離七與十三前」=7 至 13 度前→段 [7,13)；「典」=「與」讹照录' },
  { star: '木星', palace: '未', degrees: [0, 1], kind: 'range', quote: '木經巨蟹初入鬼', note: '「初入鬼」=未宫初度（鬼宿起点），取段 [0,1)' },
];

/** 某星在某宫某宫内度是否落度级旺度（B1292 操作化入口）。
 *  degInPalace = 宫内弧 0-30（与生产 locatePalaceAndMansion 宫内残弧同口径）；
 *  points 条目按最近整数度匹配；range 条目按 [from, to) 闭开区间；
 *  无度级旺度语证的星返回 false。 */
export function isMinghaiWangDegree(star: string, branch: string, degInPalace: number): boolean {
  const e = MINGHAI_WANGDU_ENTRIES.find((x) => x.star === star && x.palace === branch);
  if (!e) return false;
  if (e.kind === 'range') {
    return degInPalace >= e.degrees[0] && degInPalace < e.degrees[1];
  }
  return e.degrees.includes(Math.round(degInPalace));
}

/** B1315：命海卷二「二星喬廟歌」火土喬庙宿位表（纯声明登记，未接线评分）。
 *  语源：docs/gj/txt/minghai_quanbian_juan2.txt @5358（B1297 落盘）：
 *  「晝火參、軫及箕、壁，無咎乃大吉；夜土角、斗及井、奎，降福亦如之。
 *  火逢水廟俱宜利，剛柔得相濟。土德如居木度中，晦滯乃䟱通。」
 *  宫支映射与 B1310 度主表同源（参=申/軫=巳/箕=寅/壁=亥/角=辰/斗=丑/井=未/奎=戌）。
 *  判定面（命限逢此限）为行限/命宫语证，接线候选（B1243 体例：无 TP 例不接行为链）。 */
export interface MinghaiQiaomiaoEntry {
  star: '火星' | '土星';
  dayNight: '昼' | '夜';
  /** 四宿名（OCR 照录据卷二原文） */
  mansions: string[];
  /** 对应宫支 */
  branches: string[];
  quote: string;
  note: string;
}

export const MINGHAI_QIAOMIAO_ENTRIES: MinghaiQiaomiaoEntry[] = [
  {
    star: '火星', dayNight: '昼',
    mansions: ['参', '轸', '箕', '壁'],
    branches: ['申', '巳', '寅', '亥'],
    quote: '晝火參、軫及箕、壁，無咎乃大吉',
    note: '昼生火在四宿为喬庙（物有相反乃相成）；火逢水庙俱宜利，刚柔相济；贵命逢此限台省给谏，常人富贵康宁。',
  },
  {
    star: '土星', dayNight: '夜',
    mansions: ['角', '斗', '井', '奎'],
    branches: ['辰', '丑', '未', '戌'],
    quote: '夜土角、斗及井、奎，降福亦如之',
    note: '夜生土在四宿为喬庙；土德居木度中晦滞乃䟱通（䟱=疏，OCR 照录）。',
  },
];

/** B2189：度级旺度注记接线（B1292 候选设施 → 行为链消费）。
 *  语证：「但於旺處逢一星，斷然莫作常人視」（MINGHAI_WANGDU_ANCHOR）。
 *  判定：七政逐星 isMinghaiWangDegree(star, 宫支, 宫内弧)——宫内弧由
 *  longitude 与宫支起点（支序×30）推得，与生产 locatePalaceAndMansion 同口径。
 *  注记级不评分（B2181/B2185 体例）。 */
export interface MinghaiWangduNote {
  star: string;
  palace: string;
  degInPalace: number;
  quote: string;
  verdict: string;
}

const WANGDU_ZHI_ORDER = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const WANGDU_STARS = ['太阳', '太阴', '土星', '火星', '水星', '金星', '木星'];

export function assessMinghaiWangdu(
  chart: { stars: Record<string, { name?: string; longitude?: number; palaceName?: string }> },
): MinghaiWangduNote[] {
  const notes: MinghaiWangduNote[] = [];
  for (const key of Object.keys(chart.stars)) {
    const sp = chart.stars[key];
    const name = sp?.name ?? key;
    if (!WANGDU_STARS.includes(name)) continue;
    const lon = sp.longitude;
    const palace = sp.palaceName ?? '';
    if (typeof lon !== 'number' || !WANGDU_ZHI_ORDER.includes(palace)) continue;
    const degInPalace = (lon - WANGDU_ZHI_ORDER.indexOf(palace) * 30 + 720) % 30;
    if (isMinghaiWangDegree(name, palace, degInPalace)) {
      const e = MINGHAI_WANGDU_ENTRIES.find((x) => x.star === name && x.palace === palace)!;
      notes.push({
        star: name,
        palace,
        degInPalace: Number(degInPalace.toFixed(1)),
        quote: e.quote,
        verdict: `${name}居${palace}宫度级旺度（宫内${degInPalace.toFixed(1)}度）——旺处逢一星，断然莫作常人视`,
      });
    }
  }
  return notes;
}

/** B2191：二星喬庙宿位注记接线（B1315 候选设施 → 行为链消费，同 B2189 模式）。
 *  语证：「晝火參、軫及箕、壁，無咎乃大吉；夜土角、斗及井、奎，降福亦如之」。
 *  判定：昼生火星 / 夜生土星，mansionName 落 MINGHAI_QIAOMIAO_ENTRIES 四宿→喬庙注记。
 *  注记级不评分（B2181/B2185/B2189 体例）。 */
export interface MinghaiQiaomiaoNote {
  star: '火星' | '土星';
  dayNight: '昼' | '夜';
  mansion: string;
  quote: string;
  verdict: string;
}

export function assessMinghaiQiaomiao(
  chart: {
    stars: Record<string, { name?: string; mansionName?: string }>;
    isDaytime: boolean;
  },
): MinghaiQiaomiaoNote[] {
  const notes: MinghaiQiaomiaoNote[] = [];
  const dayNight: '昼' | '夜' = chart.isDaytime ? '昼' : '夜';
  const target = dayNight === '昼' ? '火星' : '土星';
  for (const key of Object.keys(chart.stars)) {
    const sp = chart.stars[key];
    const name = sp?.name ?? key;
    if (name !== target) continue;
    const mansion = sp.mansionName ?? '';
    const e = MINGHAI_QIAOMIAO_ENTRIES.find((x) => x.star === target && x.mansions.includes(mansion));
    if (e) {
      notes.push({
        star: target,
        dayNight,
        mansion,
        quote: e.quote,
        verdict: dayNight === '昼'
          ? `昼生${target}在${mansion}宿为喬庙——無咎乃大吉；火逢水庙俱宜利，刚柔得相济`
          : `夜生${target}在${mansion}宿为喬庙——降福亦如之`,
      });
    }
  }
  return notes;
}
