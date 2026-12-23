/**
 * B2337 渊海子平·宝法一二（yuanhai_ziping.txt @28978/29335：取格方法论+西山易鑑四诀）
 * 3 判（三诀映射，引语「逢官看财，逢杀看印，逢印看官」唯一）：
 *  - fengGuanKanCai：正官透干 → 逢官看财（报财星透/藏状态）
 *  - fengShaKanYin：七杀透干 → 逢杀看印（报印星透/藏状态）
 *  - fengYinKanGuan：印星透干 → 逢印看官（报官星透/藏状态）
 * 诚实不装（查重结论）：
 *  - 「月令通官，柱中遇财，财生官妙」——bazi_luoyi_fu3 财官月旺同判据域（月支藏财官）；
 *  - 「财生杀旺贫贱」——bazi_luoyi_fu3 财生杀党（玄机赋）同判据域；
 *  - 「逢印看官而遇官十有八贵」——p0_passages/source_passages 条文展示域已载（神峰通考语源）；
 *  - 格用月令方法论句（取格流程叙述，无独立输出判）。
 */
import { getTenGod, ZHI_CANG_GAN } from './bazi_engine.ts';
import { JieCaiPillar } from './bazi_lun_jiecai.ts';

export interface BaofaNote { key: string; verse: string; quote: string; verdict: string }

function starState(pillars: JieCaiPillar[], dayGan: string, names: string[]): string {
  const god = (g: string) => getTenGod(dayGan, g) || '';
  const tou = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && names.includes(god(g)));
  if (tou.length) return '透干（' + tou.join('、') + '）';
  const cang = pillars.filter((p) => (ZHI_CANG_GAN[p.zhi] || []).some((g) => names.includes(god(g))));
  if (cang.length) return '藏支（' + cang.map((p) => p.zhi).join('、') + '）';
  return '不见';
}

export function assessBaofa(pillars: JieCaiPillar[], dayGan: string): BaofaNote[] {
  const out: BaofaNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan) return out;
  const god = (g: string) => getTenGod(dayGan, g) || '';
  const gans = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  const touGuan = gans.filter((g) => god(g) === '正官');
  const touSha = gans.filter((g) => god(g) === '七杀');
  const touYin = gans.filter((g) => god(g) === '正印' || god(g) === '偏印');
  if (touGuan.length) {
    out.push({ key: 'fengGuanKanCai', verse: '宝法·逢官看财', quote: '逢官看财，逢杀看印，逢印看官', verdict: '正官透干（' + touGuan.join('、') + '）：逢官看财——财星' + starState(pillars, dayGan, ['正财', '偏财']) + '，官赖财生' });
  }
  if (touSha.length) {
    out.push({ key: 'fengShaKanYin', verse: '宝法·逢杀看印', quote: '逢官看财，逢杀看印，逢印看官', verdict: '七杀透干（' + touSha.join('、') + '）：逢杀看印——印星' + starState(pillars, dayGan, ['正印', '偏印']) + '，杀印相生' });
  }
  if (touYin.length) {
    out.push({ key: 'fengYinKanGuan', verse: '宝法·逢印看官', quote: '逢官看财，逢杀看印，逢印看官', verdict: '印星透干（' + touYin.join('、') + '）：逢印看官——官星' + starState(pillars, dayGan, ['正官']) + '，官印相生' });
  }
  return out;
}
