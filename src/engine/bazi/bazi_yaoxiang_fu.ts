/**
 * B2299：渊海子平《妖祥赋》语证实装（docs/gj/txt/yuanhai_ziping.txt @33350-34250）
 * 判据：十神频次（年月时干+四支藏干）+ Wangshuai4D.total + 六冲三刑 + 五合 + 禄/驿马 + 特殊格条件组。
 * 诚实不装（大运/流年依赖）：伤官年运到官乡、阳刃冲合岁君运临祸至、丁日辛年运逢戊贵、身弱喜旺运/身强爱杀乡；
 * （条件过泛）五行正贵忌刑冲、四柱喜三合六合、观无合有合、天冲地击/阴错阳差/劫先财后、后杀剋前。
 */
import { ZHI_CANG_GAN, getTenGod } from './bazi_engine.ts';

export interface YaoxiangNote { verse: string; verdict: string; quote: string; }
export interface YaoxiangInput { wsTotal: number; dayGan: string; pillars: Array<{ gan: string; zhi: string }>; }

const Q = {
  Y1: '辰戌魁罡忌官星怕逢七杀',
  Y2: '金神日刃喜七杀而忌刑冲',
  Y3: '时上偏官要制伏弱身强官',
  Y4: '甲见己时偏财运喜财乡',
  Y5: '乙逢申位忌见刑冲',
  Y6: '日时归禄官逢有祸',
  Y7: '贪合忘杀身旺时福',
  Y8: '官藏杀见有制伏亦自辉煌',
  Y9: '官见杀藏身弱后终见波渣',
  Y10: '后杀剋年父母早丧',
  Y11: '马入妻宫必得能家之妇',
  Y12: '辛亥多逢丑地怕填实不喜官星',
  Y13: '庚遇申子辰乃井栏叉又谓之入局忌丙丁愁巳午',
  Y14: '辛日戊子时忌子多怕日相冲',
  Y15: '戊见申时怕甲丙亦忌寅卯',
  Y16: '癸到艮山怕庚辛忌逢戊土',
};
const WUHE: Array<[string, string]> = [['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']];
const LIU_CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const SAN_XING: string[][] = [['寅', '巳', '申'], ['丑', '戌', '未'], ['子', '卯']];
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const KUI_GANG = ['庚辰', '庚戌', '壬辰', '戊戌'];
const JIN_SHEN = ['乙丑', '己巳', '癸酉'];

export function assessYaoxiangFu(inp: YaoxiangInput): YaoxiangNote[] {
  const out: YaoxiangNote[] = [];
  const { wsTotal, dayGan, pillars } = inp;
  if (!pillars || pillars.length < 4) return out;
  const stems = [pillars[0].gan, pillars[1].gan, pillars[3].gan];
  const hidden: string[] = [];
  for (const p of pillars) for (const cg of ZHI_CANG_GAN[p.zhi] ?? []) hidden.push(cg);
  const cnt = (names: string[]) => [...stems, ...hidden].filter((g) => names.includes(getTenGod(dayGan, g))).length;
  const FQ = '（频次口径）';
  const dayGZ = dayGan + pillars[2].zhi;
  const zhis = pillars.map((p) => p.zhi);
  const hasChong = zhis.some((z, i) => zhis.some((z2, j) => i < j && LIU_CHONG[z] === z2));
  const hasXing = zhis.some((z, i) => zhis.some((z2, j) => i < j && SAN_XING.some((t) => t.includes(z) && t.includes(z2))));
  const guanCnt = cnt(['正官']);
  const shaCnt = cnt(['七杀']);
  const shiShang = cnt(['食神', '伤官']);

  if (KUI_GANG.includes(dayGZ) && guanCnt + shaCnt >= 1) {
    out.push({ verse: '魁罡忌官杀', verdict: `${dayGZ}日魁罡而官杀${guanCnt + shaCnt}次——辰戌魁罡忌官星怕逢七杀${FQ}`, quote: Q.Y1 });
  }
  if (getTenGod(dayGan, pillars[3].gan) === '七杀') {
    const zhi = shiShang >= 1 ? `食伤${shiShang}次制伏得宜` : '无食伤制伏而身弱官强';
    out.push({ verse: '时上偏官', verdict: `时干七杀，${zhi}——时上偏官要制伏弱身强官`, quote: Q.Y3 });
  }
  if (dayGan === '甲' && pillars[3].gan === '己') {
    out.push({ verse: '甲见己时', verdict: `甲日时干己（偏财归时/甲己合）——甲见己时偏财运喜财乡（运段诚实不装，仅注财归时位）`, quote: Q.Y4 });
  }
  if (dayGan === '乙' && zhis.includes('申')) {
    out.push({ verse: '乙逢申位', verdict: `乙日支见申${hasChong || hasXing ? '，且刑冲现——忌见刑冲' : '，虽无刑冲亦当防忌'}——乙逢申位忌见刑冲`, quote: Q.Y5 });
  }
  const shaGan = [pillars[0].gan, pillars[1].gan, pillars[3].gan].find((g) => getTenGod(dayGan, g) === '七杀');
  if (shaGan && wsTotal >= 55) {
    const idx = [pillars[0].gan, pillars[1].gan, pillars[3].gan].indexOf(shaGan);
    const neighbor = idx === 0 ? pillars[1].gan : pillars[idx].gan;
    const heWith = WUHE.some(([a, b]) => (shaGan === a && [dayGan, neighbor].includes(b)) || (shaGan === b && [dayGan, neighbor].includes(a)));
    if (heWith) out.push({ verse: '贪合忘杀', verdict: `七杀（${shaGan}干）被合而身旺（${wsTotal}）——贪合忘杀身旺时福福禄增加`, quote: Q.Y7 });
  }
  const guanHiddenOnly = (ZHI_CANG_GAN[pillars[2].zhi] ?? []).some((g) => getTenGod(dayGan, g) === '正官') && !stems.some((g) => getTenGod(dayGan, g) === '正官');
  const shaOnStem = stems.some((g) => getTenGod(dayGan, g) === '七杀');
  if (guanHiddenOnly && shaOnStem && shiShang >= 1) {
    out.push({ verse: '官藏杀见', verdict: `官藏支杀透干而食伤制伏——官藏杀见有制伏亦自辉煌`, quote: Q.Y8 });
  }
  const guanOnStem = stems.some((g) => getTenGod(dayGan, g) === '正官');
  const shaHidden = hidden.some((g) => getTenGod(dayGan, g) === '七杀');
  if (guanOnStem && shaHidden && wsTotal < 45) {
    out.push({ verse: '官见杀藏', verdict: `官透干杀藏支而身弱（${wsTotal}）——官见杀藏身弱后终见波渣`, quote: Q.Y9 });
  }
  const yearGan = pillars[0].gan;
  const shaOfYear = stems.filter((g) => getTenGod(yearGan, g) === '七杀');
  if (shaOfYear.length >= 1) {
    out.push({ verse: '后杀剋年', verdict: `后柱七杀（${shaOfYear[0]}）剋年干（${yearGan}）——后杀剋年父母早丧`, quote: Q.Y10 });
  }
  const yima = { 申: '寅', 寅: '申', 巳: '亥', 亥: '巳' }[pillars[0].zhi] ?? '';
  if (yima && pillars[2].zhi === yima) {
    out.push({ verse: '马入妻宫', verdict: `日支坐驿马（${yima}）——马入妻宫必得能家之妇`, quote: Q.Y11 });
  }
  void guanCnt; void FQ;
  return out;
}
