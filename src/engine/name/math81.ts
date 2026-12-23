/**
 * 81数理吉凶表
 *
 * 五格剖象法核心数理表，1-81每个数对应特定的吉凶含义。
 * 数字尾数对应五行：1/2属木，3/4属火，5/6属土，7/8属金，9/0属水
 */

export type LuckLevel = 'great_luck' | 'luck' | 'half' | 'bad' | 'great_bad';

export interface Math81Entry {
  number: number;
  name: string; // 如"太极之数"
  luck: LuckLevel;
  element: string; // 五行属性
  meaning: string; // 详细含义
  keywords: string[];
}

export const LUCK_LABELS: Record<LuckLevel, string> = {
  great_luck: '大吉',
  luck: '吉',
  half: '半吉半凶',
  bad: '凶',
  great_bad: '大凶',
};

export const LUCK_COLORS: Record<LuckLevel, string> = {
  great_luck: '#51cf66',
  luck: '#82c91e',
  half: '#ffd43b',
  bad: '#ff922b',
  great_bad: '#ff6b6b',
};

export const MATH_81: Math81Entry[] = [
  { number: 1, name: '太极之数', luck: 'great_luck', element: '木', meaning: '万物开泰，生发之始。此数为最大吉数，主福寿圆满、繁荣至极。', keywords: ['开泰', '福寿', '繁荣'] },
  { number: 2, name: '两仪之数', luck: 'bad', element: '木', meaning: '分离之象，阴阳未分。主根基不固、动摇不安、内心孤独。', keywords: ['分离', '动摇', '孤独'] },
  { number: 3, name: '三才之数', luck: 'great_luck', element: '火', meaning: '天地人三才鼎立，福禄寿俱全。主进取发达、名利双收。', keywords: ['三才', '进取', '名利'] },
  { number: 4, name: '四象之数', luck: 'bad', element: '火', meaning: '破败凶象，万事休止。主衰败凋零、辛苦劳碌、百事难成。', keywords: ['破败', '衰败', '辛劳'] },
  { number: 5, name: '五行之数', luck: 'great_luck', element: '土', meaning: '五行俱全，福禄长寿。主富贵双全、家道兴旺、名利成就。', keywords: ['五行', '富贵', '长寿'] },
  { number: 6, name: '六爻之数', luck: 'great_luck', element: '土', meaning: '六爻通泰，德泽四方。主安稳余庆、天赐之福、贵人扶持。', keywords: ['安稳', '余庆', '贵人'] },
  { number: 7, name: '七政之数', luck: 'luck', element: '金', meaning: '七政枢机，精悍威武。主刚毅果断、权威显赫、突破万难。', keywords: ['刚毅', '权威', '突破'] },
  { number: 8, name: '八卦之数', luck: 'luck', element: '金', meaning: '八卦相荡，意志坚刚。主勤勉发达、顽铁成器、意志坚定。', keywords: ['勤勉', '坚刚', '成器'] },
  { number: 9, name: '大成之数', luck: 'bad', element: '水', meaning: '破舟进海，穷困之象。主多灾多难、吉凶并行、有才无命。', keywords: ['破舟', '穷困', '灾难'] },
  { number: 10, name: '零暗之数', luck: 'bad', element: '水', meaning: '万事终局，暗淡无光。主辛惨暗淡、多愁不幸、劳碌无常。', keywords: ['暗淡', '辛惨', '不幸'] },
  { number: 11, name: '旱苗逢雨', luck: 'great_luck', element: '木', meaning: '万物更新，调顺发达。主稳健暗达、博得名利、富贵荣华。', keywords: ['更新', '调顺', '荣华'] },
  { number: 12, name: '掘井无泉', luck: 'bad', element: '木', meaning: '薄弱无力，孤立无援。主意志薄弱、难成大事、孤独寂寞。', keywords: ['薄弱', '孤立', '难成'] },
  { number: 13, name: '春日牡丹', luck: 'great_luck', element: '火', meaning: '才艺智谋，智力超群。主智能超群、博得名利、一生大吉。', keywords: ['才艺', '智谋', '大吉'] },
  { number: 14, name: '破兆浮沉', luck: 'bad', element: '火', meaning: '破家破业，骨肉分离。主孤独遭难、谋事难成、家庭缘薄。', keywords: ['破家', '分离', '遭难'] },
  { number: 15, name: '福寿双全', luck: 'great_luck', element: '土', meaning: '福寿圆满，立业兴家。主福寿圆满、富贵荣誉、博得名利。', keywords: ['福寿', '立业', '富贵'] },
  { number: 16, name: '厚重载德', luck: 'great_luck', element: '土', meaning: '贵人相助，财帛丰厚。主首领之数、财源广进、大业成就。', keywords: ['贵人', '财富', '大业'] },
  { number: 17, name: '刚柔相济', luck: 'luck', element: '金', meaning: '突破万难，刚柔相济。主权威刚强、意志坚定、可成大业。', keywords: ['突破', '刚强', '意志'] },
  { number: 18, name: '铁镜重磨', luck: 'great_luck', element: '金', meaning: '有志竟成，内外有智。主有志竟成、博得名利、可成大业。', keywords: ['有志竟成', '智谋', '名利'] },
  { number: 19, name: '多难风涛', luck: 'bad', element: '水', meaning: '风云蔽日，辛苦重重。主病弱遭难、妻离子散、困苦不安。', keywords: ['多难', '辛苦', '困苦'] },
  { number: 20, name: '屋下藏金', luck: 'bad', element: '水', meaning: '破舟入海，穷困之象。主破灭衰亡、困苦不安、家破人亡。', keywords: ['破灭', '穷困', '家破'] },
  { number: 21, name: '明月光照', luck: 'great_luck', element: '木', meaning: '光风霁月，万物确立。主独立权威、首领之数、博得名利。', keywords: ['明月', '权威', '首领'] },
  { number: 22, name: '秋草逢霜', luck: 'great_bad', element: '木', meaning: '百事不如，愁眉不展。主秋草逢霜、怀才不遇、忧愁不断。', keywords: ['秋草', '不如', '忧愁'] },
  { number: 23, name: '壮丽果敢', luck: 'great_luck', element: '火', meaning: '旭日东升，壮丽壮观。主旭日东升、壮丽果敢、气势旺盛。', keywords: ['旭日', '壮丽', '气势'] },
  { number: 24, name: '金钱丰盈', luck: 'great_luck', element: '火', meaning: '金钱盈门，丰财破兆。主金钱丰盈、白手起家、财源广进。', keywords: ['金钱', '丰盈', '广进'] },
  { number: 25, name: '荣俊通泰', luck: 'great_luck', element: '土', meaning: '资性英敏，才能奇特。主资性英敏、性格孤傲、可成大业。', keywords: ['英敏', '才能', '大业'] },
  { number: 26, name: '变怪奇伟', luck: 'half', element: '土', meaning: '变怪奇伟，波澜万丈。主波澜起伏、英雄气概、吉凶并存。', keywords: ['变怪', '波澜', '英雄'] },
  { number: 27, name: '欲望太强', luck: 'half', element: '金', meaning: '欲望太强，徒劳无功。主自信心强、欲望太强、多遭非难。', keywords: ['欲望', '徒劳', '非难'] },
  { number: 28, name: '家亲缘薄', luck: 'bad', element: '金', meaning: '离群孤雁，遭难之数。主家亲缘薄、分离孤独、百事难成。', keywords: ['孤雁', '缘薄', '遭难'] },
  { number: 29, name: '泉舟顺展', luck: 'great_luck', element: '水', meaning: '智谋优秀，财力归望。主智谋优秀、财力归望、可成大业。', keywords: ['智谋', '财力', '大业'] },
  { number: 30, name: '浮沉不定', luck: 'half', element: '水', meaning: '浮沉不定，善恶难分。主浮沉不定、吉凶参半、须靠自己。', keywords: ['浮沉', '参半', '靠自己'] },
  { number: 31, name: '春日花开', luck: 'great_luck', element: '木', meaning: '智勇得志，心想事成。主春日花开、智勇得志、可成大业。', keywords: ['春日', '智勇', '得志'] },
  { number: 32, name: '宝马金鞍', luck: 'luck', element: '木', meaning: '侥幸多望，万一达成。主侥幸多望、万一达成、贵人之力。', keywords: ['侥幸', '多望', '贵人'] },
  { number: 33, name: '旭日升天', luck: 'great_luck', element: '火', meaning: '旭日升天，鸾凤相会。主旭日升天、权威旺盛、名闻天下。', keywords: ['旭日', '权威', '名闻'] },
  { number: 34, name: '破家破业', luck: 'great_bad', element: '火', meaning: '破家破业，百事不成。主破家破业、辛苦劳碌、多灾多难。', keywords: ['破家', '劳碌', '灾难'] },
  { number: 35, name: '高楼望月', luck: 'luck', element: '土', meaning: '温和平静，优雅发展。主温和平静、优雅发展、退守则安。', keywords: ['温和', '平静', '退守'] },
  { number: 36, name: '波澜万丈', luck: 'bad', element: '土', meaning: '波澜万丈，浮沉不定。主波澜万丈、浮沉不定、辛苦重来。', keywords: ['波澜', '浮沉', '辛苦'] },
  { number: 37, name: '猛虎出林', luck: 'great_luck', element: '金', meaning: '权威显达，猛虎出林。主权威显达、猛虎出林、可成大业。', keywords: ['权威', '猛虎', '大业'] },
  { number: 38, name: '磨铁成针', luck: 'half', element: '金', meaning: '磨铁成针，技艺成功。主磨铁成针、技艺成功、缺乏魄力。', keywords: ['磨铁', '技艺', '缺魄力'] },
  { number: 39, name: '富贵繁荣', luck: 'great_luck', element: '水', meaning: '富贵繁荣，拨云见日。主富贵繁荣、拨云见日、可成大业。', keywords: ['富贵', '繁荣', '拨云'] },
  { number: 40, name: '退安享福', luck: 'half', element: '水', meaning: '退安享福，退守则安。主退安享福、退守则安、进则失败。', keywords: ['退安', '享福', '退守'] },
  { number: 41, name: '德泽四方', luck: 'great_luck', element: '木', meaning: '纯阳独秀，德泽四方。主纯阳独秀、德泽四方、博得名利。', keywords: ['纯阳', '德泽', '名利'] },
  { number: 42, name: '寒蝉在柳', luck: 'bad', element: '木', meaning: '十项全能，意志薄弱。主十项全能、意志薄弱、博识乏力。', keywords: ['十项', '薄弱', '乏力'] },
  { number: 43, name: '散财破产', luck: 'bad', element: '火', meaning: '散财破产，诸事不顺。主散财破产、诸事不顺、辛苦劳碌。', keywords: ['散财', '破产', '不顺'] },
  { number: 44, name: '烦闷懊悔', luck: 'great_bad', element: '火', meaning: '烦闷懊悔，遭难之数。主烦闷懊悔、遭难破财、诸事不顺。', keywords: ['烦闷', '懊悔', '遭难'] },
  { number: 45, name: '顺风扬帆', luck: 'great_luck', element: '土', meaning: '顺风扬帆，新生泰然。主顺风扬帆、新生泰然、可成大业。', keywords: ['顺风', '扬帆', '大业'] },
  { number: 46, name: '浪里淘金', luck: 'bad', element: '土', meaning: '浪里淘金，载宝沉舟。主浪里淘金、载宝沉舟、须防破败。', keywords: ['淘金', '沉舟', '破败'] },
  { number: 47, name: '点铁成金', luck: 'great_luck', element: '金', meaning: '点铁成金，开花结果。主点铁成金、开花结果、大业成就。', keywords: ['点铁', '成金', '大业'] },
  { number: 48, name: '青松立鹤', luck: 'great_luck', element: '金', meaning: '青松立鹤，德智兼备。主青松立鹤、德智兼备、可成大业。', keywords: ['青松', '立鹤', '德智'] },
  { number: 49, name: '吉凶难分', luck: 'bad', element: '水', meaning: '吉凶难分，不断辛劳。主吉凶难分、不断辛劳、好景不长。', keywords: ['难分', '辛劳', '不长'] },
  { number: 50, name: '小舟入海', luck: 'bad', element: '水', meaning: '小舟入海，成败难分。主小舟入海、成败难分、须防破败。', keywords: ['小舟', '入海', '破败'] },
  { number: 51, name: '一盛一衰', luck: 'half', element: '木', meaning: '一盛一衰，浮沉不常。主一盛一衰、浮沉不常、自重自爱。', keywords: ['盛衰', '浮沉', '自重'] },
  { number: 52, name: '眼望银河', luck: 'great_luck', element: '木', meaning: '眼望银河，卓识达智。主眼望银河、卓识达智、可成大业。', keywords: ['银河', '卓识', '大业'] },
  { number: 53, name: '忧愁困苦', luck: 'bad', element: '火', meaning: '忧愁困苦，内心忧愁。主忧愁困苦、内心忧愁、进退维谷。', keywords: ['忧愁', '困苦', '维谷'] },
  { number: 54, name: '多难失败', luck: 'great_bad', element: '火', meaning: '多难失败，难以成功。主多难失败、难以成功、辛苦惨淡。', keywords: ['多难', '失败', '惨淡'] },
  { number: 55, name: '外美内苦', luck: 'bad', element: '土', meaning: '外美内苦，和顺失意。主外美内苦、和顺失意、家庭不睦。', keywords: ['外美', '内苦', '不睦'] },
  { number: 56, name: '历尽艰辛', luck: 'great_bad', element: '土', meaning: '历尽艰辛，浪费心力。主历尽艰辛、浪费心力、难成大业。', keywords: ['艰辛', '浪费', '难成'] },
  { number: 57, name: '寒雪青松', luck: 'great_luck', element: '金', meaning: '寒雪青松，努力向上。主寒雪青松、努力向上、大业成就。', keywords: ['寒雪', '青松', '向上'] },
  { number: 58, name: '晚行遇灯', luck: 'luck', element: '金', meaning: '晚行遇灯，浮沉多端。主晚行遇灯、先苦后甘、晚景大吉。', keywords: ['晚行', '遇灯', '晚吉'] },
  { number: 59, name: '寒鸦悲啭', luck: 'bad', element: '水', meaning: '寒鸦悲啭，意味寂寞。主寒鸦悲啭、意味寂寞、意志薄弱。', keywords: ['寒鸦', '悲啭', '寂寞'] },
  { number: 60, name: '无谋之人', luck: 'bad', element: '水', meaning: '无谋之人，遇事犹疑。主无谋之人、遇事犹疑、难成大事。', keywords: ['无谋', '犹疑', '难成'] },
  { number: 61, name: '名利双收', luck: 'great_luck', element: '木', meaning: '名利双收，荣华富贵。主名利双收、荣华富贵、可成大业。', keywords: ['名利', '荣华', '大业'] },
  { number: 62, name: '衰败孤独', luck: 'bad', element: '木', meaning: '衰败孤独，内外不和。主衰败孤独、内外不和、根基不固。', keywords: ['衰败', '孤独', '不和'] },
  { number: 63, name: '舟归平海', luck: 'great_luck', element: '火', meaning: '舟归平海，富贵荣华。主舟归平海、富贵荣华、身心安泰。', keywords: ['归海', '富贵', '安泰'] },
  { number: 64, name: '骨肉分离', luck: 'great_bad', element: '火', meaning: '骨肉分离，孤独遭难。主骨肉分离、孤独遭难、百事不成。', keywords: ['分离', '孤独', '不成'] },
  { number: 65, name: '富贵至极', luck: 'great_luck', element: '土', meaning: '富贵至极，大业成就。主富贵至极、大业成就、家道兴旺。', keywords: ['富贵', '大业', '兴旺'] },
  { number: 66, name: '暗淡滞塞', luck: 'bad', element: '土', meaning: '暗淡滞塞，黑暗暗冥。主暗淡滞塞、黑暗暗冥、辛苦不绝。', keywords: ['暗淡', '滞塞', '辛苦'] },
  { number: 67, name: '通达畅利', luck: 'great_luck', element: '金', meaning: '通达畅利，天赋吉运。主通达畅利、天赋吉运、大业成就。', keywords: ['通达', '天赋', '大业'] },
  { number: 68, name: '兴家立业', luck: 'great_luck', element: '金', meaning: '兴家立业，家道兴旺。主兴家立业、家道兴旺、富贵双全。', keywords: ['兴家', '立业', '富贵'] },
  { number: 69, name: '非业非运', luck: 'great_bad', element: '水', meaning: '非业非运，穷途末路。主非业非运、穷途末路、难以翻身。', keywords: ['非业', '穷途', '难翻'] },
  { number: 70, name: '凄惨愁眉', luck: 'great_bad', element: '水', meaning: '凄惨愁眉，家运衰退。主凄惨愁眉、家运衰退、凄惨不幸。', keywords: ['凄惨', '愁眉', '衰退'] },
  { number: 71, name: '劳神费力', luck: 'half', element: '木', meaning: '劳神费力，缺乏忍耐。主劳神费力、缺乏忍耐、意志薄弱。', keywords: ['劳神', '费力', '薄弱'] },
  { number: 72, name: '利不及费', luck: 'bad', element: '木', meaning: '利不及费，辛苦惨淡。主利不及费、辛苦惨淡、坐吃山空。', keywords: ['不及', '惨淡', '山空'] },
  { number: 73, name: '志高力微', luck: 'half', element: '火', meaning: '志高力微，才力不济。主志高力微、才力不济、难以成功。', keywords: ['志高', '力微', '难成'] },
  { number: 74, name: '残菊逢霜', luck: 'bad', element: '火', meaning: '残菊逢霜，孤独遭难。主残菊逢霜、孤独遭难、家庭缘薄。', keywords: ['残菊', '逢霜', '缘薄'] },
  { number: 75, name: '退守可安', luck: 'half', element: '土', meaning: '退守可安，进攻则败。主退守可安、进攻则败、宜静不宜动。', keywords: ['退守', '可安', '宜静'] },
  { number: 76, name: '倾覆离散', luck: 'great_bad', element: '土', meaning: '倾覆离散，妻离子散。主倾覆离散、妻离子散、家破人亡。', keywords: ['倾覆', '离散', '家破'] },
  { number: 77, name: '先苦后甘', luck: 'half', element: '金', meaning: '先苦后甘，不劳而获。主先苦后甘、不劳而获、晚年享福。', keywords: ['先苦', '后甘', '晚福'] },
  { number: 78, name: '晚景凄凉', luck: 'bad', element: '金', meaning: '晚景凄凉，晚景孤苦。主晚景凄凉、晚景孤苦、老来无依。', keywords: ['晚景', '凄凉', '无依'] },
  { number: 79, name: '挽回乏力', luck: 'bad', element: '水', meaning: '挽回乏力，辛苦劳碌。主挽回乏力、辛苦劳碌、身心疲惫。', keywords: ['挽回', '乏力', '疲惫'] },
  { number: 80, name: '最凶之数', luck: 'great_bad', element: '水', meaning: '最凶之数，辛苦惨淡。主最凶之数、辛苦惨淡、灾祸不断。', keywords: ['最凶', '惨淡', '灾祸'] },
  { number: 81, name: '万物回春', luck: 'great_luck', element: '木', meaning: '万物回春，恢复泰来。主万物回春、恢复泰来、最尊贵数。', keywords: ['回春', '恢复', '尊贵'] },
];

