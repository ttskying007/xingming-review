/**
 * 紫微斗数全书·第610篇「百字千金诀」注记级实装（B2451）
 *
 * 语料：docs/gj/txt/ziwei_doushu_quanshu.txt @106820 起
 * 原文（韵文 12 句，引语唯一性预检 12/12）：
 * 「枢库坐命遇吉，富贵始终亨通；机月同梁福寿，日月左右长生；
 *   杀遇终须进退，武破吉化峥嵘；贪贞主垣性劣，昌曲入庙科名；
 *   禄存到处皆灵，最怕羊火陀铃；巨化吉宿富贵，同凶也不昌荣；
 *   魁钺扶拱发达，一生近贵功名；局中最嫌空劫，诸星不可同宫。
 *   千金断诀，莫泄愚人。」
 *
 * 判定口径（注记级、无评分，依原文自注「作为参考吧……需要看星曜入何宫以及星曜组合」）：
 * ① 枢（紫微）库（天府）坐命 + 命宫见吉（左辅/右弼/天魁/天钺/禄存）→ 富贵亨通；
 * ② 机月同梁：命宫三方四正会齐【天机、太阴、天同、天梁】≥3 → 福寿；
 * ③ 日月左右：命宫或三方有太阳/太阴，且左辅右弼会照 → 长生；
 * ④ 七杀坐命 → 进退；
 * ⑤ 武破同宫坐命 + 命宫主星吉化（禄/权/科）→ 峥嵘；
 * ⑥ 贪狼/廉贞坐命 → 性劣；
 * ⑦ 昌曲坐命且亮度庙/旺 → 科名；
 * ⑧ 禄存坐命 + 命宫见擎羊/陀罗/火星/铃星 → 怕煞；
 * ⑨ 巨门坐命化禄/权 → 富贵；会煞 ≥1 → 减福（同凶不昌荣）；
 * ⑩ 天魁/天钺会命 → 近贵；
 * ⑪ 地空/地劫坐命 → 最嫌空劫。
 * 与 ziwei_patterns 等格局模块为不同语域（韵文注记），按查重纪律并存。
 */
import type { ZiweiChart } from "./ziwei_engine.ts";
import { getSanFangSiZheng } from "./ziwei_palace_config.ts";
import { BRIGHTNESS_TABLE } from "./ziwei_stars.ts";

export interface BaiziNote {
  /** 韵文句序 1-11 */
  ordinal: number;
  /** 原文引语（逐字含语料标点风格） */
  quote: string;
  /** 注记判词 */
  verdict: string;
  /** 触发证据（星曜/宫位） */
  evidence: string;
  /** 参考性声明（原文自注） */
  note: string;
}

const JI_AUX = ['左辅', '右弼', '天魁', '天钺', '禄存'];
const SHA_JIE = ['擎羊', '陀罗', '火星', '铃星'];
const JI_HUA = ['化禄', '化权', '化科'];

