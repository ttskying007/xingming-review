/**
 * B2379：渊海子平《干支体象·地支》@5248 6 判（非运域）
 *  - ziHeJu 子合局：柱内申辰与子同现→「柱内申辰来合局」（吉）
 *  - chouXingChong 丑刑冲：丑与戌/未现→「刑冲戌未非无用」
 *  - yinLvShen 寅虑申：寅与申同现→「破禄伤提独虑申」
 *  - maoChouJin 卯愁金：卯与申酉同现+庚辛透→「庚辛叠见愁申酉」
 *  - wuXuYin 午光明：午与戌寅同现→「戌寅同见越光明」（吉）
 *  - shenTuMai 申忌土重：申与土干支计≥3→「土重埋金却有凶」
 * 诚实不装：运域句（巽离乡/西北运/东南生发地/南奔/东去西行）、巳午辰酉戌亥各干余判（运域占比高或意群模糊）。
 */
export interface ZhiTiXiangNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水' };

export function assessYuanhaiZhiTiXiang(pillars: Array<{ gan: string; zhi: string }>): ZhiTiXiangNote[] {
  const out: ZhiTiXiangNote[] = [];
  const touGans = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const zhis = pillars.map((p) => p.zhi);
  const has = (z: string) => zhis.includes(z);
  const cnt = (wx: string) => touGans.filter((g) => WX[g] === wx).length + zhis.filter((z) => ZHI_WX[z] === wx).length;
  if (has('子') && has('申') && has('辰')) {
    out.push({ verse: '子合局', verdict: '柱内申辰与子来合水局，即成江海发涛声。', quote: '柱内申辰来合局' });
  }
  if (has('丑') && (has('戌') || has('未'))) {
    out.push({ verse: '丑刑冲', verdict: '丑逢戌未刑冲，非为无用，反有开库之机。', quote: '刑冲戌未非无用' });
  }
  if (has('寅') && has('申')) {
    out.push({ verse: '寅虑申', verdict: '寅木最虑申金，破禄伤提之象。', quote: '破禄伤提独虑申' });
  }
  if (has('卯') && (has('申') || has('酉')) && (touGans.includes('庚') || touGans.includes('辛'))) {
    out.push({ verse: '卯愁金', verdict: '卯木庚辛叠见，又遇申酉，愁金之甚。', quote: '庚辛叠见愁申酉' });
  }
  if (has('午') && has('戌') && has('寅')) {
    out.push({ verse: '午光明', verdict: '午火得戌寅同见，火局之势，越见光明。', quote: '戌寅同见越光明' });
  }
  if (has('申') && cnt('土') >= 3) {
    out.push({ verse: '申忌土重', verdict: '申金见土重，埋金有凶，明珠反晦。', quote: '土重埋金却有凶' });
  }
  return out;
}
