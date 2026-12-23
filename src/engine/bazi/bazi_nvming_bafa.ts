/**
 * B2499：女命八法·正四法实装（《三命通会》论女命章 + 渊海子平「女命八法，纯和清贵、浊乱娼淫」同源）
 *
 * 原文判据（sanming_tonghui.txt 论女命节；渊海女命章同源互证）：
 *  - 纯：「纯者一也，如纯一官星或纯一煞星，有财有印，不值刑冲，不相混杂是也」
 *  - 和：「和者恬静也，如身柔弱，独有一位夫星，柱无冲破攻击之神，禀其中和之气则为和也」
 *  - 清：「清者洁净之称，女命或一官一煞不相混杂谓之清，要夫星得时，柱有财生官，有印助身，
 *         无一防混浊之气方为清贵」
 *  - 贵：「贵者尊荣之号，命中有官星得财气以相资……无煞女人之命一贵可作良人」
 *
 * 诚实口径：
 *  - 仅女命生效（genderScoped，B1640 女命歌同型）；性别域历批红线。
 *  - 身强弱判据用简化版（日主得令/得地计分），非全盘用神法——注记「简化身强弱」。
 *  - 浊乱娼淫四负法不实装（性别玄断域，与 B2411 诚实不装同口径；jianding_22/xiji 等条文域并存）。
 *  - 命例推演一律不装（历批口径）。
 */

export interface NvBafaNote {
  fa: string;
  hit: boolean;
  verdict: string;
  detail: string;
}

const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

/** 十神（以日干为基准，简化版：正官=克我异性，七杀=克我同性，正财=我克异性，偏财=我克同性，正印=生我异性，偏印=生我同性，食神=我生同性，伤官=我生异性，比肩/劫财） */
function shiShen(dayGan: string, other: string): string {
  const w1 = WX[dayGan], w2 = WX[other];
  const yang1 = '甲丙戊庚壬'.includes(dayGan);
  const yang2 = '甲丙戊庚壬'.includes(other);
  const same = yang1 === yang2;
  if (w2 === w1) return same ? '比肩' : '劫财';
  const shengWo: Record<string, string> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
  const woSheng: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const woKe: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const keWo: Record<string, string> = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' };
  if (keWo[w1] === w2) return same ? '七杀' : '正官';
  if (woKe[w1] === w2) return same ? '偏财' : '正财';
  if (shengWo[w1] === w2) return same ? '偏印' : '正印';
  if (woSheng[w1] === w2) return same ? '食神' : '伤官';
  return '比肩';
}

const CLASH: Record<string, string> = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };

/** 月令旺衰简化：日主五行在月支得令/得生 */
function shenQiang(monthZhi: string, dayGan: string, zhis: string[]): boolean {
  const w = WX[dayGan];
  const zc: Record<string, string[]> = {
    寅: ['甲', '丙', '戊'], 卯: ['乙'], 辰: ['戊', '乙', '癸'], 巳: ['丙', '戊', '庚'],
    午: ['丁', '己'], 未: ['己', '丁', '乙'], 申: ['庚', '壬', '戊'], 酉: ['辛'],
    戌: ['戊', '辛', '丁'], 亥: ['壬', '甲'], 子: ['癸'], 丑: ['己', '癸', '辛'],
  };
  const monthQi = (zc[monthZhi] ?? []).some((g) => WX[g] === w);
  let support = 0;
  for (const z of zhis) {
    if (z === monthZhi) continue;
    for (const g of zc[z] ?? []) {
      const ss = shiShen(dayGan, g);
      if (ss === '正印' || ss === '偏印' || ss === '比肩' || ss === '劫财') { support++; break; }
    }
  }
  return monthQi || support >= 2;
}

export function assessNvBafa(
  pillars: Array<{ gan: string; zhi: string }>,
  gender: string,
): NvBafaNote[] {
  const out: NvBafaNote[] = [];
  if (gender !== 'female') return out;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayGan = gans[2];
  // B2499 锁2 校准：三命通会原例「癸巳戊午辛酉丙申」财在支藏（巳申拱夹财库）——
  // 十神统计含地支藏干主气（官杀/财/印同口径；天干透出为「显」，支藏为「暗」不区分，注记简化）。
  const ZHI_CANG: Record<string, string> = {
    寅: '甲', 卯: '乙', 辰: '戊', 巳: '丙', 午: '丁', 未: '己',
    申: '庚', 酉: '辛', 戌: '戊', 亥: '壬', 子: '癸', 丑: '己',
  };
  const others = [0, 1, 3].map((i) => gans[i]);
  const hidden = zhis.map((z) => ZHI_CANG[z]).filter(Boolean);
  // 天干口径（「纯一官杀」「一官一煞」的「一」以透出计）与干支全口径（财印有无）
  const ssGan = others.map((g) => shiShen(dayGan, g));
  const ssAll = [...others, ...hidden.filter((_, i) => i !== 2)].map((g) => shiShen(dayGan, g));
  const guans = ssGan.filter((s) => s === '正官').length;
  const shas = ssGan.filter((s) => s === '七杀').length;
  const fuGanTotal = guans + shas;
  const fuAllTotal = ssAll.filter((s) => s === '正官' || s === '七杀').length;
  const cais = ssAll.filter((s) => s === '正财' || s === '偏财').length;
  const yins = ssAll.filter((s) => s === '正印' || s === '偏印').length;
  const shang = ssAll.filter((s) => s === '伤官').length;
  void fuAllTotal;
  const chaos: string[] = [];
  for (let a = 0; a < zhis.length; a++) for (let b = a + 1; b < zhis.length; b++) if (CLASH[zhis[a]] === zhis[b]) chaos.push(`${zhis[a]}${zhis[b]}冲`);

  // ①纯：纯一官星或纯一煞星（天干），有财有印，不值刑冲，不相混杂
  const pureGuan = guans >= 1 && shas === 0;
  const pureSha = shas >= 1 && guans === 0;
  if ((pureGuan || pureSha) && cais >= 1 && yins >= 1 && chaos.length === 0) {
    out.push({ fa: '纯', hit: true, verdict: '纯一夫星（' + (pureGuan ? '纯官' : '纯杀') + '）有财有印不值刑冲——纯法', detail: `官${guans}杀${shas}财${cais}印${yins}；冲破=无` });
  }

  // ②和：身柔弱（简化身弱），独有一位夫星（透干口径），柱无冲破
  if (!shenQiang(zhis[1], dayGan, zhis) && fuGanTotal === 1 && chaos.length === 0) {
    out.push({ fa: '和', hit: true, verdict: '身柔独有一位夫星柱无冲破——禀中和之气，和法', detail: `夫星${fuGanTotal}位（${ssGan.find((s) => s === '正官' || s === '七杀')}）；身弱（简化月令口径）` });
  }

  // ③清：一官一煞不相混杂+夫星得时（坐月令旺地简化为夫星透月干）+财生官+印助身
  if (guans === 1 && shas === 1 && cais >= 1 && yins >= 1) {
    out.push({ fa: '清', hit: true, verdict: '一官一煞不相混杂，财生官印助身——清贵之法', detail: `官杀各透1；财${cais}印${yins}` });
  }

  // ④贵：命中有官星得财气相资、无煞（「无煞女人之命一贵可作良人」）
  if (guans >= 1 && shas === 0 && cais >= 1) {
    out.push({ fa: '贵', hit: true, verdict: '官星得财气相资而局无煞——一贵可作良人，贵法', detail: `官${guans}财${cais}杀0` });
  }

  return out;
}
