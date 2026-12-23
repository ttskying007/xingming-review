/**
 * B2171 神峰通考·格局段批一（5 判据·结构域）
 * 语证：docs/gj/txt/shenfeng_tongkao.txt @58512~@69239 段：
 * ①福德格·阴土（《统宗》）：日柱∈{己巳,己丑,己酉}+四柱不见丙丁干、不见寅午戌支→阴土福德（巳酉丑支全尤贵注记；岁运域不评）
 * ②阴水三柱（即飞天禄马同）：日柱∈{癸巳,癸酉,癸丑}+月支巳→月临风（丑遥巳填实歧义不评）
 * ③阴金三日：日柱∈{辛巳,辛酉,辛丑}+支巳酉丑全+干无丁→合作金局禄贵全（丙丁为官星语境不评；与从革格 bazi_patterns 跨批共振并存）
 * ④阴木三柱（OCR「乙巳、乙酉、乙酉」讹，第二乙酉依诗「丑酉蛇」勘为乙丑）：日柱∈{乙巳,乙酉,乙丑}+月支未→生居六月（六月木库金旺克木）
 * ⑤一气生成格（《纂要》）：年月同柱+日时同柱+两柱互异→一气生成（区别于天元一气 B1301/两干不杂 B1301/顺食 B2049）。
 * 排重：曲直/稼穑/炎上/润下/从革（bazi_patterns 已装）、伤官十论（bazi_shangguan_shilun）、四位纯全/两干不杂/天元一气（B1301/B1305）、归禄（bazi_guilu_ge）、顺食（bazi_zhenbao_5）。
 * 阴火三柱（丁巳/丁酉/丁丑）判据「财官旺位为贵」歧义→诚实不实装。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface ShenfengGe1Hit { rank: string; verdict: string; quote: string; }
export interface ShenfengGe1Report { hits: ShenfengGe1Hit[]; summary: string | null; }

const YIN_TU = ['己巳', '己丑', '己酉'];
const YIN_SHUI = ['癸巳', '癸酉', '癸丑'];
const YIN_JIN = ['辛巳', '辛酉', '辛丑'];
const YIN_MU = ['乙巳', '乙酉', '乙丑'];

export function assessShenfengGe1(pillars: PillarLite[], dayGan: string): ShenfengGe1Report {
  const empty: ShenfengGe1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: ShenfengGe1Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const dayPillar = pillars[2].gan + pillars[2].zhi;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  // ① 福德格·阴土
  if (YIN_TU.includes(dayPillar) && !gans.includes('丙') && !gans.includes('丁')
    && !zhis.includes('寅') && !zhis.includes('午') && !zhis.includes('戌')) {
    const sanhe = ['巳', '酉', '丑'].every((z) => zhis.includes(z));
    push('阴土福德', sanhe ? '阴土逢蛇鸡与牛名为福德（巳酉丑全局尤贵）' : '阴土逢蛇鸡与牛，名为福德号貔貅',
      '阴土逢蛇鸡与牛，名为福德号貔貅。秀气火来侵克破，须教名利一时休');
  }
  // ② 阴水三柱·月临风
  if (YIN_SHUI.includes(dayPillar) && pillars[1].zhi === '巳') {
    push('阴水月临风', '癸巳癸酉月临风，名物迟延作事空', '癸巳癸酉月临风，名物迟延作事空。名利生成难有望，始知成败若匆匆');
  }
  // ③ 阴金三日·合作金局
  if (YIN_JIN.includes(dayPillar) && !gans.includes('丁')
    && ['巳', '酉', '丑'].every((z) => zhis.includes(z))) {
    push('阴金合局禄贵全', '辛巳鸡牛三位合作金局禄贵全（遇丁火寅午戌不评岁运）', '辛巳鸡牛三位运，合作金局禄贵全。若遇丁火寅午戌，平生衣禄也熬煎');
  }
  // ④ 阴木三柱·生居六月
  if (YIN_MU.includes(dayPillar) && pillars[1].zhi === '未') {
    push('阴木六月', '阴木加临丑酉蛇，生居六月暗咨磋（六月木库金旺克木）', '阴木加临丑酉蛇，生居六月暗咨磋。为官得禄难长久，纵有文章不足夸');
  }
  // ⑤ 一气生成
  const same = (a: PillarLite, b: PillarLite) => a.gan === b.gan && a.zhi === b.zhi;
  const diff = (a: PillarLite, b: PillarLite) => a.gan !== b.gan || a.zhi !== b.zhi;
  if (same(pillars[0], pillars[1]) && same(pillars[2], pillars[3]) && diff(pillars[0], pillars[2])) {
    push('一气生成', '年月同柱日时同柱，一气生成世上稀', '富贵天干顺食奇，地支拱来少人知。两干不杂顺还贵，一气生成世上稀');
  }
  const summary = hits.length > 0 ? '神峰通考格局段批一命中 ' + hits.length + ' 条（B2171 简化口径）' : null;
  return { hits, summary };
}
