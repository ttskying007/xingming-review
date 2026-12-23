/**
 * B2167 三命通会·四言独歩批三（5 判据·结构域·【身弱】段）
 * 语证：@463750~ 段——①「壬寅壬戌　阳土透出　不混官星　福崇显禄」（日柱∈{壬寅,壬戌}+戊透+己不透）
 * ②「戊寅日主　何愁煞旺　露火成名　水来漂荡」（日柱戊寅+庚透+丙或丁透；水漂荡不评）
 * ③「庚午日主　支火炎炎　见土取贵　见水为嫌」（日柱庚午：土透水不透→取贵；水透土不透→嫌；同透不评）
 * ④「辛酉八月　未时受生　人命遇此　平生多防」（日柱辛酉+月支酉+时支未）
 * ⑤「丁酉隂柔　不愁多水　比肩透露　格中最忌」（日柱丁酉+年月时丁透；多水不评）。
 * 勘误（B2165 r3）：时柱庚酉非六十甲子（构造疏失），判据逻辑不受影响，合法修正例为庚戌。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';
import { shiShen } from './bazi_jingfang_1.ts';

export interface Siyandu3Hit { rank: string; verdict: string; quote: string; }
export interface Siyandu3Report { hits: Siyandu3Hit[]; summary: string | null; }

export function assessSiyandu3(pillars: PillarLite[], dayGan: string): Siyandu3Report {
  const empty: Siyandu3Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const hits: Siyandu3Hit[] = [];
  const push = (rank: string, verdict: string, quote: string) => hits.push({ rank, verdict, quote });
  const dayGZ = pillars[2].gan + pillars[2].zhi;
  const gans = pillars.map((p) => p.gan);
  const others = gans.filter((g, i) => i !== 2);
  // ① 壬寅壬戌阳土透
  if ((dayGZ === '壬寅' || dayGZ === '壬戌') && others.includes('戊') && !others.includes('己')) {
    push('壬寅壬戌阳土透', '壬寅壬戌，阳土透出不混官星，福崇显禄（戊透己不透）', '壬寅壬戌　阳土透出　不混官星　福崇显禄');
  }
  // ② 戊寅煞印
  if (dayGZ === '戊寅' && others.includes('庚') && (others.includes('丙') || others.includes('丁'))) {
    push('戊寅煞印', '戊寅日主，何愁煞旺，露火成名（庚煞透而火印露）', '戊寅日主　何愁煞旺　露火成名　水来漂荡');
  }
  // ③ 庚午见土/见水
  if (dayGZ === '庚午') {
    const hasTu = others.some((g) => g === '戊' || g === '己');
    const hasShui = others.some((g) => g === '壬' || g === '癸');
    if (hasTu && !hasShui) {
      push('庚午见土取贵', '庚午日主支火炎炎，见土取贵', '庚午日主　支火炎炎　见土取贵　见水为嫌');
    } else if (hasShui && !hasTu) {
      push('庚午见水为嫌', '庚午日主支火炎炎，见水为嫌', '庚午日主　支火炎炎　见土取贵　见水为嫌');
    }
  }
  // ④ 辛酉八月未时
  if (dayGZ === '辛酉' && pillars[1].zhi === '酉' && pillars[3].zhi === '未') {
    push('辛酉未时', '辛酉八月未时受生，人命遇此平生多防', '辛酉八月　未时受生　人命遇此　平生多防');
  }
  // ⑤ 丁酉忌比肩
  if (dayGZ === '丁酉' && others.includes('丁')) {
    push('丁酉忌比肩', '丁酉隂柔，比肩透露格中最忌', '丁酉隂柔　不愁多水　比肩透露　格中最忌');
  }
  const summary = hits.length > 0 ? '四言独歩批三命中 ' + hits.length + ' 条（B2167 简化口径）' : null;
  return { hits, summary };
}
