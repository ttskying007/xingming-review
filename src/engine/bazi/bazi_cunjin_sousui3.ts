/**
 * B2353：渊海子平《寸金搜髓论》歌诀补漏判（yuanhai_ziping.txt @29960~30800 段）
 *  历批已装（本批 grep 审计证实）：身旺财官系列/日坐财官/官露财藏/杀官拱印/九夏水济/三冬火扶
 *  （cunjin_sousui）；三丘重见/四马交驰/比劫伤官旺/官星时旺（cunjin_sousui2）；
 *  冲破提纲（bazi_patterns）/财星入库+枭食重重（sousui_ge1）/坐下财官（liuqin_jieyao，通用藏干判）。
 *  本批实装 4 判：
 *  ①财星坐四马：任一支∈寅申巳亥且其藏干含正财/偏财→「妻贤无处不欣欣」。
 *  ②官杀重重不带财：透干官杀≥2 且支藏官杀≥2 且全盘（干+支藏）无财星→「妻能内助不和谐……夺却夫权」。
 *  ③虚名虚利清单：日柱∈[甲子,丙寅,丁卯,己巳,壬辰,癸巳]→「虚名虚利任飘蓬」。
 *  ④财官并无有清单：日柱∈[乙亥,庚申,己巳]→「生下财官并无有，妻宫子女带虚花」。
 *  查重不装（诚实登记）：「丁亥戊子并庚寅/辛巳壬午甲申乙酉」坐下财官清单——liuqin_jieyao 通用坐下财官判
 *  （日支藏干含财官）已覆盖同语义；「乙巳戊辰庚午辛未权贵之妻/女人官旺财旺/女命伤官坐下骂夫」性别类历批不装。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface Sousui3Note { verse: string; verdict: string; quote: string }

const MA = ['寅', '申', '巳', '亥'];
const XUMING = ['甲子', '丙寅', '丁卯', '己巳', '壬辰', '癸巳'];
const WUGUAN = ['乙亥', '庚申', '己巳'];

export function assessSousui3(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): Sousui3Note[] {
  const out: Sousui3Note[] = [];
  if (!dayGan || !pillars || pillars.length < 4) return out;
  const dayIdx = 2;
  const allGans = pillars.flatMap((p, i) => (i === dayIdx ? [] : [p.gan]).concat(ZHI_CANG_GAN[p.zhi] || []));
  const god = (g: string) => getTenGod(dayGan, g);
  const isCai = (g: string) => ['正财', '偏财'].includes(god(g));
  const isGuanSha = (g: string) => ['正官', '七杀'].includes(god(g));

  // ① 财星坐四马
  const caiMa = pillars.filter((p) => MA.includes(p.zhi) && (ZHI_CANG_GAN[p.zhi] || []).some(isCai));
  if (caiMa.length > 0) {
    out.push({ verse: '财星坐四马', verdict: `财星坐${caiMa.map((p) => p.zhi).join('、')}（寅申巳亥驿马位）——妻贤无处不欣欣`, quote: '若是财星坐四马，妻贤无处不欣欣。' });
  }
  // ② 官杀重重不带财
  const gsTu = [pillars[0].gan, pillars[1].gan, pillars[3].gan].filter(isGuanSha);
  const gsHidden = pillars.flatMap((p, i) => (i === dayIdx ? [] : ZHI_CANG_GAN[p.zhi] || [])).filter(isGuanSha);
  const hasCai = allGans.some(isCai);
  if (gsTu.length >= 2 && gsHidden.length >= 2 && !hasCai) {
    out.push({ verse: '官杀重重不带财', verdict: `官杀透干${gsTu.length}次+支藏${gsHidden.length}次而全盘无财——妻能内助不和谐，夺却夫权`, quote: '官杀重重不带财，妻能内助不和谐；公姑不敬妻无礼，夺却夫权命所排。' });
  }
  // ③④ 日柱清单
  const dayPillar = pillars[dayIdx].gan + pillars[dayIdx].zhi;
  if (XUMING.includes(dayPillar)) {
    out.push({ verse: '虚名虚利', verdict: `日柱${dayPillar}（虚名虚利六柱清单）——虚名虚利任飘蓬`, quote: '甲子丙寅与丁卯、己巳壬辰癸巳同，虚名虚利任飘蓬。' });
  }
  if (WUGUAN.includes(dayPillar)) {
    out.push({ verse: '财官并无有', verdict: `日柱${dayPillar}（财官并无有三柱清单）——生下财官并无有，妻宫子女带虚花`, quote: '乙亥庚申并己巳，生下财官并无有；妻宫子女带虚花' });
  }
  return out;
}
