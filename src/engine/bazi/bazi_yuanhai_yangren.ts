/**
 * B2391：渊海子平《论阳刃》@14573 2 判（非运域）
 *  - shaRenQuanBu 杀刃俱全：五阳日主+刃支现（禄前一支）+七杀透干（年月时）→「杀无刃不显，刃无杀不威；刃杀俱全，非常人有之」
 *  - renJiSanhe 刃逢三合忌：刃支现+其余二支补全刃支三合局→「忌三合」（喜忌句，凶注）
 * 查重：B1851 三命通会论阳刃总论（本质/阴干刃变/时刃/旬空）；B1759 刃头财选格；B1865 建禄沙兵。
 * 诚实不装：忌反吟伏吟/忌魁罡（结构未定）；运域句（岁运又逢之其祸非常/岁运逢杀旺转生厚福/刃旺运）；命例（庚申己卯甲寅ＸＸ）推演。
 */
export interface YangrenYHNote { verse: string; verdict: string; quote: string }

const REN: Record<string, { lu: string; ren: string; sanhe: [string, string] }> = {
  甲: { lu: '寅', ren: '卯', sanhe: ['亥', '未'] },
  丙: { lu: '巳', ren: '午', sanhe: ['寅', '戌'] },
  戊: { lu: '巳', ren: '午', sanhe: ['寅', '戌'] },
  庚: { lu: '申', ren: '酉', sanhe: ['巳', '丑'] },
  壬: { lu: '亥', ren: '子', sanhe: ['申', '辰'] },
};
const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

function isQiSha(dayGan: string, other: string): boolean {
  const keWo = ({ 木: '金', 金: '火', 火: '水', 水: '土', 土: '木' } as Record<string, string>)[WX[dayGan]];
  return WX[other] === keWo && GANS.indexOf(other) % 2 === GANS.indexOf(dayGan) % 2;
}

export function assessYuanhaiYangren(pillars: Array<{ gan: string; zhi: string }>): YangrenYHNote[] {
  const out: YangrenYHNote[] = [];
  const dayGan = pillars[2].gan;
  const cfg = REN[dayGan];
  if (!cfg) return out;
  const zhis = pillars.map((p) => p.zhi);
  const renCnt = zhis.filter((z) => z === cfg.ren).length;
  if (renCnt === 0) return out;
  const tou = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hasSha = tou.some((g) => isQiSha(dayGan, g));
  if (hasSha) {
    out.push({ verse: '杀刃俱全', verdict: '杀无刃不显，刃无杀不威！刃杀俱全，非常人有之。', quote: '杀无刃不显' });
  }
  const rest = zhis.filter((z, i) => i !== 2 || z !== cfg.ren);
  const need = cfg.sanhe;
  const restCnt = (z: string) => rest.filter((x) => x === z).length + (cfg.ren === z ? renCnt - 1 : 0);
  // 刃支三合局：三合中另一支由其余刃支充当的极端情形不计，只按其余二支补全判定
  const other1 = need[0] === cfg.ren ? renCnt - 1 : restCnt(need[0]);
  const other2 = need[1] === cfg.ren ? renCnt - 1 : restCnt(need[1]);
  if (other1 >= 1 && other2 >= 1) {
    out.push({ verse: '刃逢三合忌', verdict: '阳刃忌三合：刃支引动三合成局，凶杀愈炽。', quote: '忌三合' });
  }
  return out;
}
