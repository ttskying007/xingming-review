// B2285 星平会海卷五·禄互换系（飞腾禄/拱禄/交禄/夹禄/正夹禄/双夹禄）实装
// 语料：docs/gj/txt/xingping_huihai_j5_jixing_qili.txt（OCR 错讹：责=贵/蜜=禄/贯=贵，判据取正字、引语逐字保留）。
// 甄别：名位禄/生成禄/连珠禄/朝元禄已装不重装；「他仿此」泛化处仅对交禄（干对互换）与夹禄（日干禄前后支）实施。

export interface LuHuhuanNote {
  sha: string;
  verdict: string;
  quote: string;
}

const Q_FEITENG = '假如甲申甲子甲辰生人见寅只此六位此又名禄马同科大责';
const Q_GONGLU = '前后相拱只此四位是也忌见真蜜只要虚拱为贯';
const Q_JIAOLU = '甲禄在寅庚禄在申互换往来其他仿此';
const Q_JIALU = '前有卯后有丑';

const ZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const DAY_LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const FEITENG: Record<string, string> = { 甲申: '寅', 甲子: '寅', 甲辰: '寅', 庚寅: '申', 庚午: '申', 庚戌: '申' };
const GONG: Array<[string, string, string, string]> = [
  ['戊辰', '丙午', '巳', '戊辰生禄在巳丙午拱之'],
  ['丙午', '戊辰', '巳', '戊辰生禄在巳丙午拱之'],
  ['丁巳', '己未', '午', '丁巳生人见己未拱午禄'],
  ['己未', '丁巳', '午', '丁巳生人见己未拱午禄'],
];
const ZHENG_JIA: Array<[string, string]> = [['丙辰', '戊午'], ['戊午', '丙辰']];
const SHUANG_JIA: Array<[string, string]> = [['乙丑', '甲辰'], ['甲辰', '乙丑']];
const JIAO: Array<[string, string, string, string]> = [
  ['甲', '庚', '申', '寅'], ['庚', '甲', '寅', '申'],
  ['乙', '辛', '酉', '卯'], ['辛', '乙', '卯', '酉'],
  ['丙', '壬', '亥', '巳'], ['壬', '丙', '巳', '亥'],
  ['丁', '癸', '子', '午'], ['癸', '丁', '午', '子'],
];

export function assessLuHuhuan(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): LuHuhuanNote[] {
  const notes: LuHuhuanNote[] = [];
  const gz = pillars.map((p) => `${p.gan}${p.zhi}`);
  const allZhi = pillars.map((p) => p.zhi);
  // 飞腾禄（禄马同乡）：六组年柱+柱见禄支
  for (const [yz, lu] of Object.entries(FEITENG)) {
    if (gz[0] === yz && allZhi.includes(lu)) {
      notes.push({ sha: '飞腾禄（禄马同乡）', verdict: `${yz}生人见${lu}，又名禄马同乡大贵`, quote: Q_FEITENG });
      break;
    }
  }
  // 拱禄：柱对虚拱，忌见真禄
  for (const [a, b, luZhi, note] of GONG) {
    if (gz.includes(a) && gz.includes(b)) {
      const zhenLu = allZhi.includes(luZhi);
      notes.push({ sha: '拱禄', verdict: `${note}，${zhenLu ? '柱见真禄降级（虚拱为贵忌见真禄）' : '虚拱为贵'}`, quote: Q_GONGLU });
      break;
    }
  }
  // 交禄：两柱干支互换禄位
  for (const [ga, gb, za, zb] of JIAO) {
    const hitA = gz.some((g, i) => g[0] === ga && g[1] === za);
    const hitB = gz.some((g, i) => g[0] === gb && g[1] === zb);
    if (hitA && hitB) {
      notes.push({ sha: '交禄（郊禄）', verdict: `${ga}${za}与${gb}${zb}互换禄位往来`, quote: Q_JIAOLU });
      break;
    }
  }
  // 夹禄：日干禄支前后支俱见
  const lu = DAY_LU[dayGan];
  if (lu) {
    const li = ZHI12.indexOf(lu);
    const prev = ZHI12[(li + 11) % 12];
    const next = ZHI12[(li + 1) % 12];
    if (allZhi.includes(prev) && allZhi.includes(next)) {
      notes.push({ sha: '夹禄', verdict: `${dayGan}日干禄在${lu}，前有${next}后有${prev}夹之`, quote: Q_JIALU });
    }
  }
  // 正夹禄/双夹禄：原文专列柱对
  for (const [a, b] of ZHENG_JIA) {
    if (gz.includes(a) && gz.includes(b)) {
      notes.push({ sha: '正夹禄', verdict: `${a}与${b}，丙戊禄在巳辰午夹之，或戊午日见丙辰时尤妙`, quote: Q_JIALU });
      break;
    }
  }
  for (const [a, b] of SHUANG_JIA) {
    if (gz.includes(a) && gz.includes(b)) {
      notes.push({ sha: '双夹禄', verdict: `${a}与${b}，甲禄在寅乙禄在卯前有辰后有丑两禄俱夹`, quote: Q_JIALU });
      break;
    }
  }
  return notes;
}
