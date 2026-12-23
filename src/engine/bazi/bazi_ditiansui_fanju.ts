// B3248 滴天髓阐微·反局章机判（君赖臣生/儿能救母/母慈灭子/夫健怕妻）
// 语料：ditiansui_chanwei_clean.txt @119170-123286（卷十七下篇·反局，原文+原注+任氏曰）。
// 判据面（语例回归校准，党势口径=干数+支本气数）：
//   君赖臣生：印党（生我者干支）≥4 且 财星（我克者）透干有支根——「破其印而就其财，反生之妙」。
//   儿能救母：官杀党（克我者）≥3 且 食伤透干——「儿能救母，使官杀不伤日主」。
//   母慈灭子：印党≥4 且日主地支无强根 且 财星无气（不透或无支根）——「只得顺母之性助其子」。
//   夫健怕妻：日主坐禄刃强根 且 财党≥3 且 官杀透干——「土生金金克木，夫健怕妻，重在一健字」。
// 与 B3240 四象章互补：四象判满局比劫损益结构；本章判印旺/杀旺反生结构。不评分。
// 甄别不装：反局章「火旺逢燥土水竭」等五行颠倒余论（依赖全局流通综合评判）；岁运段（运级）。
// verdict 红线：不含寿夭字面。

export interface FanjuNote {
  key: string;
  verdict: string;
  quote: string;
  negative?: boolean;
}

const GAN_WX: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};
const ZHI_WX: Record<string, string> = {
  寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 子: '水', 亥: '水',
};
const SHENG: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' }; // key 生 value
const WO_SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const KE_WO: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
const WO_KE: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

// 日主禄刃强根：坐支本气即日主五行（甲寅/乙卯/丙午/丁巳/戊午/己巳? 己巳巳本气火不算——按火土同宫庚酉辛申壬子癸亥）
const STRONG_SEAT: Record<string, boolean> = {
  甲寅: true, 乙卯: true, 丙午: true, 丁巳: true, 戊午: true,
  庚酉: true, 辛申: true, 壬子: true, 癸亥: true,
  乙寅: true, 丙巳: true, 丁午: true, 戊巳: true, 庚申: true, 辛酉: true, 壬亥: true, 癸子: true,
};

export function assessDitiansuiFanju(pillars: Array<{ gan: string; zhi: string }>): FanjuNote[] {
  const notes: FanjuNote[] = [];
  if (pillars.length < 4) return notes;
  const dg = pillars[2].gan;
  const wx = GAN_WX[dg];
  if (!wx) return notes;
  const yin = SHENG[wx]; // 生我（印）
  const guansha = KE_WO[wx]; // 克我（官杀）
  const shishang = WO_SHENG[wx]; // 我生（食伤）
  const cai = WO_KE[wx]; // 我克（财）

  const cnt: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const p of pillars) {
    cnt[GAN_WX[p.gan]] = (cnt[GAN_WX[p.gan]] || 0) + 1;
    cnt[ZHI_WX[p.zhi]] = (cnt[ZHI_WX[p.zhi]] || 0) + 1;
  }
  const yinParty = cnt[yin];
  const caiTou = pillars.some((p, i) => i !== 2 && GAN_WX[p.gan] === cai); // 他干财透
  const caiYouGen = pillars.some((p) => ZHI_WX[p.zhi] === cai);
  const caiParty = cnt[cai];
  const shaTou = pillars.some((p, i) => i !== 2 && GAN_WX[p.gan] === guansha);
  const shaParty = cnt[guansha];
  const shiTou = pillars.some((p, i) => i !== 2 && GAN_WX[p.gan] === shishang);
  const selfRoot = cnt[wx] >= 2; // 日主干外另有同五行干或支本气

  // 君赖臣生：印党≥4 + 财透有根
  if (yinParty >= 4 && caiTou && caiYouGen) {
    notes.push({
      key: 'junlaichensheng',
      verdict: `满局${yin}印旺泛${wx}，喜${cai}透有根——君赖臣生，破印就财反生之妙`,
      quote: '君赖臣生理最微',
    });
    return notes; // 反局四判互斥结构，命中即返
  }
  // 母慈灭子：印党≥4 + 财无气 + 日主无强根
  if (yinParty >= 4 && !selfRoot && !(caiTou && caiYouGen)) {
    notes.push({
      key: 'mucimiemiezi',
      verdict: `满局${yin}而${wx}无强根，${cai}无气不可破印——母慈灭子，宜顺母之性行${wx}比劫之地`,
      quote: '母慈灭子关因异',
      negative: true,
    });
    return notes;
  }
  // 儿能救母：官杀党≥3 + 食伤透
  if (shaParty >= 3 && shiTou) {
    notes.push({
      key: 'ernengjiumu',
      verdict: `${guansha}党当权克${wx}，喜${shishang}透干——儿能救母，食伤制杀护身`,
      quote: '儿能救母泄天机',
    });
    return notes;
  }
  // 夫健怕妻：日主坐禄刃强根 + 财党≥3 + 官杀透
  if (STRONG_SEAT[dg + pillars[2].zhi] && caiParty >= 3 && shaTou) {
    notes.push({
      key: 'fujianpaqi',
      verdict: `${wx}坐禄刃而${cai}党重叠，${guansha}透得${cai}生——夫健怕妻，怕而不怕，运遇生旺扶身自出人头地`,
      quote: '夫健何为又怕妻',
    });
  }
  return notes;
}
