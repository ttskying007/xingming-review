/**
 * B2291：渊海子平《寸金搜髓论》（印净禅师）语证实装（docs/gj/txt/yuanhai_ziping.txt @29455+）
 * 判据基于：Wangshuai4D.total（身旺>=55/身弱<45，与 bazi_readings HEZHANG_RULES 同口径）
 * + 十神出现计数（年月时干+四支藏干，getTenGod 判定）+ 月支季节调候。
 * 诚实注记：十神计数为出现频次近似（非加权旺衰分），已按「诚实化原则」在 verdict 标注口径。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface CunjinNote {
  verse: string;
  verdict: string;
  quote: string;
}

export interface CunjinInput {
  wsTotal: number;
  dayGan: string;
  yueZhi: string;
  pillars: Array<{ gan: string; zhi: string }>;
}

const Q1 = '四柱专论其财官身旺财官多富贵';
const Q2 = '若还身旺财官损只是朝求暮讨儿';
const Q3 = '财官旺而日主弱运行身旺最为奇';
const Q4 = '日主旺而财官弱运入财官名利驰';
const Q5 = '日主坐下有财官月令相逢贵不难';
const Q6 = '身旺无依更迁祖不迁居死在外地';
const Q7 = '身旺印旺破财不聚';
const Q8 = '官喜露露则清高财要藏藏则丰厚';
const Q9 = '官杀太重身更强一逢制伏作贤良';
const Q10 = '身居九夏火土多相逢水济贵中和水火元来要既济管教名利振山河';
const Q11 = '生居三冬水冷金寒得火相扶莫作等閒';
const Q12 = '杀官拱印贵非轻烜赫威扬定振名';

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

export function assessCunjinSousui(inp: CunjinInput): CunjinNote[] {
  const out: CunjinNote[] = [];
  const { wsTotal, dayGan, yueZhi, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const count = (names: string[]) => {
    let n = 0;
    for (const g of [...stems, ...hidden]) if (names.includes(getTenGod(dayGan, g))) n++;
    return n;
  };
  const cai = count(['正财', '偏财']);
  const guan = count(['正官', '七杀']);
  const yin = count(['正印', '偏印']);
  const shi = count(['食神', '伤官']);
  const strong = wsTotal >= 55;
  const weak = wsTotal < 45;
  // 阈值按全盘出现次数（含藏干）：有气>=3，旺>=4/5（藏干计入导致基线抬升，故不用 2）
  const caiQi = cai >= 3;
  const guanQi = guan >= 3;
  const CAI = '财星出现' + cai + '次', GUAN = '官杀出现' + guan + '次', YIN = '印星出现' + yin + '次';

  if (strong && caiQi && guanQi) {
    out.push({ verse: '身旺财官', verdict: `${CAI}${GUAN}而日主强——身旺财官多富贵，紫袍金带（频次口径）`, quote: Q1 });
  }
  if (strong && cai < 3 && guan < 3) {
    out.push({ verse: '身旺财官损', verdict: `${CAI}${GUAN}皆损——朝求暮讨之象；运入财官乡名利可驰`, quote: Q2 });
    out.push({ verse: '身旺财官弱喜财官运', verdict: `日主旺而财官弱——运入财官名利驰`, quote: Q4 });
  }
  if (weak && cai >= 4 && guan >= 4) {    out.push({ verse: '财官旺日主弱', verdict: `${CAI}${GUAN}而日主弱——运行身旺最为奇`, quote: Q3 });
  }
  const dayHidden = ZHI_CANG_GAN[pillars[2].zhi] ?? [];
  const dayCaiGuan = dayHidden.some((g) => ['正财', '偏财', '正官', '七杀'].includes(getTenGod(dayGan, g)));
  if (dayCaiGuan) {
    out.push({ verse: '日坐财官', verdict: `日主坐下（${pillars[2].zhi}）藏财官——月令相逢贵不难`, quote: Q5 });
  }
  if (strong && cai === 0 && guan === 0 && yin < 2) {
    out.push({ verse: '身旺无依', verdict: '身旺而财官俱无印又不显——身旺无依更迁祖（或损财伤妻/过房入舍之象）', quote: Q6 });
  }
  if (strong && yin >= 3 && cai < 2) {
    out.push({ verse: '身旺印旺', verdict: `${YIN}而财星弱——身旺印旺破财不聚（有财善破/仓廪虚）`, quote: Q7 });
  }
  const guanTu = stems.some((g) => getTenGod(dayGan, g) === '正官');
  const caiGan = stems.some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g)));
  const caiHidden = hidden.some((g) => ['正财', '偏财'].includes(getTenGod(dayGan, g)));
  if (guanTu && !caiGan && caiHidden) {
    out.push({ verse: '官露财藏', verdict: '官喜露露则清高；财要藏藏则丰厚——恶隐善扬名振乡邦', quote: Q8 });
  }
  if (guan >= 5 && strong && shi >= 2) {
    out.push({ verse: '官杀重身强有制', verdict: `${GUAN}而身更强，食伤有制——一逢制伏作贤良`, quote: Q9 });
  }
  if (guanQi && yin >= 2) {
    out.push({ verse: '杀官拱印', verdict: `${GUAN}${YIN}——杀官拱印贵非轻，烜赫威扬定振名`, quote: Q12 });
  }
  const allGans = [...stems, dayGan];
  const fireEarth = allGans.filter((g) => ['火', '土'].includes(GAN_WX[g])).length
    + pillars.map((p) => p.zhi).filter((z) => ['巳', '午', '未', '辰', '戌', '丑'].includes(z)).length;
  const waterNow = allGans.some((g) => GAN_WX[g] === '水') || hidden.some((g) => GAN_WX[g] === '水');
  if (['巳', '午', '未'].includes(yueZhi) && fireEarth >= 4 && waterNow) {
    out.push({ verse: '九夏水济', verdict: '身居九夏火土多，相逢水济贵中和——水火既济管教名利振山河', quote: Q10 });
  }
  const fireNow = allGans.some((g) => GAN_WX[g] === '火') || pillars.map((p) => p.zhi).some((z) => ['巳', '午', '未'].includes(z));
  if (['亥', '子', '丑'].includes(yueZhi) && fireNow) {
    out.push({ verse: '三冬火扶', verdict: '生居三冬水冷金寒，得火相扶莫作等閒', quote: Q11 });
  }
  return out;
}
