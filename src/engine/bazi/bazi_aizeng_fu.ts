/**
 * B2421：渊海子平《爱憎赋》@45360 3 判
 * ① wuxing_xiangsheng 五行相生：四柱天干依年→月→日→时两两顺相生 → 「五行相生兮，为孝为忠」
 * ② sizhu_douluan 四柱斗乱：四柱天干无序互克对数≥4 → 「四柱斗乱兮，不仁不义」
 * ③ rishi_muku 日时居墓库：日支与时支均为墓库（辰戌丑未）→ 「日时居墓库之中，忧多乐少」
 * 查重：B2419 造微论偏枯判（同类≥4+无克我）不同触发；B2329 论性情=五行体性域；劫刃判与 B1851/B2325 阳刃劫财域重叠——不装；珞琭子消息赋「不仁不义，庚辛与甲乙交争」另段未装（引语区分：本批用「四柱斗乱兮」长锚）。
 * 诚实不装：文辞称辨贵马学堂（神煞组合）、魁罡灵变（B2393 域）、印绶刑冲心乱身忘（刑冲印组合口径未定）、日干旺灾咎寡（旺衰口径未定）、大运流年段（运依赖）、命例推演、贵禄情因男升吉/主本当时得女扶持（性别依赖）、市廛之利/南商北旅（泛象）。
 */
export interface AizengNote { verse: string; verdict: string; quote: string }

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const MU_KU = new Set(['辰', '戌', '丑', '未']);

const KE: Record<string, string> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };

export function assessAizengFu(pillars: Array<{ gan: string; zhi: string }>): AizengNote[] {
  const out: AizengNote[] = [];
  const gans = pillars.map((p) => WX[p.gan]);
  let shengPairs = 0;
  let kePairs = 0;
  for (let i = 0; i < gans.length; i++) {
    for (let j = i + 1; j < gans.length; j++) {
      if (SHENG[gans[i]] === gans[j] || SHENG[gans[j]] === gans[i]) shengPairs++;
      if (KE[gans[i]] === gans[j] || KE[gans[j]] === gans[i]) kePairs++;
    }
  }
  const ordered = gans.slice(1).every((w, i) => SHENG[gans[i]] === w);
  if (ordered) out.push({ verse: '五行相生', verdict: '五行相生兮，为孝为忠。', quote: '五行相生兮' });
  if (kePairs >= 4) out.push({ verse: '四柱斗乱', verdict: '四柱斗乱兮，不仁不义。', quote: '四柱斗乱兮' });
  if (MU_KU.has(pillars[2].zhi) && MU_KU.has(pillars[3].zhi)) {
    out.push({ verse: '日时居墓库', verdict: '日时居墓库之中，忧多乐少。', quote: '日时居墓库' });
  }
  return out;
}
