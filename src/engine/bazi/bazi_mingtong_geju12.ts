/**
 * B2005 明通赋·格局十二篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十四段·禄马诸格）
 * 语证①（@430310）：「六辛日而无午字得戊子时辛合丙官为贵」（注：此六阴朝阳格也……嫌午位运喜西方）
 * 语证②（@430480）：「六癸日而无干土得甲寅时寅刑巳格尤竒」（注：此刑合格也主性气刚而见快……岁月怕巳戊二方）
 * 语证③（@430600）：「阳水叠逢辰位无冲尅壬骑龙背非常」（注：此壬骑龙背格也……辰字多冲出戌中官库虚合午中财官）
 * 语证④（@430730）：「合官合财作公卿防休囚尅害之辱」（注：合官如乙日见庚之例合财如甲日见巳之例乃十干变化之道）
 * 判据（四柱结构可计算项）：
 * ①六阴朝阳——六辛日（辛丑/辛卯/辛巳/辛未/辛酉/辛亥）+时柱戊子+四支无午（午填实破格）
 * ②刑合——六癸日+时柱甲寅+四支无巳戌（巳填实/戊伤甲）；巳戌在柱则破格
 * ③壬骑龙背——壬日+辰字多（≥2）+四支无戌（戌冲辰破格）；辰冲出戌中官库定性
 * ④合官合财——日干与他干五合（合官=合官星干/合财=合财星干）+非化格要件时注记十干变化之道
 * 诚实不实装：①禄马正冲倒冲遥合诸格（甲子日逢子时/庚申时逢戊日/丙午丁巳/辛癸丑遥巳——@430070-430300，另批）；
 * ②専印合禄格（癸无丙火戊巳庚申时——与専食同看，另批）；③壬有子午卯酉正气柱兼四季土禄段（@430640 上下文残缺，另批）；
 * ④井栏乂格（庚日全逢润下，另批）；⑤运喜西方/岁月怕巳戊岁运细法；⑥命例推演扩展（戊辰辛酉辛丑戊子/乙未甲申癸酉甲寅/壬辰甲辰壬辰壬寅）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj12Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj12Report {
  hits: MingTongGj12Hit[];
  summary: string | null;
}

const Q1 = '六辛日而无午字得戊子时辛合丙官为贵';
const Q2 = '六癸日而无干土得甲寅时寅刑巳格尤竒';
const Q3 = '阳水叠逢辰位无冲尅壬骑龙背非常';
const Q4 = '合官合财作公卿防休囚尅害之辱';

const ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };
const HE: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };

export function assessMingTongGeJu12(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj12Report {
  const empty: MingTongGj12Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const shiZhu = pillars[3];
  const otherGans = gans.filter((_, i) => i !== 2);

  const hits: MingTongGj12Hit[] = [];

  // ①六阴朝阳：辛日+时柱戊子+四支无午
  if (dayGan === '辛' && shiZhu.gan === '戊' && shiZhu.zhi === '子' && !zhiSet.has('午')) {
    hits.push({
      rank: '六阴朝阳',
      verdict: '六阴朝阳——六辛日+戊子时（辛合丙官为贵）+四支无午（午位填实破格）',
      quote: Q1,
    });
  }

  // ②刑合：癸日+时柱甲寅+无巳戌（巳填实/戊伤甲）
  if (dayGan === '癸' && shiZhu.gan === '甲' && shiZhu.zhi === '寅' && !zhiSet.has('巳') && !zhiSet.has('戌')) {
    hits.push({
      rank: '刑合',
      verdict: '刑合——六癸日+甲寅时（寅刑巳格尤竒）+柱无巳戌（巳宫填实/戊土伤甲则破）',
      quote: Q2,
    });
  }

  // ③壬骑龙背：壬日+辰≥2+无戌
  if (dayGan === '壬') {
    const chenCount = zhis.filter((z) => z === '辰').length;
    if (chenCount >= 2 && !zhiSet.has('戌')) {
      hits.push({
        rank: '壬骑龙背',
        verdict: `壬骑龙背——壬日+辰字${chenCount}位（叠逢辰位）+无戌冲（辰多冲出戌中官库虚合午中财官）`,
        quote: Q3,
      });
    }
  }

  // ④合官合财：日干五合他干——合官（被合干克日干）/合财（日干克被合干）
  const dw = ZHU[dayGan];
  for (let i = 0; i < otherGans.length; i++) {
    const g = otherGans[i];
    if (HE[dayGan] === g) {
      const ow = ZHU[g];
      if (KE[ow] === dw) {
        hits.push({
          rank: '合官',
          verdict: `合官——${dayGan}日${g}干五合（${ow}克${dw}官星来合；作公卿须防休囚尅害之辱）`,
          quote: Q4,
        });
        break;
      }
      if (KE[dw] === ow) {
        hits.push({
          rank: '合财',
          verdict: `合财——${dayGan}日${g}干五合（${dw}克${ow}财星来合；乃十干变化之道）`,
          quote: Q4,
        });
        break;
      }
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局十二篇（定性注记不评总分）：六阴朝阳/刑合/壬骑龙背/合官/合财';
  return { hits, summary };
}
