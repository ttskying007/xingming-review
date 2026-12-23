/**
 * B2377：渊海子平《干支体象·天干》@4545 6 判（非运域）
 *  - jiaHuoZai 甲木火灾：甲日+火干支计≥3→「化成灰炭火为灾」
 *  - jiaJinYong 甲木金用：甲日+金现≥1→「断就栋樑金得用」（吉）
 *  - yiShuiPiao 乙木漂浮：乙日+水干支计≥3→「漂浮最怕多逢水」
 *  - dingBingDuo 丁火夺光：丁日+丙透年月时→「太阳相见夺光明」
 *  - gengTuMai 庚金埋藏：庚日+土干支计≥3+土支不成对自冲（辰戌/丑未）→「不逢冲破即埋藏」
 *  - guiShenZiChen 癸水上格：癸日+申子辰全→「申子辰全成上格」（吉）
 * 诚实不装：运域句（南去/西行/西北行程）、戊己壬辛余干判（意群运域占比高）。
 */
export interface TiXiangNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水' };

export function assessYuanhaiTiXiang(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): TiXiangNote[] {
  const out: TiXiangNote[] = [];
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const zhis = pillars.map((p) => p.zhi);
  const cnt = (wx: string) => touGans.filter((g) => WX[g] === wx).length + zhis.filter((z) => ZHI_WX[z] === wx).length;
  if (dayGan === '甲') {
    if (cnt('火') >= 3) out.push({ verse: '甲木火灾', verdict: '甲木见火多，化成灰炭，反为灾咎。', quote: '化成灰炭火为灾' });
    else if (cnt('金') >= 1) out.push({ verse: '甲木金用', verdict: '甲木得金，断就栋樑，成器之象。', quote: '断就栋樑金得用' });
  }
  if (dayGan === '乙' && cnt('水') >= 3) {
    out.push({ verse: '乙木漂浮', verdict: '乙木见水多，漂浮无根，最忌之。', quote: '漂浮最怕多逢水' });
  }
  if (dayGan === '丁' && touGans.includes('丙')) {
    out.push({ verse: '丁火夺光', verdict: '丁火见丙，太阳夺其光明，其形不显。', quote: '太阳相见夺光明' });
  }
  if (dayGan === '庚') {
    const tuZhis = ['辰', '戌', '丑', '未'].filter((z) => zhis.includes(z));
    const chongPo = (tuZhis.includes('辰') && tuZhis.includes('戌')) || (tuZhis.includes('丑') && tuZhis.includes('未'));
    if (cnt('土') >= 3 && !chongPo) {
      out.push({ verse: '庚金埋藏', verdict: '庚金见土多重，不逢冲破，即埋藏无用。', quote: '不逢冲破即埋藏' });
    }
  }
  if (dayGan === '癸' && ['申', '子', '辰'].every((z) => zhis.includes(z))) {
    out.push({ verse: '癸水上格', verdict: '癸水申子辰全，根通江河，合成上格。', quote: '申子辰全成上格' });
  }
  return out;
}
