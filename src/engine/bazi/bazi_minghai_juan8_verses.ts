/**
 * B1314 命海卷八「天元一字/天元一气」诗断纯标注登记
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan8.txt @21097 起（B1297 落盘）。
 * 卷八「○干𫝕一字」条后附土/木/金/火四诗；「○天元一氣」条后附五诗
 * （壬寅/辛卯/庚辰/己巳/戊午五干例）。对应引擎已实装「天元一气格」
 * （B1301，四柱天干一字）——本模块仅照录诗断细化判据供对拍参考，
 * 不参与评分/检测（红线 3/4 纯标注）。
 *
 * 派别存疑照录：卷八将「干𫝕一字」与「天元一氣」分列两格（附诗各一系），
 * 引擎天元一气格判据（四柱天干一字）两处通用，本表 patternName 统一映射，
 * 分列异同待考注记。
 *
 * OCR 讹字照录：𫝕=辰、戍/戌混排、曰=日、𭅼=郎、嬴=赢、𥁞=尽、戈=辰。
 */

export interface MinghaiJuan8VerseEntry {
  /** 原文条目名 */
  entry: '天元一字' | '天元一气';
  /** 五行或干支例键 */
  key: string;
  /** 诗断全文（OCR 照录，讹字不改） */
  verse: string;
  /** 判据注记 */
  note: string;
  /** 映射引擎已实装格名 */
  patternName: string;
}

export const MINGHAI_JUAN8_TIANYUAN_VERSES: MinghaiJuan8VerseEntry[] = [
  {
    entry: '天元一字',
    key: '土',
    verse: '天元一字土爲基，四季生時更是奇。申酉二支爲格局，聰明富貴異常兒。',
    note: '土基：四季生时为奇，申酉支为格局（诗断细化，纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一字',
    key: '木',
    verse: '天元一字木爲根，傳送登明顯福元。四柱官星如得地，功名利禄早承恩。',
    note: '木根：传送（申）登明（亥）显福元，四柱官星得地（纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一字',
    key: '金',
    verse: '天元一字若逢金，時曰魁罡福氣深。庫刃運中并帶貴，天生德行貴人欽。',
    note: '金：时日魁罡（辰戌）福气深，库刃运带贵（纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一字',
    key: '火',
    verse: '天元一字火融融，大吉功曹時曰中。衝起財官爲發用，中平富貴福興隆。',
    note: '火：大吉（丑）功曹（寅）时日中，冲起财官为发用（纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一气',
    key: '壬寅',
    verse: '四重陽水四重寅，離坎交争旺氣嬴。運至火𭅼成富貴，徃來須忌對提刑。',
    note: '四壬四寅：运至火乡成富贵，往来忌对提刑（冲提）（纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一气',
    key: '辛卯',
    verse: '人命如逢四卯全，干頭辛字又相連。身輕福淺尤閑事，誠恐將來壽不堅。',
    note: '四辛四卯：身轻福浅，恐寿不坚（凶断照录）（纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一气',
    key: '庚辰',
    verse: '金龍變化春三月，四柱全逢掌大權。不入朝中爲宰相，也須名利鎮邊疆。',
    note: '四庚辰（春三月）：掌大权，不入朝中为宰相也须名利镇边疆（纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一气',
    key: '己巳',
    verse: '巳巳重逢命𥚃棑，一身天禄暗崔來。人中必顯名尊貴，秀有江山出類才。',
    note: '四己巳：天禄暗来，名尊贵出类才（纯标注）。',
    patternName: '天元一气格',
  },
  {
    entry: '天元一气',
    key: '戊午',
    verse: '戊土重逢午字多，天元二字得中和。英雄特逹功名顯，見子衝來没柰何。',
    note: '四戊多午（天元二字得中和=戊午互换）：见子冲来破（纯标注）。',
    patternName: '天元一气格',
  },
];

export function getTianyuanVerses(entry: '天元一字' | '天元一气'): MinghaiJuan8VerseEntry[] {
  return MINGHAI_JUAN8_TIANYUAN_VERSES.filter((v) => v.entry === entry);
}
