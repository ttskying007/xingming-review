/**
 * B1741 化气特格：转角进化/退化 + 座下自化
 * 出处：《三命通会》论十干化气 @docs/gj/txt/sanming_tonghui.txt L403-405。
 * 原文：「有转角进化，干合中见支辰四角相顺连，如甲辰见己巳之类，日时遇之成立功名不难」
 *      「有转角退化，干合中见支辰四角相返连，如甲午见己巳之类，日时遇之功名差晚，到好处多退减」
 *      「有座下自化，乃壬午丁亥戊子甲午辛巳癸巳。丁禄在午壬与丁合，壬禄在亥丁与壬合之例：
 *       壬午丁亥为福最深，戊子聪明，辛巳权谋，甲午亦作小亨，癸巳贵中有酒色之疾」。
 * 口径（诚实登记，台账二百九十五）：
 * ①转角进化/退化判定=日柱与时柱干五合+日支时支地支环相邻（顺行→进化、逆行→退化）；
 *   「四角相顺连」四角语义原文模糊，按原例模式（甲辰→己巳顺/甲午→己巳逆）实装，登记；
 * ②座下自化按原文六日柱表落表；癸巳句「贵中有酒色之疾」为古籍格局断语原文直引（语证性质，
 *   非健康预测功能），疾病域另册口径不新增健康判定；
 * ③逐月横看理化之象表（L406-449）OCR 错讹多（戍癸/甲甲巳/己酉丑混用）且口径独立成派，登记待校勘本。
 */
import type { BaziChart } from './bazi_engine.ts';

const ZHI_ORDER = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const WUHE_PAIRS: Array<[string, string]> = [
  ['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸'],
];

function isWuhe(a: string, b: string): boolean {
  return WUHE_PAIRS.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

export interface ZhuanjiaoResult {
  type: '转角进化' | '转角退化';
  pair: string;
  reading: string;
}

export interface ZuoxiaResult {
  pillar: string;
  reading: string;
}

/** 座下自化六日柱表（原文直引） */
const ZUOXIA_ZIHUA_TABLE: Record<string, string> = {
  '壬午': '座下自化，为福最深',
  '丁亥': '座下自化，为福最深',
  '戊子': '座下自化，主人聪明',
  '辛巳': '座下自化，主人权谋',
  '甲午': '座下自化，亦作小亨',
  '癸巳': '座下自化，贵中有酒色之疾（原文直引，语证性质）',
};

export interface HuaqiSpecialResult {
  zhuanjiao: ZhuanjiaoResult | null;
  zuoxia: ZuoxiaResult | null;
}

/** 相邻方向：1=顺行（a→b 环上前进一位），-1=逆行，0=不相邻 */
function adjacentDir(a: string, b: string): number {
  const ia = ZHI_ORDER.indexOf(a);
  const ib = ZHI_ORDER.indexOf(b);
  if (ia < 0 || ib < 0) return 0;
  if ((ia + 1) % 12 === ib) return 1;
  if ((ib + 1) % 12 === ia) return -1;
  return 0;
}

export function assessHuaqiSpecial(chart: BaziChart): HuaqiSpecialResult {
  // 转角进化/退化：日柱与日时（日干×时干五合）+日支时支相邻顺/逆
  let zhuanjiao: ZhuanjiaoResult | null = null;
  if (isWuhe(chart.day.gan, chart.hour.gan)) {
    const dir = adjacentDir(chart.day.zhi, chart.hour.zhi);
    if (dir === 1) {
      zhuanjiao = { type: '转角进化', pair: `${chart.day.gan}${chart.hour.gan}`, reading: '日时遇之，成立功名不难（《三命通会》转角进化例：甲辰见己巳）' };
    } else if (dir === -1) {
      zhuanjiao = { type: '转角退化', pair: `${chart.day.gan}${chart.hour.gan}`, reading: '功名差晚，到好处多退减（《三命通会》转角退化例：甲午见己巳）' };
    }
  }
  // 座下自化：日柱查表
  const dayPillar = `${chart.day.gan}${chart.day.zhi}`;
  const zuoxiaReading = ZUOXIA_ZIHUA_TABLE[dayPillar];
  const zuoxia: ZuoxiaResult | null = zuoxiaReading ? { pillar: dayPillar, reading: zuoxiaReading } : null;
  return { zhuanjiao, zuoxia };
}
