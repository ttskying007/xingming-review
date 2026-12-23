/**
 * B2443：《渊海子平·珞琭子消息赋》@53570 装 6 判
 * （背禄逐马 B1999/B2031、禄马同乡 B2071、天元一气 B2163、生月带禄 B2369、
 *   勾陈得位/玄武当权 B2071 均已装不重装）
 * ①身旺鬼绝：同我+印 ≥5 且官杀==0 →「身旺鬼绝，虽破命而长生」
 * ②鬼旺身衰：官杀≥4 且同我+印≤2 且月支为日干建禄位 →「鬼旺身衰，逢建禄而寿夭」
 * ③小盈大亏：财星透干≥1 且比劫（干+支主气）≥2 →「小盈大亏，恐是劫财之地」
 * ④庚辛临于甲乙：日干甲/乙 + 干见庚/辛≥1 且官杀全计≤2 →「庚辛临于甲乙，君子可以求官」
 * ⑤木人困于金乡：日干甲/乙 + 金（干+支主气）全计≥4 →「木人困于金乡，寅深卯浅」
 *   （寅深卯浅细分：甲日金困更深、乙日稍浅——落 verdict 注记，不另拆判）
 * ⑥木气盛而仁昌 / 庚辛亏而义寡：日干木且木全计≥5 且金≤2 → 仁昌；
 *   日干金且金全计≤2 → 义寡。
 * 计数口径：干 1+支主气 1，日干本身不计（同 B2441/B2427/B2437）。
 * 诚实不装：如蛇在灰如鱔在尘（绝处建贵需长生表）、八孤五墓/六虚空亡方位、
 *   阴男阳女元辰出入、返吟伏吟/天冲地击（运岁依赖）、大吉小吉/天罡天魁/从魁
 *   苍龙/天冲昴胃（神煞月将）、丙寅丁卯秋天保持（纳音+节候）、宅墓丧吊勾绞
 *   元亡、四杀五鬼六害七伤、扳鞍践禄（神煞）、公明季玉景纯仲舒（引典玄辞）。
 */
export interface XiaoxiHit { verse: string; verdict: string; quote: string }

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
// 建禄位：日干临官之支
const LU_ZHI: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

export function assessXiaoxiFu(pillars: Array<{ gan: string; zhi: string }>): XiaoxiHit[] {
  const out: XiaoxiHit[] = [];
  if (pillars.length < 4) return out;
  const dayWx = GAN_WX[pillars[2].gan];
  if (!dayWx) return out;
  const cells: { w: string; isGan: boolean }[] = [];
  for (let i = 0; i < 4; i++) {
    const p = pillars[i];
    cells.push({ w: GAN_WX[p.gan], isGan: true });
    cells.push({ w: ZHI_WX[p.zhi], isGan: false });
  }
  let guansha = 0, cai = 0, yin = 0, bijie = 0;
  let guanshaGan = 0, caiGan = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 2; j++) {
      const c = cells[i * 2 + j];
      if (!c || !c.w) continue;
      if (i === 2 && j === 0) continue; // 日干本身不计
      const w = c.w;
      if (KE[w] === dayWx) { guansha++; if (c.isGan) guanshaGan++; }
      else if (KE[dayWx] === w) { cai++; if (c.isGan) caiGan++; }
      else if (SHENG[w] === dayWx) yin++;
      else if (w === dayWx) bijie++;
    }
  }
  const shen = bijie + yin; // 同我+印
  const jinAll = cells.filter((c, i) => !(i === 4) && c.w && c.w === '金').length;
  const muAll = cells.filter((c, i) => !(i === 4) && c.w && c.w === '木').length;
  const dayGan = pillars[2].gan;
  if (shen >= 5 && guansha === 0) {
    out.push({ verse: '身旺鬼绝，虽破命而长生', verdict: '身旺鬼绝，虽破命而长生', quote: '身旺鬼绝，虽破命而长生' });
  }
  if (guansha >= 4 && shen <= 2 && pillars[1].zhi === LU_ZHI[dayGan]) {
    out.push({ verse: '鬼旺身衰逢建禄', verdict: '鬼旺身衰，逢建禄而寿夭', quote: '鬼旺身衰，逢建禄而寿夭' });
  }
  if (caiGan >= 1 && bijie >= 2) {
    out.push({ verse: '小盈大亏恐是劫财', verdict: '小盈大亏，恐是劫财之地', quote: '小盈大亏，恐是劫财之地' });
  }
  if ((dayGan === '甲' || dayGan === '乙') && guanshaGan >= 1 && guansha <= 2) {
    out.push({ verse: '庚辛临于甲乙', verdict: '君子可以求官', quote: '庚辛临于甲乙，君子可以求官' });
  }
  if ((dayGan === '甲' || dayGan === '乙') && jinAll >= 4) {
    const dep = dayGan === '甲' ? '甲（寅）深，受困尤甚' : '乙（卯）浅，受困稍缓';
    out.push({ verse: '木人困于金乡', verdict: '木人困于金乡（' + dep + '）', quote: '木人困于金乡，寅深卯浅' });
  }
  if ((dayGan === '甲' || dayGan === '乙') && muAll >= 5 && jinAll <= 2) {
    out.push({ verse: '木气盛而仁昌', verdict: '木气盛而仁昌', quote: '木气盛而仁昌' });
  }
  if ((dayGan === '庚' || dayGan === '辛') && jinAll <= 1) {
    out.push({ verse: '庚辛亏而义寡', verdict: '庚辛亏而义寡', quote: '庚辛亏而义寡' });
  }
  return out;
}
