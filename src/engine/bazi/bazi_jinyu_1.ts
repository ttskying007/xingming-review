/**
 * B2125 三命通会·金玉赋批一（7 判据）
 * 语证：@453977 金玉赋起「搜寻八字专论财官」段——①「年伤日主乃父与子而不亲」②「时尅日辰是子不遵于父命」
 * ③「日尅年兮下去犯上」④「寅申己亥叠犯有聪眀生发之心」⑤「子午卯酉重逢耽酒色荒淫之志」
 * ⑥「木秀火眀拟作塩梅调鼎客」⑦「水深土厚当为舟楫巨川」（⑥⑦在络绎赋尾段 @453830 前后）。
 * 判据（结构域，定性注记不评总分）：①年干克日干 ②时干克日干 ③日干克年干
 * ④寅申巳亥支≥3（叠犯）⑤子午卯酉支≥3（重逢）⑥木日+火透+火支≥1 ⑦水日+土透+土支≥1。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinyu1Hit { rank: string; verdict: string; quote: string; }
export interface Jinyu1Report { hits: Jinyu1Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };

export function assessJinyu1(pillars: PillarLite[], dayGan: string): Jinyu1Report {
  const empty: Jinyu1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const yG = pillars[0].gan, hG = pillars[3].gan;
  const zhis = pillars.map((p) => p.zhi);
  const gans = pillars.map((p) => p.gan);
  const dayWx = GAN_WX[dayGan];
  const hits: Jinyu1Hit[] = [];
  const ke = (x: string, y: string) => KE[GAN_WX[x]] === GAN_WX[y];
  // ①年伤日主（年干克日干）
  if (ke(yG, dayGan)) {
    hits.push({ rank: '年伤日主', verdict: '年干' + yG + '克日干' + dayGan + '——父与子而不亲（上能凌下）', quote: '年傷日主乃父與子而不親' });
  }
  // ②时克日辰（时干克日干）
  if (ke(hG, dayGan)) {
    hits.push({ rank: '时克日辰', verdict: '时干' + hG + '克日干' + dayGan + '——子不遵于父命', quote: '時尅日辰是子不遵於父命' });
  }
  // ③日克年兮（日干克年干）
  if (ke(dayGan, yG)) {
    hits.push({ rank: '日克年兮', verdict: '日干' + dayGan + '克年干' + yG + '——下去犯上', quote: '日尅年兮下去犯上' });
  }
  // ④寅申巳亥叠犯
  const ysh = zhis.filter((z) => '寅申巳亥'.includes(z)).length;
  if (ysh >= 3) {
    hits.push({ rank: '寅申巳亥叠犯', verdict: '四柱寅申巳亥支' + ysh + '见——聪明生发之心', quote: '寅申己亥疊犯有聰眀生發之心' });
  }
  // ⑤子午卯酉重逢
  const zmdy = zhis.filter((z) => '子午卯酉'.includes(z)).length;
  if (zmdy >= 3) {
    hits.push({ rank: '子午卯酉重逢', verdict: '四柱子午卯酉支' + zmdy + '见——耽酒色荒淫之志', quote: '子午卯酉重逢耽酒色荒淫之志' });
  }
  // ⑥木秀火明
  if (dayWx === '木' && gans.some((g) => GAN_WX[g] === '火') && zhis.filter((z) => ZHI_WX[z] === '火').length >= 1) {
    hits.push({ rank: '木秀火明', verdict: '木日干透火得火支——拟作盐梅调鼎客', quote: '木秀火眀擬作塩梅調鼎客' });
  }
  // ⑦水深土厚
  if (dayWx === '水' && gans.some((g) => GAN_WX[g] === '土') && zhis.filter((z) => ZHI_WX[z] === '土').length >= 1) {
    hits.push({ rank: '水深土厚', verdict: '水日干透土得土支——当为舟楫巨川', quote: '水深土厚當為舟楫巨川' });
  }
  if (hits.length === 0) return empty;
  const summary = '金玉赋批一（结构域，定性注记不评总分）：年伤日主/时克日辰/日克年兮/寅申巳亥叠犯/子午卯酉重逢/木秀火明/水深土厚';
  return { hits, summary };
}
