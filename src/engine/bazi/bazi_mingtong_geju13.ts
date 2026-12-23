/**
 * B2007 明通赋·格局十三篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十五段·禄马正冲倒冲遥合诸格）
 * 语证①（@430070）：「甲子日逢子时没庚辛申酉丑午谓之禄马飞来」（注：此子遥巳格也喜忌篇文义同）
 * 语证②（@430130）：「庚申时逢戊日无甲丙卯寅午丁名曰食神明旺」（注：此専食合禄格也……庚申时逢戊日名食神干旺之方月犯甲丙卯寅此乃遇而不遇是也）
 * 语证③（@430240）：「庚壬子冲午禄切忌丙丁」（注：此正冲禄马格也）
 * 语证④（@430270）：「辛癸丑合巳宫须嫌子巳」（注：此丑遥巳格也……辛癸日多逢丑地不喜官星岁时逢子巳二宫虚名虚利是也）
 * 语证⑤（@430300）：「丙午丁巳准此最忌刑冲」（注：此倒冲禄马格也）+「以上正冲倒冲遥合通融互文见义举丙丁与巳忌填实也举子忌刑冲也……惟忌辰字绊住则不能冲却喜巳酉丑全」
 * 判据（四柱结构可计算项·严格口径）：
 * ①子遥巳（禄马飞来）——甲子日+子时+干无庚辛+支无申酉丑午（填实破格）
 * ②専食合禄——戊日+庚申时+干无甲丙丁+支无卯寅午（遇而不遇破格）
 * ③正冲禄马——庚/壬日+子≥2（冲午禄）+支无午+干无丙丁
 * ④丑遥巳——辛/癸日+丑≥2（多逢丑地遥合巳宫）+支无巳无子
 * ⑤倒冲禄马——丙日+午≥2 / 丁日+巳≥2+支无辰（辰字绊住则不能冲）
 * 诚实不实装：①「壬子癸亥例同亦防填实」通融互文细法；②注例宽口径（丙子庚寅丙午癸巳含子仍入格——系注家「喜寅午戌全」变通，本判据按严格口径判）；③喜忌篇「若逢伤官月建如凶处未必为凶」吉凶互变细法；④巳酉丑全补救口径；⑤岁运（运喜西方等）细法；⑥命例推演扩展（丙子庚寅丙午癸巳/辛酉癸巳丁巳乙巳/癸卯丁巳丁巳乙巳）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj13Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj13Report {
  hits: MingTongGj13Hit[];
  summary: string | null;
}

const Q1 = '甲子日逢子时没庚辛申酉丑午谓之禄马飞来';
const Q2 = '时逢戊日无甲丙卯寅午丁名曰食神明旺';
const Q3 = '庚壬子冲午禄切忌丙丁';
const Q4 = '辛癸丑合巳宫须嫌子巳';
const Q5 = '丙午丁巳准此最忌刑冲';

export function assessMingTongGeJu13(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj13Report {
  const empty: MingTongGj13Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const dayZhi = zhis[2];
  const shiZhu = pillars[3];
  const otherGans = gans.filter((_, i) => i !== 2);

  const hits: MingTongGj13Hit[] = [];

  // ①子遥巳（禄马飞来）：甲子日+子时+无庚辛干+无申酉丑午支
  if (dayGan === '甲' && dayZhi === '子' && shiZhu.zhi === '子') {
    const badGan = ganSet.has('庚') || ganSet.has('辛');
    const badZhi = ['申', '酉', '丑', '午'].some((z) => zhiSet.has(z));
    if (!badGan && !badZhi) {
      hits.push({
        rank: '子遥巳',
        verdict: '子遥巳（禄马飞来）——甲子日+子时（遥合巳中戊土财官）+柱无庚辛申酉丑午填实',
        quote: Q1,
      });
    }
  }

  // ②専食合禄：戊日+庚申时+干无甲丙丁+支无卯寅午
  if (dayGan === '戊' && shiZhu.gan === '庚' && shiZhu.zhi === '申') {
    const badGan = ganSet.has('甲') || ganSet.has('丙') || ganSet.has('丁');
    const badZhi = ['卯', '寅', '午'].some((z) => zhiSet.has(z));
    if (!badGan && !badZhi) {
      hits.push({
        rank: '専食合禄',
        verdict: '専食合禄——戊日+庚申时（庚为食神遥合巳禄）+柱无甲丙丁卯寅午（月犯则遇而不遇）',
        quote: Q2,
      });
    }
  }

  // ③正冲禄马：庚/壬日+子≥2+支无午+干无丙丁
  if (dayGan === '庚' || dayGan === '壬') {
    const ziCount = zhis.filter((z) => z === '子').length;
    if (ziCount >= 2 && !zhiSet.has('午') && !ganSet.has('丙') && !ganSet.has('丁')) {
      hits.push({
        rank: '正冲禄马',
        verdict: `正冲禄马——${dayGan}日+子字${ziCount}位（冲午禄）+柱无午填实+干无丙丁（切忌丙丁）`,
        quote: Q3,
      });
    }
  }

  // ④丑遥巳：辛/癸日+丑≥2+支无巳无子
  if (dayGan === '辛' || dayGan === '癸') {
    const chouCount = zhis.filter((z) => z === '丑').length;
    if (chouCount >= 2 && !zhiSet.has('巳') && !zhiSet.has('子')) {
      hits.push({
        rank: '丑遥巳',
        verdict: `丑遥巳——${dayGan}日+丑字${chouCount}位（多逢丑地遥合巳宫）+柱无巳子（子巳二宫虚名虚利）`,
        quote: Q4,
      });
    }
  }

  // ⑤倒冲禄马：丙日+午≥2 / 丁日+巳≥2+支无辰（辰绊）
  if (dayGan === '丙') {
    const wuCount = zhis.filter((z) => z === '午').length;
    if (wuCount >= 2 && !zhiSet.has('辰')) {
      hits.push({
        rank: '倒冲禄马',
        verdict: `倒冲禄马——丙日+午字${wuCount}位（午多倒冲子中官禄）+柱无辰绊（最忌刑冲）`,
        quote: Q5,
      });
    }
  } else if (dayGan === '丁') {
    const siCount = zhis.filter((z) => z === '巳').length;
    if (siCount >= 2 && !zhiSet.has('辰')) {
      hits.push({
        rank: '倒冲禄马',
        verdict: `倒冲禄马——丁日+巳字${siCount}位（巳多倒冲亥中官禄）+柱无辰绊（最忌刑冲）`,
        quote: Q5,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局十三篇（定性注记不评总分）：子遥巳/専食合禄/正冲禄马/丑遥巳/倒冲禄马';
  return { hits, summary };
}