/**
 * 获取数理表项
 * 如果数大于81，取模81 (80数→80, 81→81, 82→1, 83→2...)
 */
export function getMath81Entry(num: number): Math81Entry {
  /**
   * B5085 —— **越界 / 非整数输入不再“给一个吉凶结论”**。
   *
   * 旧写 `if (num <= 0) return MATH_81[0]` —— 而 `MATH_81[0]` 是「**1 · 太极之数 · 大吉**」：
   * **非法输入反而拿到整张表里最好的数理**（B3921「越界输入反而占便宜」同族）；
   * 而非整数 / `NaN` 时 `MATH_81[idx-1]` 是 `undefined`，返回类型却写 `Math81Entry`（**类型在撒谎**）。
   *
   * 现口径：**输入非法 ⇒ 响亮失败**（不降级成某个吉凶结论）。
   * 本支**当前不可达** —— 唯一生产者 `toMathNumber()` 已归一化到 1–81 整数（`b5085` 锁里证明）；
   * 保留 throw 是为了“哪天有人绕过 `toMathNumber` 直接传原始笔画”时能立刻看见。
   */
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error(`[name] 数理输入非法：${num}（应为 1–81 的整数；请先用 toMathNumber 归一化）`);
  }
  const idx = num > 81 ? (num % 81) || 81 : num;
  const entry = MATH_81[idx - 1];
  if (!entry) throw new Error(`[name] 数理表缺项：${num}（81 数理表不完整）`);
  return entry;
}

