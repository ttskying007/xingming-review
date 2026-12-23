/**
 * B2065 金声玉振赋批三（三命通会卷十二·金声玉振赋五判据）
 * 语证①@448300「三竒伏歳支之下少入翰林」②@448390「三竒在时位之间晚归台阁」（段内句）
 * 语证③@448510「丙临子申戊当头而贵拟王谢」④@448522「辛骑羊兎乙透出而富比陶朱」
 * 语证⑤@448775「戊土叠临寅宫喜财而不喜印」
 * 判据（定性注记不评总分）：
 * ①三奇伏歳——六甲日+年柱己丑（丑藏辛癸己=财官印三奇伏于岁支）→ 少入翰林定性。
 * ②三奇时位——六丁日+时柱辛亥（亥藏壬官甲印+辛财=三奇伏于时支）→ 晚归台阁定性（老少之分＝年近时远，仅注记）。
 * ③丙临子申戊当头——丙日+四支子/申任见+戊透 → 贵拟王谢定性（食神生旺+食神制煞象）。
 * ④辛骑羊兔乙透出——辛日+四支未/卯任见+乙透 → 富比陶朱定性（财星禄库）。
 * ⑤戊土叠寅喜财——戊日+四支寅≥2（叠临寅宫）+财（壬癸）透+火印（丙丁）不透 → 喜财不喜印定性（寅为戊长生勿泥煞印）。
 * 查重（2026-10-04）：六乙鼠贵已在 B2047 真宝赋批三实装（乙日+丙子时+食神/印透，金声玉振「爱见食神」同构判为重复不重装）；六阴朝阳 B2047 已装；金神带煞 B2053 已装——均不重装；三奇伏歳/时位（真宝赋时上三奇=丁日辛亥柱位同但语义为「科名早中」非「三奇伏藏老少之分」——语境不同首批，诚实登记）；丙临子申/辛骑羊兔/戊土叠寅均首批。
 * 诚实不实装：①官星得令制伏诸煞/贵人扶身解脱百厄（@448440 另批——须得令扶身方准细法）②煞刃两现干头言责之寄+刑冲歳运不测（@448455 煞刃总论域近另批）③八月官星子辰暗煞（@448550 另批——官煞混杂不见之形）④三春丙火逢猴鼠化正官（@448580 另批——同不见之形）⑤金水聪明有土反顽懦（另批）⑥枭食贫夭得财亨通（枭神夺食 B2047 域近另批）⑦壬水坐下阳土透煞勿透官（另批）⑧偏财见官兼食神荣华有准/用神入墓（另批）⑨木火相照/金水相涵才华（B2051 金白水清域近另批）⑩三刑失合破相/六害辜恩（@448880 另批）⑪三奇老少之分年近时远量化⑫鼠贵/朝阳/金神重复批注不重装（B2047/B2053 已装）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Jinsheng3Hit { rank: string; verdict: string; quote: string; }
export interface Jinsheng3Report { hits: Jinsheng3Hit[]; summary: string | null; }

const Q1 = '三竒伏歳支之下少入翰林';
const Q2 = '三竒在时位之间晚归台阁';
const Q3 = '丙临子申戊当头而贵拟王谢';
const Q4 = '辛骑羊兎乙透出而富比陶朱';
const Q5 = '戊土叠临寅宫喜财而不喜印';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
// 丑藏辛癸己 / 亥藏壬甲
const CHOU_CANG = ['辛', '癸', '己'];
const HAI_CANG = ['壬', '甲'];

export function assessJinsheng3(pillars: PillarLite[], dayGan: string, monthZhi: string): Jinsheng3Report {
  const empty: Jinsheng3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: Jinsheng3Hit[] = [];
  void monthZhi;

  // ①三奇伏歳（甲日+年柱己丑）
  if (dayGan === '甲' && gans[0] === '己' && zhis[0] === '丑') {
    hits.push({ rank: '三奇伏歳', verdict: '甲日年柱己丑（辛癸己财官印三奇伏岁支）——少入翰林定性', quote: Q1 });
  }
  // ②三奇时位（丁日+时柱辛亥）
  if (dayGan === '丁' && gans[3] === '辛' && zhis[3] === '亥') {
    hits.push({ rank: '三奇时位', verdict: '丁日时柱辛亥（壬官甲印辛财三奇伏时支）——晚归台阁定性（年近时远老少之分仅注）', quote: Q2 });
  }
  // ③丙临子申戊当头（丙日+支子/申任见+戊透）
  if (dayGan === '丙' && zhis.some((z) => z === '子' || z === '申') && gans.some((g, i) => i !== 2 && g === '戊')) {
    hits.push({ rank: '丙申子戊贵', verdict: '丙日支见子/申+戊土当头（食神生旺制煞象）——贵拟王谢定性', quote: Q3 });
  }
  // ④辛骑羊兔乙透出（辛日+支未/卯任见+乙透）
  if (dayGan === '辛' && zhis.some((z) => z === '未' || z === '卯') && gans.some((g, i) => i !== 2 && g === '乙')) {
    hits.push({ rank: '辛羊兔乙富', verdict: '辛日支见未/卯（财星禄库）+乙财透出——富比陶朱定性', quote: Q4 });
  }
  // ⑤戊土叠寅喜财（戊日+支寅≥2+财透+火印不透）
  if (dayGan === '戊' && zhis.filter((z) => z === '寅').length >= 2 && gans.some((g, i) => i !== 2 && WU[g] === '水') && !gans.some((g) => WU[g] === '火')) {
    hits.push({ rank: '戊寅喜财', verdict: '戊土叠临寅宫（长生勿泥煞印）+财透火印不透——喜财不喜印定性', quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '金声玉振赋批三（定性注记不评总分）：三奇伏歳/三奇时位/丙申子戊贵/辛羊兔乙富/戊寅喜财';
  return { hits, summary };
}
