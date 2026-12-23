/**
 * B2117 三命通会·元机赋批一（4 判据）
 * 语证：@452763「年冲月令离祖成家」@452779「时日对冲伤妻尅子」@452787「日通月气得祖安身」
 * @453128「金神最宜制伏」。
 * 判据：①年冲月令（年支月支六冲）②日时对冲（日支时支六冲）③日通月气（月支五行==日干五行）
 * ④金神制伏（日柱或时柱∈乙丑/己巳/癸酉 + 透丙或丁）。定性注记不评总分。
 * 诚实不实装：日被提冲断再续（提=月提细节域）；身坐休囚（与 B2111 判据⑤日时双衰絶近域，避双计）；
 * 羊刃不畏偏官（羊刃专论域 bazi_yangren_lun.ts 已有）；杂气财官刑冲则发（格局评分域）；桃花带煞（神煞复合域）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface Yuanji1Hit { rank: string; verdict: string; quote: string; }
export interface Yuanji1Report { hits: Yuanji1Hit[]; summary: string | null; }

const GAN_WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ZHI_WX: Record<string, string> = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
const JINSHEN = ['乙丑', '己巳', '癸酉'];

export function assessYuanji1(pillars: PillarLite[], dayGan: string): Yuanji1Report {
  const empty: Yuanji1Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;
  const yZ = pillars[0].zhi, mZ = pillars[1].zhi, dZ = pillars[2].zhi, hZ = pillars[3].zhi;
  const hits: Yuanji1Hit[] = [];
  // ①年冲月令
  if (CHONG[yZ] === mZ) {
    hits.push({ rank: '年冲月令', verdict: '年支' + yZ + '冲月支' + mZ + '——离祖成家', quote: '年冲月令離祖成家' });
  }
  // ②日时对冲
  if (CHONG[dZ] === hZ) {
    hits.push({ rank: '日时对冲', verdict: '日支' + dZ + '冲时支' + hZ + '——伤妻尅子', quote: '時日對衝傷妻尅子' });
  }
  // ③日通月气
  if (ZHI_WX[mZ] === GAN_WX[dayGan]) {
    hits.push({ rank: '日通月气', verdict: '日干' + dayGan + '得月支' + mZ + '同气——得祖安身', quote: '日通月氣得祖安身' });
  }
  // ④金神制伏
  const dayP = dayGan + dZ, hourP = pillars[3].gan + hZ;
  const hasHuo = pillars.some((p) => p.gan === '丙' || p.gan === '丁');
  if ((JINSHEN.includes(dayP) || JINSHEN.includes(hourP)) && hasHuo) {
    hits.push({ rank: '金神制伏', verdict: '金神柱' + (JINSHEN.includes(dayP) ? dayP : hourP) + '得丙丁制伏——最宜制伏为权', quote: '金神最宜制伏' });
  }
  if (hits.length === 0) return empty;
  const summary = '元机赋批一（定性注记不评总分）：年冲月令/日时对冲/日通月气/金神制伏';
  return { hits, summary };
}
