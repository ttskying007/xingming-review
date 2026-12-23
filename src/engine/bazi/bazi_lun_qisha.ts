/**
 * B2323 渊海子平·论七杀（yuanhai_ziping.txt @11485-12126《论　　七　　杀》专论）
 * 7 判：shenWangPianGuan 身旺偏官 / shenRuoWuZhi 身弱无制 / tanHeWangSha 贪合忘杀 /
 * zhiFuGuoShen 制之太过 / shaDuoWeiHuo 杀多为祸 / shiShangSha 时上七杀 / qiRiZhuSha 七日主杀。
 * 口径：透干=年月时三干；频次=全盘干+支藏干（不含日主）；帮身 cnt=比劫+印（全盘）；
 * 身旺=帮身 cnt≥4、身弱=≤2（简化口径，诚实注记）；合杀干=五合对（庚→乙/辛→丙/壬→丁/癸→戊/甲→己 及逆）。
 * 诚实不装：运域句（元有制伏喜杀运/身旺行身旺运为福/运三合得地）、
 * 书例「引归禄」「丁壬合戊癸合」复合活法（戊禄在巳域）、岁运临之多灾（岁运域）。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface QiShaPillar { gan: string; zhi: string }
export interface QiShaNote { key: string; verse: string; quote: string; verdict: string }

const HE_PAIR: Record<string, string> = { 甲: '己', 己: '甲', 乙: '庚', 庚: '乙', 丙: '辛', 辛: '丙', 丁: '壬', 壬: '丁', 戊: '癸', 癸: '戊' };
const QI_SHA_RIZHU = ['甲申', '乙酉', '丁丑', '戊寅', '己卯', '辛未', '癸未'];

export function assessLunQiSha(pillars: QiShaPillar[], dayGan: string): QiShaNote[] {
  const out: QiShaNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan) return out;
  const push = (key: string, verse: string, quote: string, verdict: string) => out.push({ key, verse, quote, verdict });
  const tg = [pillars[0].gan, pillars[1].gan, pillars[3].gan].filter(Boolean);
  const stems = tg.filter((g) => g !== dayGan);
  const god = (g: string) => getTenGod(dayGan, g);
  const cnt = (names: string[]): number => {
    let n = 0;
    for (const p of pillars) {
      // B2323 注：干上与日主同字=比肩，计入（getTenGod 对同干不判，特判）
      if (p.gan) {
        if (p.gan === dayGan) { if (p !== pillars[2] && names.includes('比肩')) n++; }
        else if (names.includes(god(p.gan))) n++;
      }
      for (const g of ZHI_CANG_GAN[p.zhi] || []) {
        if (g === dayGan) { if (names.includes('比肩')) n++; }
        else if (names.includes(god(g))) n++;
      }
    }
    return n;
  };
  const touNames = stems.map(god);
  const shaTou = stems.filter((g) => god(g) === '七杀');
  const shiShang = ['食神', '伤官'];
  const shiTouCnt = touNames.filter((t) => shiShang.includes(t)).length;
  const bangCnt = cnt(['比肩', '劫财', '正印', '偏印']);
  const shaCnt = cnt(['七杀']);
  const shenWang = bangCnt >= 4;
  const shenRuo = bangCnt <= 2;
  // 贪合忘杀：透杀干存在五合对干透出（他干，非日主）
  const heSha = shaTou.some((s) => stems.some((g) => g !== s && HE_PAIR[s] === g));
  const youZhi = shiTouCnt >= 1 || heSha;
  // 1 身旺偏官
  if (shenWang && shaTou.length >= 1 && youZhi) {
    push('shenWangPianGuan', '身旺有气为偏官', '身旺有气为偏官，身弱无制为七杀', '身旺有气为偏官，杀透有制（食伤制或贪合忘杀），贵而有权');
  }
  // 2 身弱无制
  if (shenRuo && shaTou.length >= 1 && !youZhi) {
    push('shenRuoWuZhi', '身弱无制为七杀', '身旺有气为偏官，身弱无制为七杀', '身弱杀旺又无制伏，带病贫薄之象');
  }
  // 3 贪合忘杀
  if (shaTou.length >= 1 && heSha) {
    push('tanHeWangSha', '贪合忘杀', '乙合之，谓之『贪合忘杀』', '杀透有五合对干透出合走杀势，谓之贪合忘杀');
  }
  // 4 制之太过
  if (shiTouCnt >= 3 && shaTou.length <= 1) {
    push('zhiFuGuoShen', '制之太过', '七杀却宜制伏，亦不要制之太过；盖物极则反为祸矣', '食伤制杀太过，物极则反为祸');
  }
  // 5 杀多为祸
  if (shaCnt >= 3) {
    push('shaDuoWeiHuo', '杀多为祸', '杀多者，主人凶夭贫薄；月见之重，时见之轻', '杀多（全盘含支藏 ≥3）主人凶夭贫薄；月见之重，时见之轻（频次口径）。若杀有引归禄旺或日主合杀等活法反贵（书例域，不装）');
  }
  // 6 时上七杀
  if (pillars[3].gan && god(pillars[3].gan) === '七杀' && shaCnt === 1) {
    push('shiShangSha', '时上七杀', '时七杀只一位，要本身旺', shenWang ? '时上七杀只一位，本身旺，为福；不怕阳刃，亦不畏冲' : '时上七杀只一位，本身未旺，须制伏为福');
  }
  // 7 七日主杀
  if (QI_SHA_RIZHU.includes(pillars[2].gan + pillars[2].zhi)) {
    push('qiRiZhuSha', '七日主杀', '此七日生主杀，性急伶俐、心巧聪明', '日柱属七杀日（甲申/乙酉/丁丑/戊寅/己卯/辛未/癸未），性急伶俐、心巧聪明');
  }
  return out;
}
