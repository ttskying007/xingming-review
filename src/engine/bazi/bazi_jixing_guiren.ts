// B2283 星平会海卷五·诸吉星类（节度/文星/天厨贵人）实装
// 语料：docs/gj/txt/xingping_huihai_j5_jixing_qili.txt（网络 OCR 存错讹：责=贵/卵=卯等，判据取正字、引语逐字保留）。
// 甄别：天官/福星/太极/天福/三奇/天德/月德等已装（grep 命中）不重装；生成禄/连珠禄/朝元禄/名位禄已装；
//       飞腾禄/正夹禄/双夹禄/拱禄/郊禄（互换柱对系）留后续批；黄泉急脚/黄黑二道/竹罗三限/斗限/难星/垣城/帝座（限运系）诚实不装。
// 天厨星宫映射注记：双女=巳、狮子=午、金牛=酉、天蝎=卯、人马=寅、宝瓶=子、鱼腹=亥；「戊坐阴阳」两宫不定，诚实不装戊干。

export interface GuirenNote {
  sha: string;
  verdict: string;
  quote: string;
}

const Q_JIEDU = '甲丙戊人入巳乡乙己丁壬在未当庚及壬人逢亥是癸辛遇丑最为良';
const Q_WENXING = '主文学聪明';
const Q_TIANCHU = '此是天厨注天禄令人福慧两优游此主食禄之责乃登科进禄遇之大吉';

const JIEDU: Record<string, string> = { 甲: '巳', 丙: '巳', 戊: '巳', 乙: '未', 己: '未', 丁: '未', 壬: '亥', 庚: '亥', 癸: '丑', 辛: '丑' };
const WENXING: Record<string, string> = { 庚: '申', 丙: '申', 戊: '申', 辛: '戌', 壬: '寅', 癸: '卯', 甲: '巳', 丁: '丑', 己: '丑', 乙: '亥' };
const TIANCHU: Record<string, string> = { 甲: '巳', 丙: '巳', 乙: '午', 丁: '午', 己: '酉', 庚: '亥', 癸: '卯', 壬: '寅', 辛: '子' };

export function assessJixingGuiren(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): GuirenNote[] {
  const notes: GuirenNote[] = [];
  const allZhi = pillars.map((p) => p.zhi);
  const jd = JIEDU[dayGan];
  if (jd && allZhi.includes(jd)) {
    notes.push({ sha: '节度贵人', verdict: `${dayGan}日干见${jd}，主贵显`, quote: Q_JIEDU });
  }
  const wx = WENXING[dayGan];
  if (wx && allZhi.includes(wx)) {
    notes.push({ sha: '文星贵人', verdict: `${dayGan}日干见${wx}，主文学聪明`, quote: Q_WENXING });
  }
  const tc = TIANCHU[dayGan];
  if (tc && allZhi.includes(tc)) {
    notes.push({ sha: '天厨贵人', verdict: `${dayGan}日干见${tc}（星宫映射：双女巳/狮子午/金牛酉/天蝎卯/人马寅/宝瓶子/鱼腹亥），主食禄之责乃登科进禄遇之大吉`, quote: Q_TIANCHU });
  }
  return notes;
}
