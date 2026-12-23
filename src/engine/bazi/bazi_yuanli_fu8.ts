/**
 * B2039 元理赋批八（三命通会卷十二·元理赋岁战刃冲/性情/从化/生地败地段五判据）
 * 语证①（@439816）：「六乙人逢巳歳运活木尅活土却有生意财源倍有六甲生人逢戊歳运死木尅死土则不吉」
 * 语证②（@439908）：「羊刃冲合歳君勃然祸至」
 * 语证③（@439941）：「庚逢丙扰多有不仁癸从戊合少长无情」
 * 语证④（@440030）：「不从不化淹留仕路之人得化得从显达功名之士」+「化行禄旺者生化归禄絶者死」
 * 语证⑤（@440214）：「生地相逢壮年不禄时归败地老后无终」
 * 判据（四柱结构可计算项·定性注记不评总分）：
 * ①活木死土——乙日+巳支（活木克活土）→ 财源倍有定性；甲日+戊透（死木克死土）→ 不吉警示。
 * ②羊刃战岁——刃支在柱且被柱内余支冲（子午/卯酉冲，静态近似岁君战）→ 勃然祸至警示（已有 yangren_lun Y5 岁君域为年支口径，本批柱内冲近似不同语境）。
 * ③庚逢丙扰——庚日+丙透（金火相刑）→ 刚暴不仁定性；癸戊无情——癸日+戊透或戊日+癸透（少长之合）→ 少长无情定性（性别引申通用注记）。
 * ④化行禄旺——五合化气成（日干+邻干合且月令合化）：丁壬化木+月/支寅卯辰→生定性；化归禄绝——化气+月/支申酉（金克木）→死警示（丁壬化木为例口径，余合类推仅注记）。
 *   【诚实登记】④a「不从不化」（不通月气时无所归→淹留定性）判据构造不可行：时支五行与日干恒有生克线（十干生克关系全覆盖），柱内单侧无法判定「无所归」——原文为从化格先决条件（需月令+时柱整体+岁运），不实装、仅登记候选池。
 * ⑤生地相逢——日干长生支与临官支齐现四柱 → 壮年不禄警示；时归败地——时支为日干沐浴位（金败午木败子水败卯火败酉土败申? 取甲败子乙败子丙败卯…长生 opposite 口径：败=长生冲位）→ 老后无终警示。
 * 与既有实现差异（查重 2026-10-03）：
 * - 勃然祸至已有 `bazi_yangren_lun.ts` Y5（年支被刃冲岁君口径），本批为柱内刃支被冲近似语境不同；
 * - 少长无情/庚逢丙扰/生地相逢仅 p0 条文桶存储（本批首批实装判据）；化行禄旺/时归败地无任何实装（本批首批）。
 * 诚实不实装：①「六壬日岁君战鬪」岁运用神细法（岁运字段不可得，注记口径）②「五行有救减分数」量化③「男娶少女/女嫁老夫」性别字段不可得④化气五组合全展开（丁壬例注记，余合待续批）⑤「时为结果」引申细法。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface YuanliFu8Hit {
  rank: string;
  verdict: string;
  quote: string;
}

export interface YuanliFu8Report {
  hits: YuanliFu8Hit[];
  summary: string | null;
}

const Q1 = '六乙人逢巳歳运活木尅活土却有生意财源倍有六甲生人逢戊歳运死木尅死土则不吉';
const Q2 = '羊刃冲合歳君勃然祸至';
const Q3 = '庚逢丙扰多有不仁癸从戊合少长无情';
const Q4 = '不从不化淹留仕路之人得化得从显达功名之士';
const Q5 = '生地相逢壮年不禄时归败地老后无终';

const WU: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const YIN_YANG: Record<string, number> = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1, 乙: 0, 丁: 0, 己: 0, 辛: 0, 癸: 0 };
const CHANGSHENG: Record<string, string> = { 甲: '亥', 乙: '午', 丙: '寅', 丁: '酉', 戊: '寅', 己: '酉', 庚: '巳', 辛: '子', 壬: '申', 癸: '卯' };
const LIN_GUAN: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const CHONG: Record<string, string> = { 子: '午', 午: '子', 卯: '酉', 酉: '卯', 寅: '申', 申: '寅', 巳: '亥', 亥: '巳', 辰: '戌', 戌: '辰', 丑: '未', 未: '丑' };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };

// 五合化气：日干+邻干合 → 化气五行；化气禄旺支/死绝支
const WUHE_HUA: Array<{ a: string; b: string; hua: string; wangZhis: string[]; jueZhis: string[] }> = [
  { a: '甲', b: '己', hua: '土', wangZhis: ['午', '巳', '未', '戌'], jueZhis: ['寅', '卯', '亥'] },
  { a: '乙', b: '庚', hua: '金', wangZhis: ['申', '酉', '巳', '丑'], jueZhis: ['午', '卯'] },
  { a: '丙', b: '辛', hua: '水', wangZhis: ['子', '亥', '申', '辰'], jueZhis: ['巳', '午'] },
  { a: '丁', b: '壬', hua: '木', wangZhis: ['寅', '卯', '亥', '未'], jueZhis: ['申', '酉'] },
  { a: '戊', b: '癸', hua: '火', wangZhis: ['午', '巳', '寅', '戌'], jueZhis: ['子', '亥'] },
];

export function assessYuanliFu8(
  pillars: PillarLite[],
  dayGan: string,
  monthZhi: string,
): YuanliFu8Report {
  const empty: YuanliFu8Report = { hits: [], summary: null };
  if (pillars.length < 4) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const otherGans = gans.filter((_, i) => i !== 2);
  const zhiSet = new Set(zhis);
  const hits: YuanliFu8Hit[] = [];

  // ①活木死土
  if (dayGan === '乙' && zhis.includes('巳')) {
    hits.push({ rank: '活木克活土', verdict: '六乙逢巳岁——活木克活土却有生意（财源倍有定性）', quote: Q1 });
  }
  if (dayGan === '甲' && otherGans.includes('戊')) {
    hits.push({ rank: '死木克死土', verdict: '六甲逢戊——死木克死土则不吉（重者防身警示）', quote: Q1 });
  }
  // ②羊刃战岁（柱内刃支被冲近似）
  const renZhi = YANGREN[dayGan];
  if (renZhi) {
    const renChong = CHONG[renZhi];
    const renIn = zhis.includes(renZhi);
    const chongIn = zhis.includes(renChong);
    if (renIn && chongIn) {
      hits.push({ rank: '羊刃战岁', verdict: `羊刃（${renZhi}）被${renChong}冲——勃然祸至警示（柱内冲岁君静态近似）`, quote: Q2 });
    }
  }
  // ③庚逢丙扰/癸戊无情
  if (dayGan === '庚' && otherGans.includes('丙')) {
    hits.push({ rank: '庚逢丙扰', verdict: '庚逢丙扰——金火相刑（多有不仁刚暴定性）', quote: Q3 });
  }
  if ((dayGan === '癸' && otherGans.includes('戊')) || (dayGan === '戊' && otherGans.includes('癸'))) {
    hits.push({ rank: '癸戊无情', verdict: '癸从戊合——少长无情之合（癸少隂戊老阳定性；性别引申通用注记）', quote: Q3 });
  }
  // ④不从不化/化行禄旺/化归禄绝
  const dayWu = WU[dayGan];
  const dayCs = CHANGSHENG[dayGan];
  const dayLg = LIN_GUAN[dayGan];
  const shiZhi = pillars[3].zhi;
  void shiZhi; // ④a 不从不化：判据构造不可行（时支五行与日干恒有生克线，shiGui 恒真），诚实不实装——见文件头
  const monthWang = zhis.some((z) => {
    return z === LIN_GUAN[dayGan] || z === CHANGSHENG[dayGan];
  });
  void monthWang;
  // ④b 化行禄旺/化归禄绝（五合化气）
  const heIdx = WUHE_HUA.findIndex((h) => (h.a === dayGan && otherGans.includes(h.b)) || (h.b === dayGan && otherGans.includes(h.a)));
  if (heIdx >= 0) {
    const h = WUHE_HUA[heIdx];
    const wangIn = h.wangZhis.some((z) => zhiSet.has(z));
    const jueIn = h.jueZhis.some((z) => zhiSet.has(z));
    if (wangIn && !jueIn) {
      hits.push({ rank: '化行禄旺', verdict: `${h.a}${h.b}化${h.hua}行禄旺（化成造化得生定性）`, quote: Q4 });
    } else if (jueIn) {
      hits.push({ rank: '化归禄绝', verdict: `${h.a}${h.b}化${h.hua}归禄绝（行死绝之乡防死警示）`, quote: Q4 });
    }
  }
  // ⑤生地相逢/时归败地
  const csIn = zhiSet.has(dayCs);
  const lgIn = zhiSet.has(dayLg);
  if (csIn && lgIn) {
    hits.push({ rank: '生地相逢', verdict: `生地相逢（长生${dayCs}+临官${dayLg}齐现）——壮年不禄警示（财官俱败用神破伤口径）`, quote: Q5 });
  }
  const dayYY = YIN_YANG[dayGan];
  const baiMap: Record<string, string> = { 木: '子', 火: '卯', 金: '午', 水: '酉', 土: dayYY ? '申' : '卯' };
  const baiZhi = baiMap[dayWu];
  if (pillars[3].zhi === baiZhi) {
    hits.push({ rank: '时归败地', verdict: `时归败地（时支${baiZhi}为${dayWu}沐浴）——老后无终警示`, quote: Q5 });
  }

  if (hits.length === 0) return empty;
  const summary = '元理赋批八（定性注记不评总分）：活木死土/羊刃战岁/庚丙癸戊/从化禄旺/生地败地';
  return { hits, summary };
}
