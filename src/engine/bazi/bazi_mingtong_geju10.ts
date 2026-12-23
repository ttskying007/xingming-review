/**
 * B2001 明通赋·格局十篇批（三命通会·明通赋【东海徐子平撰易水万育吾解】第十二段）
 * 语证①（@428541）：「官坐刃头终被刑贵压三刑须执政」
 *   （注：如甲日见辛卯月及辛卯时官不得令反被卯中丁火伤尅岁运又见定然遭刑……遇刃年终凶是羊刃最坏造化也；
 *    贵压三刑乃命中犯三刑虽凶若得一个天乙贵人正照生旺得时反主掌典刑政可専征伐）
 * 语证②（@428660）：「德葢七煞必是安禅之士花迎六合岂非淫荡之人」
 *   （注：徳即天月德乃慈善神也七煞乃孤辰煞也徳葢七煞主人有道徳因道德而生富贵；
 *    花即桃花煞六合乃多情煞花迎六合主好色……戊子生人见癸丑乃支干交合为滚浪桃花四柱子午卯酉为遍野桃花）
 * 语证③（@428860）：「孤寡双全带官印当膺住持无则只为道行」
 *   （注：孤辰寡宿二煞怕双逢叠见只一位不论带官印在上虽为僧道亦贵……命例甲戌戊辰庚辰丙子）
 * 判据（四柱结构可计算项）：
 * ①官坐刃头——官星透干+日支或时支=阳日干刃位（甲卯/丙午/戊午/庚酉/壬子）→ 终被刑凶断
 * ②贵压三刑——命中犯三刑（寅巳申/丑戌未/子卯全）+天乙贵人透干或贵支同柱 → 反主执政贵断
 * ③德盖七煞——天德或月德落柱+七煞透干 → 安禅之士（道德生富贵）
 * ④花迎六合——桃花支（寅午戌见卯/申子辰见酉/巳酉丑见午/亥卯未见子，以年支或日支起）+月日时支与其支六合 → 淫荡之人断
 * ⑤孤寡带印——孤辰寡宿双全（年支起：亥子丑见寅为孤戌为寡；寅卯辰见巳孤丑寡；巳午未见申孤辰寡；
 *   申酉戌见亥孤未寡）+官印透干 → 当膺住持贵断；无官印则只道行
 * 诚实不实装：①岁运又见遭刑细法；②滚浪桃花/遍野桃花（支干交合戊子癸丑另批）；③控邀隔角/吞防空亡段（另批）；
 * ④财印双伤骨肉论/纯耗纯刃段（另批）；⑤命例推演扩展（甲戌戊辰庚辰丙子等）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface MingTongGj10Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface MingTongGj10Report {
  hits: MingTongGj10Hit[];
  summary: string | null;
}

const Q1 = '官坐刃头终被刑贵压三刑须执政';
const Q2 = '德葢七煞必是安禅之士花迎六合岂非淫荡之人';
const Q3 = '孤寡双全带官印当膺住持无则只为道行';

const CANG: Record<string, string> = {
  子: '癸', 丑: '己', 寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙',
  午: '丁', 未: '己', 申: '庚', 酉: '辛', 戌: '戊', 亥: '壬',
};
const ZHU: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const YY: Record<string, boolean> = { 甲: true, 丙: true, 戊: true, 庚: true, 壬: true, 乙: false, 丁: false, 己: false, 辛: false, 癸: false };
// 阳日干刃位（帝旺）
const REN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
// 天乙贵人支（甲戊庚丑未/乙己子申/丙丁亥酉/壬癸巳卯/辛午寅）
const TIAN_YI: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'],
  辛: ['午', '寅'],
};
// 六合
const LIUHE: Record<string, string> = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
// 桃花：三合局旺支（依年支/日支起）
function taohua(z: string): string | null {
  const g = (set: string[], hua: string) => (set.includes(z) ? hua : null);
  return g(['寅', '午', '戌'], '卯') || g(['申', '子', '辰'], '酉') || g(['巳', '酉', '丑'], '午') || g(['亥', '卯', '未'], '子');
}
// 孤辰寡宿（年支起）
function guGua(nianZhi: string): { gu: string | null; gua: string | null } {
  if (['亥', '子', '丑'].includes(nianZhi)) return { gu: '寅', gua: '戌' };
  if (['寅', '卯', '辰'].includes(nianZhi)) return { gu: '巳', gua: '丑' };
  if (['巳', '午', '未'].includes(nianZhi)) return { gu: '申', gua: '辰' };
  if (['申', '酉', '戌'].includes(nianZhi)) return { gu: '亥', gua: '未' };
  return { gu: null, gua: null };
}

function ss(dayGan: string, other: string): string {
  const dw = ZHU[dayGan];
  const ow = ZHU[other];
  const same = YY[dayGan] === YY[other];
  if (ow === dw) return same ? '比肩' : '劫财';
  if (SHENG[ow] === dw) return same ? '偏印' : '正印';
  if (SHENG[dw] === ow) return same ? '食神' : '伤官';
  if (KE[ow] === dw) return same ? '七煞' : '正官';
  if (KE[dw] === ow) return same ? '偏财' : '正财';
  return same ? '比肩' : '劫财';
}

export function assessMingTongGeJu10(
  pillars: PillarLite[],
  dayGan: string,
  _monthZhi: string,
): MingTongGj10Report {
  const empty: MingTongGj10Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const ssList = otherGans.map((g) => ss(dayGan, g));
  const has = (name: string) => ssList.includes(name);

  const hits: MingTongGj10Hit[] = [];
  const zhiSet = new Set(zhis);

  // ①官坐刃头：官透+月支/日支/时支=刃位（注：甲日见辛卯月及辛卯时）
  const renZhi = REN[dayGan];
  const renHitIdx = renZhi ? [1, 2, 3].find((i) => zhis[i] === renZhi) : undefined;
  if (has('正官') && renHitIdx !== undefined) {
    hits.push({
      rank: '官坐刃头',
      verdict: `官坐刃头——官星透干+${renHitIdx === 1 ? '月' : renHitIdx === 2 ? '日' : '时'}支${renZhi}为${dayGan}刃位（官不得令反被刃支伤尅终被刑；遇刃年终凶）`,
      quote: Q1,
    });
  }

  // ②贵压三刑：三刑全（寅巳申或丑戌未或子卯全）+天乙贵人透支
  const sanXingSets = [['寅', '巳', '申'], ['丑', '戌', '未']];
  const xingQuan = sanXingSets.some((s) => s.every((z) => zhiSet.has(z))) || (zhiSet.has('子') && zhiSet.has('卯'));
  const tianYiZhi = TIAN_YI[dayGan] || [];
  const guiZai = tianYiZhi.some((z) => zhiSet.has(z));
  if (xingQuan && guiZai) {
    hits.push({
      rank: '贵压三刑',
      verdict: `贵压三刑——命中犯三刑+天乙贵人（${dayGan}贵在${tianYiZhi.join('/')}）正照（虽凶反主掌典刑政可専征伐）`,
      quote: Q1,
    });
  }

  // ③德盖七煞：天德或月德落柱+七煞透（简化口径：月德=月支三合旺干透于他柱；天德表正月丁二月申三月壬四月辛五月亥六月甲七月癸八月寅九月丙十月乙十一月巳十二月庚）
  const monthZhi = zhis[1];
  const TIAN_DE: Record<string, string> = { 寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲', 申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚' };
  const yueDeGan: Record<string, string> = { 寅午戌: '丙', 申子辰: '壬', 亥卯未: '甲', 巳酉丑: '庚' };
  let deZai = false;
  const tdKey = TIAN_DE[monthZhi];
  if (tdKey && (otherGans.includes(tdKey) || zhiSet.has(tdKey))) deZai = true;
  for (const k of Object.keys(yueDeGan)) {
    if (k.includes(monthZhi) && otherGans.includes(yueDeGan[k])) deZai = true;
  }
  if (deZai && has('七煞')) {
    hits.push({
      rank: '德盖七煞',
      verdict: `德盖七煞——天德/月德落柱+七煞透干（德乃慈善神煞乃孤辰：主有道德因道德而生富贵安禅之士）`,
      quote: Q2,
    });
  }

  // ④花迎六合：桃花支在柱+他支与之六合
  const thFrom = [zhis[0], zhis[2]].map((z) => taohua(z)).filter(Boolean) as string[];
  if (thFrom.length > 0) {
    const thSet = new Set(thFrom);
    const heHit = zhis.some((z) => thSet.has(LIUHE[z]));
    if (heHit) {
      hits.push({
        rank: '花迎六合',
        verdict: `花迎六合——桃花支（${thFrom.join('/')}）在柱+支六合相迎（桃花煞多情煞：主好色歌唱非端士）`,
        quote: Q2,
      });
    }
  }

  // ⑤孤寡带印：孤辰寡宿双全+官印透
  const gg = guGua(zhis[0]);
  if (gg.gu && gg.gua && zhiSet.has(gg.gu) && zhiSet.has(gg.gua)) {
    const hasGuanYin = has('正官') || has('正印') || has('偏印');
    hits.push({
      rank: '孤寡带印',
      verdict: `孤寡双全——孤辰${gg.gu}+寡宿${gg.gua}齐见${hasGuanYin ? '+官印透干（当膺住持虽为僧道亦贵）' : '（无官印只平常道行）'}`,
      quote: Q3,
    });
  }

  if (hits.length === 0) return empty;
  const summary =
    '明通赋格局十篇（定性注记不评总分）：官坐刃头/贵压三刑/德盖七煞/花迎六合/孤寡带印';
  return { hits, summary };
}
