/**
 * B2333 渊海子平·杂论口诀排比四句（yuanhai_ziping.txt 杂论口诀段内「彼剋我（官杀）兮贵」起）
 * 4 判：keWoGui 官杀透干（彼剋我兮贵）/ woKeFu 财星透干（我剋彼兮富）/
 *   shengWoYin 印星透干（彼生我兮仗母力）/ woShengBi 食伤透干（我生彼兮常怀逼迫）。
 * 口径：透干=年月时三干（getTenGod 十神）；各判独立命中（非互斥——原文为排比释义）。
 * 诚实不装：官怕伤/财怕劫/印綬见财愈多愈灾（dayun_full_report 条目域已载）、
 *   先贫后富/先富后贫（B2103 金鼎批十七同域）、不聚财（B2167 六十日时断域）、
 *   伤官四句（B1847 论伤官同域）、性别域（乙木太乙句）、玄断域（心高下贱/瞒心负赖等贬断）。
 */
import { getTenGod } from './bazi_engine.ts';
import { JieCaiPillar } from './bazi_lun_jiecai.ts';

export interface ZaKouNote { key: string; verse: string; quote: string; verdict: string }

export function assessZaKouJue(pillars: JieCaiPillar[], dayGan: string): ZaKouNote[] {
  const out: ZaKouNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  if (!dayGan) return out;
  const god = (g: string) => getTenGod(dayGan, g);
  const gans = [pillars[0]?.gan, pillars[1]?.gan, pillars[3]?.gan].filter((g) => g && g !== dayGan) as string[];
  const hit = (names: string[]) => gans.filter((g) => names.includes(god(g) || ''));
  const keWo = hit(['正官', '七杀']);
  if (keWo.length) out.push({ key: 'keWoGui', verse: '杂论口诀·彼剋我', quote: '彼剋我（官杀）兮贵', verdict: '官杀透干（' + keWo.join('、') + '）：彼剋我兮贵' });
  const woKe = hit(['正财', '偏财']);
  if (woKe.length) out.push({ key: 'woKeFu', verse: '杂论口诀·我剋彼', quote: '我剋彼（财）兮富', verdict: '财星透干（' + woKe.join('、') + '）：我剋彼兮富' });
  const shengWo = hit(['正印', '偏印']);
  if (shengWo.length) out.push({ key: 'shengWoYin', verse: '杂论口诀·彼生我', quote: '彼生我（印）兮以仗母力，长我精神', verdict: '印星透干（' + shengWo.join('、') + '）：彼生我兮以仗母力，长我精神' });
  const woSheng = hit(['食神', '伤官']);
  if (woSheng.length) out.push({ key: 'woShengBi', verse: '杂论口诀·我生彼', quote: '我生彼（食伤）兮，常怀逼迫', verdict: '食伤透干（' + woSheng.join('、') + '）：我生彼兮，常怀逼迫' });
  return out;
}
