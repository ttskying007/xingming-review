/**
 * B2295：渊海子平《心印口诀》（荀僧/印净禅师判正传歌）语证实装（docs/gj/txt/yuanhai_ziping.txt @31392+）
 * 判据：十神频次（年月时干+四支藏干）+ Wangshuai4D.total + getTwelveChangsheng（败地=沐浴）+ 六冲。
 * 诚实不装（大运/流年依赖）：忌财作凶财、印绶怕行财运、化气返本、本元无财官运逢财官、
 * 日干与流气合、壬癸背禄取运段；（性别依赖）阳干女命食神为娼、女命旺衰定正；（中医体貌玄断）火至天干瘰疬地支生疮、子女入库无子。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface XinyinNote { verse: string; verdict: string; quote: string; }
export interface XinyinInput { wsTotal: number; dayGan: string; pillars: Array<{ gan: string; zhi: string }>; }

const Q = {
  K1: '只可言八字有双丙丁者是也',
  K2: '是戊己被甲乙剋之不然面主有疤痕',
  K3: '印綬多母众或食众乳或寄养外人家',
  K4: '火入水乡主血疾',
  K5: '壬癸引归寅卯主阳不兴',
  K6: '寅申巳亥乃四长生必得聪明妻',
  K7: '妻星入败地主妻不正',
  K8: '壬癸之水盛者聪明多智',
  K9: '时上见财者必须入舍',
  K10: '支中有官无刑破者因妻发官',
  K11: '支中有杀无制因妻致祸',
  K12: '用杀返轻多为僧道之首',
};

const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const FIRE = ['丙', '丁'];
const WATER = ['壬', '癸'];
const WOOD = ['甲', '乙'];
const EARTH = ['戊', '己'];

export function assessXinyinKoujue(inp: XinyinInput): XinyinNote[] {
  const out: XinyinNote[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const ganCnt = (gans: string[]) => [...stems, ...hidden].filter((g) => gans.includes(g)).length;
  const cnt = (names: string[]) => [...stems, ...hidden].filter((g) => names.includes(getTenGod(dayGan, g))).length;
  const zhiCnt = (zhis: string[]) => pillars.filter((p) => zhis.includes(p.zhi)).length;
  const FQ = '（频次口径）';

  if (ganCnt(['丙']) >= 2 || ganCnt(['丁']) >= 2) {
    out.push({ verse: '双顶', verdict: `天干双见丙/丁——双顶（只可言八字，有双丙丁者是也）`, quote: Q.K1 });
  }
  const mu = ganCnt(WOOD);
  const tu = ganCnt(EARTH);
  if (mu >= 3 && tu >= 1) {
    out.push({ verse: '麻面疤痕', verdict: `木${mu}次剋土${tu}次——戊己被甲乙所剋，面主疤痕/麻面${FQ}`, quote: Q.K2 });
  }
  const yin = cnt(['正印', '偏印']);
  if (yin >= 3) {
    out.push({ verse: '印多母众', verdict: `印星${yin}次——印绶多母众，或食众乳、或寄养外人家${FQ}`, quote: Q.K3 });
  }
  if (FIRE.includes(dayGan) && zhiCnt(['亥', '子']) >= 3) {
    out.push({ verse: '火入水乡', verdict: `火日主而支见亥子${zhiCnt(['亥', '子'])}位——火入水乡主血疾`, quote: Q.K4 });
  }
  if (WATER.includes(dayGan) && zhiCnt(['寅', '卯']) >= 2) {
    out.push({ verse: '水归寅卯', verdict: `壬癸日支引归寅卯${zhiCnt(['寅', '卯'])}位——主阳不兴`, quote: Q.K5 });
  }
  if (['寅', '申', '巳', '亥'].includes(pillars[2].zhi)) {
    out.push({ verse: '四长生妻', verdict: `日支坐${pillars[2].zhi}——寅申巳亥乃四长生必得聪明妻`, quote: Q.K6 });
  }
  // 败地=年支三合咸池（沐浴桃花）位，依语料自例（己酉年午月，癸日财坐午）：巳酉丑→午/寅午戌→卯/申子辰→酉/亥卯未→子
  const TAOHUA: Record<string, string> = { 寅: '卯', 戌: '卯', 午: '卯', 巳: '午', 酉: '午', 丑: '午', 申: '酉', 子: '酉', 辰: '酉', 亥: '子', 卯: '子', 未: '子' };
  const taohua = TAOHUA[pillars[0].zhi];
  for (const p of pillars.slice(1)) {
    if (p.zhi === taohua && (ZHI_CANG_GAN[p.zhi] ?? []).some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g)))) {
      out.push({ verse: '妻星败地', verdict: `财星坐${p.zhi}（年支${pillars[0].zhi}咸池败地）——妻星入败地主妻不正`, quote: Q.K7 });
      break;
    }
  }
  if (WATER.includes(dayGan) && ganCnt(WATER) + zhiCnt(['亥', '子']) >= 4) {
    out.push({ verse: '水盛多智', verdict: `壬癸水盛（${ganCnt(WATER) + zhiCnt(['亥', '子'])}次）——聪明多智`, quote: Q.K8 });
  }
  if (['正财', '偏财'].includes(getTenGod(dayGan, pillars[3].gan))) {
    out.push({ verse: '时上见财', verdict: `时干见财（${getTenGod(dayGan, pillars[3].gan)}）——时上见财者必须入舍`, quote: Q.K9 });
  }
  const dayGuan = (ZHI_CANG_GAN[pillars[2].zhi] ?? []).some((g) => getTenGod(dayGan, g) === '正官');
  const dayChong = [pillars[0].zhi, pillars[3].zhi].some((z) => LIU_CHONG[z] === pillars[2].zhi);
  if (dayGuan && !dayChong) {
    out.push({ verse: '因妻发官', verdict: `日支藏正官且无刑破——因妻发官`, quote: Q.K10 });
  }
  const daySha = (ZHI_CANG_GAN[pillars[2].zhi] ?? []).some((g) => getTenGod(dayGan, g) === '七杀');
  if (daySha && cnt(['食神', '伤官']) === 0) {
    out.push({ verse: '因妻致祸', verdict: `日支藏七杀而食伤无制——因妻致祸`, quote: Q.K11 });
  }
  const sha = cnt(['七杀']);
  if (wsTotal >= 55 && sha === 1 && cnt(['食神', '伤官']) >= 2) {
    out.push({ verse: '用杀返轻', verdict: `身强而七杀仅${sha}次、食伤制伏——用杀返轻多为僧道之首${FQ}`, quote: Q.K12 });
  }
  return out;
}