/**
 * 数理尾数对应的五行
 * 1/2属木，3/4属火，5/6属土，7/8属金，9/0属水
 */
export function getNumberElement(num: number): string {
  /**
   * B5089 —— **非法输入不许落成「水」**。
   * 旧写法 `const lastDigit = num % 10;` 对 `-3` 得 `-3`、对 `NaN` 得 `NaN`、对 `3.5` 得 `3.5`，
   * 五个分支全不命中 ⇒ 落到最后的 `return '水'`。而「水」是一个**具体五行**，
   * 会继续参与三才/五行生克判定（B5082/B5085/B5086/B5087 同一弧线的第 5 个入口）。
   * 现：非有限/非整数 ⇒ 返回空串（未判定）；负数先取正模（`-3` 的尾数语义本就无定义，一律不判）。
   */
  if (!Number.isFinite(num) || !Number.isInteger(num)) return '';
  if (num < 0) return '';
  const lastDigit = num % 10;
  if (lastDigit === 1 || lastDigit === 2) return '木';
  if (lastDigit === 3 || lastDigit === 4) return '火';
  if (lastDigit === 5 || lastDigit === 6) return '土';
  if (lastDigit === 7 || lastDigit === 8) return '金';
  return '水';
}

/**
 * 根据数理获取吉凶评分权重
 */
export function getLuckScore(luck: LuckLevel): number {
  switch (luck) {
    case 'great_luck': return 100;
    case 'luck': return 75;
    case 'half': return 50;
    case 'bad': return 25;
    case 'great_bad': return 5;
  }
}
