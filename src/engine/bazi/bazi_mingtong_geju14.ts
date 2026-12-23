/**
 * B2009 明通赋·格局十四篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十六段·専印合禄/正气柱/井栏乂）
 * 语证①（@430570）：「癸无丙火戊巳庚申时合一巳之财官」（注：此専印合禄格也与専食同看）
 * 语证②（@430640）：「壬有子午卯酉正气柱兼四季之土禄」（注残缺：午乙亥丙子此命贵破午破两亥自刑本身既在死地又见自刑两无所依故主贫贱）
 * 语证③（@430710）：「庚日全逢润下忌壬癸巳午之方时遇子申其福减半」（注：此井栏乂格也喜忌篇文义同）
 * 判据（四柱结构可计算项·严格口径）：
 * ①専印合禄——癸日+庚申时（庚=正印遥合巳中丙戊财官）+干无丙戊+支无巳（填实则不须遥合）
 * ②正气柱——壬日+四支全属子午卯酉（正气之地）→ 定性注记（注例残缺诚实登记）
 * ③井栏乂——庚日+四支申子辰三字全（全逢润下）+干无壬癸；分层：时支属子/申 → 其福减半注记
 * 诚实不实装：①「忌壬癸巳午之方」岁运方位细法（方=运方非四柱）；②壬有子午卯酉段注文残缺（午破亥自刑例推演）；③「兼四季之土禄」展开（原文无结构化展开）；④命例推演扩展。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj14Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj14Report {
  hits: MingTongGj14Hit[];
  summary: string | null;
}

const Q1 = '癸无丙火戊巳庚申时合一巳之财官';
const Q2 = '壬有子午卯酉正气柱兼四季之土禄';
const Q3 = '庚日全逢润下忌壬癸巳午之方时遇子申其福减半';

export function assessMingTongGeJu14(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj14Report {
  const empty: MingTongGj14Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const zhiSet = new Set(zhis);
  const ganSet = new Set(gans);
  const shiZhu = pillars[3];

  const hits: MingTongGj14Hit[] = [];

  // ①専印合禄：癸日+庚申时+干无丙戊+支无巳
  if (dayGan === '癸' && shiZhu.gan === '庚' && shiZhu.zhi === '申') {
    const badGan = ganSet.has('丙') || ganSet.has('戊');
    const badZhi = zhiSet.has('巳');
    if (!badGan && !badZhi) {
      hits.push({
        rank: '専印合禄',
        verdict: '専印合禄——癸日+庚申时（庚印遥合巳中丙戊财官）+干无丙戊+支无巳填实（与専食同看）',
        quote: Q1,
      });
    }
  }

  // ②正气柱：壬日+四支全属子午卯酉
  if (dayGan === '壬') {
    const ZQ = ['子', '午', '卯', '酉'];
    const allZhengqi = zhis.every((z) => ZQ.includes(z));
    if (allZhengqi) {
      hits.push({
        rank: '正气柱',
        verdict: `正气柱——壬日+四支全属子午卯酉（${zhis.join('')}正气之地；注例残缺贵破自刑例诚实不展开）`,
        quote: Q2,
      });
    }
  }

  // ③井栏乂：庚日+申子辰三字全+干无壬癸；时支子/申→福减半
  if (dayGan === '庚') {
    const need = ['申', '子', '辰'];
    const allRunxia = need.every((z) => zhiSet.has(z));
    if (allRunxia && !ganSet.has('壬') && !ganSet.has('癸')) {
      const shiBanz = shiZhu.zhi === '子' || shiZhu.zhi === '申';
      hits.push({
        rank: '井栏乂',
        verdict: `井栏乂——庚日+申子辰三支全（全逢润下）+干无壬癸${shiBanz ? '（时遇子申其福减半）' : '（时非子申不折福）'}`,
        quote: Q3,
      });
    }
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局十四篇（定性注记不评总分）：専印合禄/正气柱/井栏乂';
  return { hits, summary };
}
