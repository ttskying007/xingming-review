/**
 * B2113 金鼎神秘赋批二十二（女命段 7 判据）
 * 语证：@452137「至论女命最怕刑夫」@452145「日生木蛇难成婚配之期」@452155「已用金鸡定是失夫之妇」
 * @452165「土为夫婿寅卯多寡」@452173「木作婚期离宫须害」@452181「再犯孤鸾尤甚更遇八专」
 * @452241「日时有合有夫不离私情」@452269「隂遇阳干合多不娼即妓」。
 * 判据：①木蛇=乙巳日柱 ②金鸡=辛酉日柱（异文或作金猪辛亥，诚实登记）③土日+寅卯支≥2 ④木日+巳午支≥2
 * ⑤日柱∈孤鸾八专表 ⑥日干与时干五合 ⑦阴日干+月时干皆其合神（阳）→合多。
 * 注：本域原文为女命断语；huaqiNotes 调用域无 gender，判据输出标注女命域（诚实登记）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinding22Hit { rank: string; verdict: string; quote: string; }
export interface Jinding22Report { hits: Jinding22Hit[]; summary: string | null; }

const GAN_SEQ = '甲乙丙丁戊己庚辛壬癸';
const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
const GUAUAN_BAZHUAN = ['甲寅', '乙巳', '丙午', '丁巳', '戊午', '戊申', '辛亥', '壬子', '丁未', '戊戌', '己未', '庚申', '癸丑'];

export function assessJinding22(pillars: PillarLite[], dayGan: string): Jinding22Report {
  const empty: Jinding22Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const zhis = pillars.map((p) => p.zhi);
  const dayPillar = dayGan + pillars[2].zhi;
  const hourGan = pillars[3].gan;
  const hits: Jinding22Hit[] = [];
  // ①木蛇：乙巳日柱
  if (dayPillar === '乙巳') {
    hits.push({ rank: '木蛇婚阻', verdict: '乙巳日柱（木蛇）——难成婚配之期', quote: '日生木蛇難成婚配之期' });
  }
  // ②金鸡：辛酉日柱
  if (dayPillar === '辛酉') {
    hits.push({ rank: '金鸡失夫', verdict: '辛酉日柱（金鸡）——定是失夫之妇', quote: '已用金雞定是失夫之婦' });
  }
  // ③土夫寅卯：土日+寅卯支≥2
  const yinMao = zhis.filter((z) => z === '寅' || z === '卯').length;
  if ((dayGan === '戊' || dayGan === '己') && yinMao >= 2) {
    hits.push({ rank: '土夫寅卯', verdict: '土日寅卯支' + yinMao + '处（夫星木临位）——土为夫婿寅卯', quote: '土為夫婿寅卯多寡' });
  }
  // ④木婚离宫：木日+巳午支≥2
  const siWu = zhis.filter((z) => z === '巳' || z === '午').length;
  if (GAN_WX[dayGan] === '木' && siWu >= 2) {
    hits.push({ rank: '木婚离宫', verdict: '木日巳午支' + siWu + '处（伤官临离）——木作婚期离宫须害', quote: '木作婚期離宮須害' });
  }
  // ⑤孤鸾八专：日柱在表
  if (GUAUAN_BAZHUAN.includes(dayPillar)) {
    hits.push({ rank: '孤鸾八专', verdict: dayPillar + '日柱犯孤鸾/八专——再犯孤鸾尤甚更遇八专', quote: '再犯孤鸾尤甚更遇八專' });
  }
  // ⑥日时有合：日干与时干五合
  if (HE[dayGan] === hourGan) {
    hits.push({ rank: '日时有合', verdict: '日干' + dayGan + '合时干' + hourGan + '——日时有合有夫不离私情', quote: '日時有合有夫不離私情' });
  }
  // ⑦阴干合多：阴日干+月时干皆其合神
  const yinGan = '乙丁己辛癸'.includes(dayGan);
  if (yinGan && pillars[1].gan === HE[dayGan] && hourGan === HE[dayGan]) {
    hits.push({ rank: '阴干合多', verdict: '阴日干' + dayGan + '月时双合阳干' + HE[dayGan] + '——隂遇阳干合多不娼即妓', quote: '隂遇陽干合多不娼即妓' });
  }
  if (hits.length === 0) return empty;
  const summary = '金鼎神秘赋批二十二（女命域，定性注记不评总分）：木蛇金鸡/土夫木婚/孤鸾八专/日时阴干合多';
  return { hits, summary };
}
