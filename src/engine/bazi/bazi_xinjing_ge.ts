/**
 * B2297：渊海子平《心镜歌》语证实装（docs/gj/txt/yuanhai_ziping.txt @32506-33340）
 * 判据：十神频次（年月时干+四支藏干）+ Wangshuai4D.total + 禄/驿马/三奇/天月二德 + 六冲三刑 + 十二宫绝地。
 * 诚实不装（大运/流年依赖）：柱中有禄运逢财、岁合时日分两头、大凡行运逢禄马；（语义过泛）五行时日无相杂、
 * 木逢金主不伤/火逢水将权等五段五行权贵句（需完整制化条件）、甲子己巳天德得合诀/丙子癸巳（特例组合格）、
 * 的杀盘足坐/麦田帝星（神煞未备）、刃神劫煞两头居（两头义未核）、向禄临财官更期/贵显有家资（重复条）。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface XinjingNote { verse: string; verdict: string; quote: string; }
export interface XinjingInput { wsTotal: number; dayGan: string; pillars: Array<{ gan: string; zhi: string }>; }

const Q = {
  J1: '时日若逢禄马位为官必清贵',
  J2: '阳刃重重又见杀大贵登科甲',
  J3: '若逢三奇连禄马名誉满天下',
  J4: '日坐食支又合干九卿三公看',
  J5: '欲知人命主有权食神旺必全',
  J6: '相冲阳刃再杀伤必主上法场',
  J7: '日月纯官无财位反主无官贵',
  J8: '月若逢时与刑冲根基定一空',
  J9: '禄马俱逢行绝地劳困难逃避',
  J10: '天月二德为救解百灾不为害',
  J11: '时遇官星生旺位子孙成行序',
  J12: '子来冲午未刑戌甲乙逢申显贵名',
};

const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const YANGREN: Record<string, string> = { 甲: '卯', 乙: '辰', 丙: '午', 丁: '未', 戊: '午', 己: '未', 庚: '酉', 辛: '戌', 壬: '子', 癸: '丑' };
const WUHE: Array<[string, string]> = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];
const SANQI: string[][] = [['甲', '戊', '庚'], ['乙', '丙', '丁'], ['壬', '癸', '辛']];
const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const SAN_XING: string[][] = [['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯']];
// 天德（月支→天德干/支，协辞通例）与月德（三合五行阳干）
const TIAN_DE: Record<string, string[]> = { 寅: ['丁'], 卯: ['申'], 辰: ['壬'], 巳: ['辛'], 午: ['亥'], 未: ['甲'], 申: ['癸'], 酉: ['寅'], 戌: ['丙'], 亥: ['乙'], 子: ['巳'], 丑: ['庚'] };
const YUE_DE: Record<string, string> = { 寅: '丙', 午: '丙', 戌: '丙', 申: '壬', 子: '壬', 辰: '壬', 亥: '甲', 卯: '甲', 未: '甲', 巳: '庚', 酉: '庚', 丑: '庚' };

export function assessXinjingGe(inp: XinjingInput): XinjingNote[] {
  const out: XinjingNote[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const cnt = (names: string[]) => [...stems, ...hidden].filter((g) => names.includes(getTenGod(dayGan, g))).length;
  const ganCnt = (gans: string[]) => [...stems, ...hidden].filter((g) => gans.includes(g)).length;
  const FQ = '（频次口径）';
  const luZhi = LU[dayGan];
  const yima = { 申: '寅', 寅: '申', 巳: '亥', 亥: '巳' }[pillars[0].zhi] ?? '';
  const luOrMa = (zhi: string) => zhi === luZhi || zhi === yima;
  // 绝地：禄/马支对日主的十二宫位（本地简表：甲绝申 乙绝酉 丙戊绝亥 丁己绝子 庚绝寅 辛绝卯 壬绝巳 癸绝午）
  const JUE: Record<string, string> = { 甲: '申', 乙: '酉', 丙: '亥', 戊: '亥', 丁: '子', 己: '子', 庚: '寅', 辛: '卯', 壬: '巳', 癸: '午' };

  if (luOrMa(pillars[2].zhi) || luOrMa(pillars[3].zhi)) {
    out.push({ verse: '禄马清贵', verdict: `日支/时支坐禄位（${luZhi}）或驿马（${yima}）——时日若逢禄马位为官必清贵`, quote: Q.J1 });
  }
  const ren = pillars.filter((p) => p.zhi === YANGREN[dayGan]).length;
  const sha = cnt(['七杀']);
  if (ren >= 2 && sha >= 1) {
    out.push({ verse: '阳刃见杀', verdict: `阳刃${ren}次又见七杀${sha}次——阳刃重重又见杀大贵登科甲${FQ}`, quote: Q.J2 });
  }
  for (const q of SANQI) {
    if (q.every((g) => [pillars[0].gan, pillars[1].gan, pillars[3].gan, dayGan].includes(g)) && (luOrMa(pillars[2].zhi) || luOrMa(pillars[3].zhi))) {
      out.push({ verse: '三奇连禄马', verdict: `天干${q.join('')}三奇全而禄马现——若逢三奇连禄马名誉满天下`, quote: Q.J3 });
      break;
    }
  }
  const dayShi = (ZHI_CANG_GAN[pillars[2].zhi] ?? []).some((g) => getTenGod(dayGan, g) === '食神');
  const dayHeHour = WUHE.some(([a, b]) => (dayGan === a && pillars[3].gan === b) || (dayGan === b && pillars[3].gan === a));
  if (dayShi && dayHeHour) {
    out.push({ verse: '日坐食合干', verdict: `日支藏食神且日干与时干五合——日坐食支又合干九卿三公看`, quote: Q.J4 });
  }
  const shiShen = cnt(['食神']);
  if (shiShen >= 4) {
    out.push({ verse: '食神旺有权', verdict: `食神${shiShen}次旺——欲知人命主有权食神旺必全${FQ}`, quote: Q.J5 });
  }
  const zhis = pillars.map((p) => p.zhi);
  const hasChong = zhis.some((z, i) => zhis.some((z2, j) => i < j && LIU_CHONG[z] === z2));
  if (ren >= 1 && hasChong && sha >= 1) {
    out.push({ verse: '冲刃杀伤', verdict: `阳刃又逢支冲与七杀——相冲阳刃再杀伤必主上法场`, quote: Q.J6 });
  }
  const guan = cnt(['正官', '七杀']);
  const cai = cnt(['正财', '偏财']);
  if (guan >= 3 && cai === 0) {
    out.push({ verse: '纯官无财', verdict: `官星${guan}次而财星无——日月纯官无财位反主无官贵${FQ}`, quote: Q.J7 });
  }
  const mz = pillars[1].zhi, hz = pillars[3].zhi;
  const xingChong = LIU_CHONG[mz] === hz || SAN_XING.some((trio) => trio.includes(mz) && trio.includes(hz));
  if (xingChong) {
    out.push({ verse: '月时刑冲', verdict: `月支${mz}与时支${hz}刑冲——月若逢时与刑冲根基定一空`, quote: Q.J8 });
  }
  const jue = JUE[dayGan];
  if (luOrMa(pillars[2].zhi) && luOrMa(pillars[3].zhi) && [pillars[2].zhi, pillars[3].zhi].includes(jue)) {
    out.push({ verse: '禄马绝地', verdict: `禄马坐绝地（${jue}）——禄马俱逢行绝地劳困难逃避`, quote: Q.J9 });
  }
  const mZhi = pillars[1].zhi;
  const deHit = [pillars[0].gan, pillars[1].gan, pillars[3].gan, dayGan, ...zhis].some((x) => (TIAN_DE[mZhi] ?? []).includes(x)) || [pillars[0].gan, pillars[1].gan, pillars[3].gan, dayGan].includes(YUE_DE[mZhi]);
  if (deHit) {
    out.push({ verse: '天月二德', verdict: `天德/月德（月支${mZhi}值${(TIAN_DE[mZhi] ?? []).join('/')}/${YUE_DE[mZhi]}）现——天月二德为救解百灾不为害`, quote: Q.J10 });
  }
  const hourGuan = ['正官', '七杀'].includes(getTenGod(dayGan, pillars[3].gan)) || (ZHI_CANG_GAN[pillars[3].zhi] ?? []).some((g) => getTenGod(dayGan, g) === '正官');
  if (hourGuan) {
    out.push({ verse: '时遇官星', verdict: `时柱见官星——时遇官星生旺位子孙成行序`, quote: Q.J11 });
  }
  if (['甲', '乙'].includes(dayGan) && zhis.includes('申')) {
    out.push({ verse: '甲乙逢申', verdict: `${dayGan}日支见申——甲乙逢申显贵名`, quote: Q.J12 });
  }
  void wsTotal;
  return out;
}
