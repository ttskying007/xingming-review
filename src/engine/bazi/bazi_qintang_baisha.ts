/**
 * B2183《琴堂百煞经》四柱分域煞断引擎（A 方向·八字语证实装）
 * 语料：docs/gj/txt/minghai_quanbian_juan4_qintang.txt（命海全编卷四·琴堂百煞经，B1290 采录 @~1000 语证段）。
 * 语证原文（OCR 照录）：「年上带煞，自损其身；月上带煞，必损父兄；（日）带煞，夫妻必丧；
 * （时）上带煞，子女先亡。」「羊刃之煞怕逢金，劫煞最忌火加临。亡神最忌水深临。六害重见损。
 * 隔角逢之主孤贫：孤神日上逢隔角（未申戌亥丑寅辰巳），其妻到底定生离。」「桃花咸池来深处，
 * 春花照水定生淫。」「日时带着损妻子，定于中途断弦声。命带孤辰寡宿星，妻子分至老定是孤身。」
 * 「一七之煞是亡神，为人性燥有英声。」「命坐劫杀十五年，爷娘不损是夙缘。」
 * 煞星表（年支三合局起，传统神煞口径）：劫煞/亡神/咸池/孤辰/寡宿；羊刃按年干阳刃（阴干不取）。
 * 分域：年柱煞→自身、月柱煞→父兄、日柱煞→夫妻（断弦）、时柱煞→子女。
 * 煞忌配（加重）：羊刃柱干金/劫煞柱干火/亡神柱干水。
 * 诚实不装：隔角表（OCR「未申戌亥丑寅辰巳」起法不可靠）、三刑应期季分（讹乱）、
 * 应期数字（「十五年」等限运层）、红鸾流年喜（流年层待限运批）。
 */
import type { PillarLite } from './bazi_wuxing_shidi.ts';

export interface QintangBaishaHit {
  rule: string;
  verdict: string;
  quote: string;
}

export interface QintangBaishaReport {
  hits: QintangBaishaHit[];
  /** 各柱命中的煞星（诊断面） */
  shaByPillar: { pillar: string; shas: string[] }[];
}