export function assessBaiziQianjin(chart: ZiweiChart): BaiziNote[] {
  const notes: BaiziNote[] = [];
  const mingIdx = chart.mingGong;
  const ming = chart.palaces[mingIdx];
  if (!ming) return notes;
  const sfIdx = getSanFangSiZheng(mingIdx);
  const sfPalaces = sfIdx.map((i) => chart.palaces[i]).filter(Boolean);
  const mingMain = ming.mainStars;
  const has = (arr: string[], star: string) => arr.includes(star);
  const sfMains = sfPalaces.flatMap((p) => p.mainStars);
  const sfAux = sfPalaces.flatMap((p) => p.auxStars);
  const note = '百字千金诀注记，原文自注「作为参考」，须结合星曜入宫与组合详断';

  // ① 枢库坐命遇吉，富贵始终亨通
  if ((has(mingMain, '紫微') || has(mingMain, '天府')) && JI_AUX.some((s) => has(ming.auxStars, s))) {
    notes.push({ ordinal: 1, quote: '枢库坐命遇吉，富贵始终亨通', verdict: '紫微/天府坐命遇吉，富贵始终亨通', evidence: `命宫主星[${mingMain.join(',')}] 辅星[${ming.auxStars.join(',')}]`, note });
  }
  // ② 机月同梁福寿
  const JYTL = ['天机', '太阴', '天同', '天梁'];
  const jytlHits = JYTL.filter((s) => sfMains.includes(s));
  if (jytlHits.length >= 3) {
    notes.push({ ordinal: 2, quote: '机月同梁福寿', verdict: `机月同梁会照（${jytlHits.join('/')}），主福寿`, evidence: `命宫三方四正主星[${sfMains.join(',')}]`, note });
  }
  // ③ 日月左右长生
  const hasRiyue = sfMains.includes('太阳') || sfMains.includes('太阴');
  const hasZuoyou = has(ming.auxStars, '左辅') && has(ming.auxStars, '右弼') || sfAux.includes('左辅') && sfAux.includes('右弼');
  if (hasRiyue && hasZuoyou) {
    notes.push({ ordinal: 3, quote: '日月左右长生', verdict: '日月会左右辅弼，主长生', evidence: `三方主星含日/月，左辅右弼会照`, note });
  }
  // ④ 杀遇终须进退
  if (has(mingMain, '七杀')) {
    notes.push({ ordinal: 4, quote: '杀遇终须进退', verdict: '七杀坐命，一生进退不定', evidence: `命宫主星[${mingMain.join(',')}]`, note });
  }
  // ⑤ 武破吉化峥嵘
  if (has(mingMain, '武曲') && has(mingMain, '破军') && JI_HUA.some((h) => ming.sihua.includes(h))) {
    notes.push({ ordinal: 5, quote: '武破吉化峥嵘', verdict: '武曲破军同宫坐命遇吉化，注定有所作为', evidence: `命宫[${mingMain.join(',')}] 四化[${ming.sihua.join(',')}]`, note });
  }
  // ⑥ 贪贞主垣性劣
  if (has(mingMain, '贪狼') || has(mingMain, '廉贞')) {
    notes.push({ ordinal: 6, quote: '贪贞主垣性劣', verdict: '贪狼/廉贞坐命，性质顽劣', evidence: `命宫主星[${mingMain.join(',')}]`, note });
  }
  // ⑦ 昌曲入庙科名
  const changqu = ['文昌', '文曲'].filter((s) => has(mingMain, s) || has(ming.auxStars, s));
  const brightOk = changqu.some((s) => {
    const row = BRIGHTNESS_TABLE[s];
    return row ? ['庙', '旺'].includes(row[mingIdx]) : ming.brightness === '庙' || ming.brightness === '旺';
  });
  if (changqu.length > 0 && brightOk) {
    notes.push({ ordinal: 7, quote: '昌曲入庙科名', verdict: '昌曲入庙，主科名', evidence: `命宫昌曲[${changqu.join(',')}] 亮度[${ming.brightness}]`, note });
  }
  // ⑧ 禄存到处皆灵，最怕羊火陀铃
  if (has(ming.auxStars, '禄存')) {
    const sha = SHA_JIE.filter((s) => has(ming.shaStars, s));
    notes.push(sha.length > 0
      ? { ordinal: 8, quote: '最怕羊火陀铃', verdict: '禄存坐命遇羊火陀铃，不利', evidence: `命宫禄存 + 煞星[${sha.join(',')}]`, note }
      : { ordinal: 8, quote: '禄存到处皆灵', verdict: '禄存坐命，十二宫皆有小贵', evidence: `命宫禄存，煞星[${ming.shaStars.join(',') || '无'}]`, note });
  }
  // ⑨ 巨化吉宿富贵，同凶也不昌荣
  if (has(mingMain, '巨门') && (ming.sihua.includes('化禄') || ming.sihua.includes('化权'))) {
    const nSha = ming.shaStars.length + sfPalaces.filter((p) => p.index !== mingIdx).reduce((a, p) => a + p.shaStars.length, 0);
    notes.push(nSha > 0
      ? { ordinal: 9, quote: '同凶也不昌荣', verdict: '巨门化吉而会凶星，富贵减弱', evidence: `巨门化吉[${ming.sihua.join(',')}] 三方煞数[${nSha}]`, note }
      : { ordinal: 9, quote: '巨化吉宿富贵', verdict: '巨门化禄/权，主富贵', evidence: `巨门四化[${ming.sihua.join(',')}]`, note });
  }
  // ⑩ 魁钺扶拱发达
  const kuiyue = ['天魁', '天钺'].filter((s) => has(ming.auxStars, s) || sfAux.includes(s));
  if (kuiyue.length >= 1) {
    notes.push({ ordinal: 10, quote: '魁钺扶拱发达，一生近贵功名', verdict: '魁钺扶拱，一生近贵', evidence: `魁钺[${kuiyue.join(',')}]`, note });
  }
  // ⑪ 局中最嫌空劫
  const kongjie = ['地空', '地劫'].filter((s) => has(ming.mainStars, s) || has(ming.miscStars, s) || has(ming.shaStars, s));
  if (kongjie.length > 0) {
    notes.push({ ordinal: 11, quote: '局中最嫌空劫', verdict: '空劫同宫，诸事不利', evidence: `命宫空劫[${kongjie.join(',')}]`, note });
  }
  return notes;
}
