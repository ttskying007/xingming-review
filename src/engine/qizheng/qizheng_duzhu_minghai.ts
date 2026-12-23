/**
 * B1310 命海卷二「二十八宿所属宫度诗」度主登记（纯标注不评分）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan2.txt @5508 起（識典古籍 HY1442，B1297 落盘）
 * 「○二十八宿所屬宫度詩」全诗 + 卷内附注「二十八宿度主定人命當論宫，當論度，
 * 又以月令推論」。
 *
 * 处置（红线 3/4 诚实化）：
 * - 命海度主体系含**季节/昼夜/弦望变通**（月令推论），与 B1298 归档的琴堂度主
 *   15 宿异读为不同派别源——本表照录登记不混装、不评分、不入行为链。
 * - 歧义处照录存疑：①「𫝕戌丑未月作土」句位（承氐段抑属房段）OCR 混排存疑；
 *   ②翼宿原文「水爲主宰」与传统「翼火蛇」异读，照录不仲裁。
 * - OCR 讹字照录：㸔=看、𫝕=辰、嘍=娄、畫=昼、𧣇=?、典=与、𭒡=忌、𤍻=嫌。
 */

export interface MinghaiDuzhuEntry {
  /** 宿名（单字） */
  mansion: string;
  /** 所属宫支（十二辰） */
  branch: string;
  /** 度主五行基态（太阴/太阳以月/日记） */
  element: string;
  /** 变通注记（季节/昼夜/度界；原文照录归纳） */
  variant?: string;
  /** 原文锚句（照录节选） */
  quote: string;
}

export const MINGHAI_DUZHU_VERSE_TITLE = '○二十八宿所屬宫度詩';

export const MINGHAI_DUZHU_VERSE_TAIL =
  '二十八宿度主定人命當論宫，當論度，又以月令推論';

export const MINGHAI_DUZHU_TABLE: MinghaiDuzhuEntry[] = [
  { mansion: '角', branch: '辰', element: '木', variant: '春则木兮秋则金', quote: '角木之度本居辰，春則木兮秋則金' },
  { mansion: '亢', branch: '辰', element: '金', variant: '四季元来受气全', quote: '從來亢宿屬金垣，四季元來受氣全' },
  { mansion: '氐', branch: '卯', element: '土', variant: '四季作土看；夏令火相兼', quote: '四季氏宫作土㸔，餘時只把火相參。夏令只把火相兼' },
  { mansion: '房', branch: '卯', element: '火', variant: '「𫝕戌丑未月作土」句位承氐抑属房 OCR 混排存疑照录', quote: '房日元是火宫神，最嫌水孛損其身' },
  { mansion: '心', branch: '卯', element: '火', variant: '昼火；夜间是月；火之余上弦下弦倚月推', quote: '心度元來屬卯宫，晝生亦與火相同。夜間是月君須記' },
  { mansion: '尾', branch: '寅', element: '火', variant: '四度入寅作木推', quote: '尾四度兮皆屬火，入到寅宫作木推' },
  { mansion: '箕', branch: '寅', element: '木', variant: '初度木、余度水', quote: '箕初是木餘是水' },
  { mansion: '斗', branch: '丑', element: '木', variant: '丑宫木土两相关；春生作木看；斗四至十春木推余时作土', quote: '斗四寅兮是真木，丑宫木土兩相關。惟有春生作木㞋' },
  { mansion: '牛', branch: '丑', element: '土', variant: '躔丑变土', quote: '牛星原不是真星，躔在丑宫變土星' },
  { mansion: '女', branch: '子', element: '土', quote: '從來女度皆言土，升殿歸垣喜北方' },
  { mansion: '虚', branch: '子', element: '土', quote: '虚躔是土報君知' },
  { mansion: '危', branch: '子', element: '土', variant: '十二度后太阴；四季昼土夜月', quote: '危度土一般，十二度後太陰看' },
  { mansion: '室', branch: '亥', element: '木', variant: '十八度皆属木；土星亦合能为福', quote: '室十八度皆屬木，土星亦合能爲福' },
  { mansion: '壁', branch: '亥', element: '水', quote: '此曜必是壁水偷' },
  { mansion: '奎', branch: '戌', element: '木', variant: '亥宫直木；戌宫木火两相寻；纵遇春生为木论', quote: '奎二亥宫直木星，戌宫木火兩相尋' },
  { mansion: '娄', branch: '戌', element: '土', quote: '嘍宫戌土正宫神（嘍=娄 OCR）' },
  { mansion: '胃', branch: '戌', element: '土', variant: '酉宫金土分明；秋旺余时看金', quote: '胃四度兮皆屬土，酉宫金土亦分明' },
  { mansion: '昴', branch: '酉', element: '金', quote: '昴爲金宿奠胡傳' },
  { mansion: '毕', branch: '酉', element: '金', variant: '酉昼金；夜月', quote: '畢六度兮酉畫金，夜月不類同申宫' },
  { mansion: '觜', branch: '申', element: '水', variant: '宫中是水火无晶；只把水为主', quote: '觜半度兮位在申，宫中是水火無晶。祝君只把水爲主' },
  { mansion: '参', branch: '申', element: '水', variant: '参躔是水在阴阳（昼夜两读存疑）', quote: '參躔是水在陰陽' },
  { mansion: '井', branch: '未', element: '木', variant: '九度属木；春看木夜看月；昼生合从木用，余时以太阴为主（原注照录）', quote: '井九度兮皆屬木，未宫木月最難明。春㸔木兮夜看月' },
  { mansion: '鬼', branch: '未', element: '月', quote: '鬼宿元來屬太陰，不分畫夜明' },
  { mansion: '柳', branch: '午', element: '土', variant: '分躔午未两宫土论；午宫嫌木炁、未宫半言凶', quote: '柳度分躔午未宫，兩宫土論總相同' },
  { mansion: '星', branch: '午', element: '日', quote: '星日馬宫君正殿，不分晝夜屬陽精' },
  { mansion: '张', branch: '午', element: '月', variant: '昼阳夜月两般专', quote: '張月鹿兮居午垣，晝陽夜月兩般専' },
  { mansion: '翼', branch: '巳', element: '火', variant: '命海原文「水爲主宰」与传统翼火蛇异读，照录不仲裁', quote: '双女垣中圍火蛇，水爲主宰是君家' },
  { mansion: '轸', branch: '巳', element: '水', variant: '分躔巳与辰，二星皆是水之精', quote: '軫宿分躔巳典𫝕，二星皆是水之精（典=与 OCR）' },
];

/** 取宿之命海度主条目（无返回 undefined） */
export function getMinghaiDuzhu(mansion: string): MinghaiDuzhuEntry | undefined {
  return MINGHAI_DUZHU_TABLE.find((e) => e.mansion === mansion);
}