const SANHE_GROUP: Record<string, string> = {
  申: '申子辰', 子: '申子辰', 辰: '申子辰',
  寅: '寅午戌', 午: '寅午戌', 戌: '寅午戌',
  巳: '巳酉丑', 酉: '巳酉丑', 丑: '巳酉丑',
  亥: '亥卯未', 卯: '亥卯未', 未: '亥卯未',
};
const JIESHA: Record<string, string> = { 申子辰: '巳', 寅午戌: '亥', 巳酉丑: '寅', 亥卯未: '申' };
const WANGSHEN: Record<string, string> = { 申子辰: '亥', 寅午戌: '巳', 巳酉丑: '申', 亥卯未: '寅' };
const XIANCHI: Record<string, string> = { 申子辰: '酉', 寅午戌: '卯', 巳酉丑: '午', 亥卯未: '子' };
const GUCHEN: Record<string, string> = { 亥子丑: '寅', 寅卯辰: '巳', 巳午未: '申', 申酉戌: '亥' };
const GUASU: Record<string, string> = { 亥子丑: '戌', 寅卯辰: '丑', 巳午未: '辰', 申酉戌: '未' };
const YANGREN: Record<string, string> = { 甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子' };
const LIUHAI_PAIRS = ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'];

function shaOfPillar(p: PillarLite, yearZhi: string, yearGan: string): string[] {
  const group = SANHE_GROUP[yearZhi] ?? '';
  const season = ['亥', '子', '丑'].includes(yearZhi) ? '亥子丑'
    : ['寅', '卯', '辰'].includes(yearZhi) ? '寅卯辰'
    : ['巳', '午', '未'].includes(yearZhi) ? '巳午未' : '申酉戌';
  const shas: string[] = [];
  if (JIESHA[group] === p.zhi) shas.push('劫煞');
  if (WANGSHEN[group] === p.zhi) shas.push('亡神');
  if (XIANCHI[group] === p.zhi) shas.push('咸池');
  if (GUCHEN[season] === p.zhi) shas.push('孤辰');
  if (GUASU[season] === p.zhi) shas.push('寡宿');
  if (YANGREN[yearGan] === p.zhi) shas.push('羊刃');
  // 六害：柱支与年支成害对（年支起六害口径）
  const pair = [yearZhi + p.zhi, p.zhi + yearZhi].join('|');
  if (pair !== yearZhi + yearZhi && LIUHAI_PAIRS.some((x) => pair.includes(x))) shas.push('六害');
  return shas;
}

const DOMAIN = [
  { idx: 0, name: '年', domain: '自身', quote: '年上带煞，自损其身' },
  { idx: 1, name: '月', domain: '父兄', quote: '月上带煞，必损父兄' },
  { idx: 2, name: '日', domain: '夫妻', quote: '带煞，夫妻必丧' },
  { idx: 3, name: '时', domain: '子女', quote: '时上带煞，子女先亡' },
];

export function assessQintangBaisha(pillars: PillarLite[]): QintangBaishaReport {
  const hits: QintangBaishaHit[] = [];
  const shaByPillar: QintangBaishaReport['shaByPillar'] = [];
  if (pillars.length < 4) return { hits, shaByPillar };
  const yearZhi = pillars[0].zhi;
  const yearGan = pillars[0].gan;
  const pillarsSha = pillars.map((p) => ({ p, shas: shaOfPillar(p, yearZhi, yearGan) }));

  // 四柱分域煞断
  for (const d of DOMAIN) {
    const { p, shas } = pillarsSha[d.idx];
    if (shas.length === 0) continue;
    // 煞忌配加重判定
    let heavy = '';
    if (shas.includes('羊刃') && ['庚', '辛', '申', '酉'].some((x) => p.gan.includes(x) || p.zhi.includes(x))) heavy = '（羊刃怕逢金，加重）';
    else if (shas.includes('劫煞') && ['丙', '丁', '巳', '午'].some((x) => p.gan.includes(x) || p.zhi.includes(x))) heavy = '（劫煞最忌火加临，加重）';
    else if (shas.includes('亡神') && ['壬', '癸', '亥', '子'].some((x) => p.gan.includes(x) || p.zhi.includes(x))) heavy = '（亡神最忌水深临，加重）';
    hits.push({
      rule: `${d.name}柱带煞`,
      verdict: `${d.name}柱见煞[${shas.join('/')}]——${d.domain}之应${heavy}`,
      quote: d.quote,
    });
  }
  // 日时并带煞：断弦
  if (pillarsSha[2].shas.length > 0 && pillarsSha[3].shas.length > 0) {
    hits.push({ rule: '日时并带煞', verdict: '日时同见煞星——定于中途断弦声', quote: '日时带着损妻子，定于中途断弦声' });
  }
  // 孤辰寡宿
  const gu = pillarsSha.some((x) => x.shas.includes('孤辰'));
  const gua = pillarsSha.some((x) => x.shas.includes('寡宿'));
  if (gu && gua) {
    hits.push({ rule: '孤辰寡宿双全', verdict: '命带孤辰寡宿——妻子分至，老定是孤身', quote: '命带孤辰寡宿星，妻子分至老定是孤身' });
  }
  // 六害重见
  const haiCount = pillarsSha.filter((x) => x.shas.includes('六害')).length;
  if (haiCount >= 2) {
    hits.push({ rule: '六害重见', verdict: `六害${haiCount}见——六亲有损`, quote: '六害重见损' });
  }
  // 亡神性情
  if (pillarsSha.some((x) => x.shas.includes('亡神'))) {
    hits.push({ rule: '亡神性情', verdict: '命带亡神——为人性燥有英声', quote: '一七之煞是亡神，为人性燥有英声' });
  }
  // 命坐劫煞（年柱即命根）
  if (pillarsSha[0].shas.includes('劫煞')) {
    hits.push({ rule: '命坐劫煞', verdict: '命坐劫杀——爷娘不损是夙缘（应期属限运层不判）', quote: '命坐劫杀十五年，爷娘不损是夙缘' });
  }
  for (const d of DOMAIN) shaByPillar.push({ pillar: d.name, shas: pillarsSha[d.idx].shas });
  return { hits, shaByPillar };
}
