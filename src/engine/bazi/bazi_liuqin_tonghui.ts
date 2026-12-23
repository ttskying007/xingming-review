/**
 * B2503：三命通会《论六亲》章语证实装（docs/gj/txt/sanming_tonghui.txt 论六亲节）
 *
 * 原文判据：
 *  - 女命取用：「女人取用与男不同，我生者为子，克我者为夫，生我夫者为姑，克我姑者为公」
 *  - 男命子女：「六甲娶巳为妻，甲己合而生庚辛为子，男取克干为嗣，女取干生为息」
 *    （甲以庚金为男=七杀、辛金为女=正官——官杀为子女星）
 *  - 宫位四柱：「以年为祖业，月为父母兄弟门户，日为妻妾己身，时为子息，须看四柱之中
 *    父母兄弟妻子星居何地，论旺相休囚而言其吉凶」
 *  - 六亲星居地：「父母星坐长生旺库禄马贵人之地，则主父母富贵福寿荣耀；如坐空刑克煞
 *    死亡衰败交并之地，则主父母贫薄破伤刑夭」
 *  - 夫妇和鸣：「阳见阳多无情，阴见阳则夫妇和鸣」（女命日主与夫星阴阳异同）
 *
 * 异说登记不混：「食神为子，伤官为女」（或曰，阴阳各生）与官杀为子女（男取克干）两说并存，
 * 输出各自注记，不混判。
 * 诚实不装：十干六亲变化全表（甲己合生庚辛…逐干推演，依赖合化体系全链）；命例推演。
 */

export interface LiuqinTonghuiNote {
  item: string;      // 六亲项（姑/公/子息/宫位/夫妇和鸣…）
  verdict: string;   // 判语
  detail: string;    // 取用依据
}

const YANG = '甲丙戊庚壬';

function isYang(gan: string): boolean {
  return YANG.includes(gan);
}

/** 长生十二宫简化：长生/帝旺/库判（仅取长生平旺库三态，其余归中性） */
const CHANGSHENG: Record<string, string> = {
  甲: '亥', 丙: '寅', 戊: '寅', 庚: '巳', 壬: '申',
  乙: '午', 丁: '酉', 己: '酉', 辛: '子', 癸: '卯',
};
const DIWANG: Record<string, string> = {
  甲: '卯', 丙: '午', 戊: '午', 庚: '酉', 壬: '子',
  乙: '寅', 丁: '巳', 己: '巳', 辛: '亥', 癸: '申',
};
const KU: Record<string, string> = {
  木: '未', 火: '戌', 金: '丑', 水: '辰', 土: '戌',
};
const WX: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

function starLocation(gan: string, zhis: string[]): string {
  let best = '中性';
  for (const z of zhis) {
    if (CHANGSHENG[gan] === z) best = '长生';
    else if (DIWANG[gan] === z) best = '帝旺';
    else if (KU[WX[gan]] === z && best !== '帝旺') best = '库';
  }
  return best;
}

/** 禄马贵人简化：禄=临官位、贵人=天乙贵人（甲戊庚丑未/乙己子申/丙丁亥酉/壬癸巳卯/辛午寅） */
const LU: Record<string, string> = { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子' };
const GUIREN: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['巳', '卯'], 癸: ['巳', '卯'],
  辛: ['午', '寅'],
};

function hasLuMaGuiRen(gan: string, zhis: string[]): boolean {
  const lu = LU[gan];
  const gr = GUIREN[gan] ?? [];
  return zhis.includes(lu) || zhis.some((z) => gr.includes(z));
}

const KONGWANG_TABLE: Array<[number, string]> = [
  [0, '戌亥'], [1, '申酉'], [2, '午未'], [3, '辰巳'], [4, '寅卯'], [5, '子丑'],
  [6, '戌亥'], [7, '申酉'], [8, '午未'], [9, '辰巳'], [10, '寅卯'], [11, '子丑'],
];

/** 旬空简化：以日柱干支序数取旬空（六十甲子序） */
function kongwang(dayGan: string, dayZhi: string): string[] {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const ZHIS = '子丑寅卯辰巳午未申酉戌亥';
  const gi = GANS.indexOf(dayGan);
  const zi = ZHIS.indexOf(dayZhi);
  // 日柱在六十甲子中的序号
  for (let n = 0; n < 60; n++) {
    if (n % 10 === gi && n % 12 === zi) {
      const xun = Math.floor(n / 10);
      const kw = KONGWANG_TABLE[xun][1];
      return [kw[0], kw[1]];
    }
  }
  return [];
}

export function assessLiuqinTonghui(
  pillars: Array<{ gan: string; zhi: string }>,
  gender: string,
): LiuqinTonghuiNote[] {
  const out: LiuqinTonghuiNote[] = [];
  if (!pillars || pillars.length < 4) return out;
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const dayGan = gans[2];
  const kw = kongwang(dayGan, zhis[2]);
  const inKong = (g: string, z: string) => kw.includes(z);

  // ①女命六亲取用：克我者为夫、生我夫者为姑、克我姑者为公（十神简化定位）
  if (gender === 'female') {
    const yang1 = isYang(dayGan);
    const guanYang = yang1; // 克我者与日主同性=七杀
    out.push({
      item: '夫星取用',
      verdict: '克我者为夫（女命）',
      detail: `日主${dayGan}${yang1 ? '阳' : '阴'}，${guanYang ? '七杀' : '正官'}为夫星用神主位、${guanYang ? '正官' : '七杀'}并列`,
    });
    // 夫星=克我十神对应天干（同五行克我：金克木→庚辛）。姑=生我夫者=夫之印（生夫五行之干）。
    const fuWx = { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' }[WX[dayGan]] as string;
    const guWx = { 金: '土', 水: '金', 木: '水', 火: '木', 土: '火' }[fuWx] as string; // 生夫者
    const gongWx = fuWx; // 克姑者=夫之财行（姑为夫之印行，克印者=财行）
    out.push({
      item: '姑/公取用',
      verdict: '生我夫者为姑，克我姑者为公',
      detail: `夫星属${fuWx}、姑属${guWx}（夫之印行）、公属${gongWx}（克姑之行=夫之财行）`,
    });
    // 夫妇和鸣：阴见阳和鸣/阳见阳无情
    const fuGans = gans.filter((g, i) => i !== 2 && { 木: '金', 火: '水', 土: '木', 金: '火', 水: '土' }[WX[dayGan]] === WX[g]);
    if (fuGans.length > 0) {
      const he = fuGans.some((g) => !isYang(g) && isYang(dayGan)) || fuGans.some((g) => isYang(g) && !isYang(dayGan));
      out.push({
        item: '夫妇和鸣',
        verdict: he ? '阴见阳/阳见阴——夫妇和鸣' : '阳见阳/阴见阴——多无情',
        detail: `夫星透干：${fuGans.join('')}（${fuGans.map((g) => (isYang(g) ? '阳' : '阴')).join('')}）vs 日主${dayGan}${yang1 ? '阳' : '阴'}`,
      });
    }
  }

  // ②男命子女星（官杀为子女=男取克干为嗣）+ 异说登记（食神为子/伤官为女）
  if (gender === 'male') {
    const shaYang = isYang(dayGan);
    out.push({
      item: '子女星取用',
      verdict: '男取克干为嗣（官杀为子女星）',
      detail: `克我者${WX[dayGan]}之行：${shaYang ? '庚辛金为例——七杀为男/正官为女' : '正官为男/七杀为女（阴阳互取）'}`,
    });
  }
  out.push({
    item: '子女星异说登记',
    verdict: '食神为子/伤官为女（或曰）',
    detail: '「取阴阳之各生」异说与官杀取用并存，输出两说注记不混判',
  });

  // ③宫位四柱配属+六亲星居地吉凶（父母星=印绶为例）
  const yinGan = Object.keys(WX).find((g) => {
    const w = WX[g], wd = WX[dayGan];
    const sheng = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' } as Record<string, string>;
    return w === sheng[wd];
  }) ?? '';
  const loc = starLocation(yinGan, zhis);
  const lmgr = hasLuMaGuiRen(yinGan, zhis);
  const yinZhi = zhis.map((z, i) => ({ z, i })).find((x) => x.z === CHANGSHENG[yinGan]);
  const kongHit = kw.some((k) => pillars.some((p, i) => i !== 2 && p.zhi === k));
  out.push({
    item: '宫位四柱配属',
    verdict: '年=祖业/月=父母兄弟门户/日=妻妾己身/时=子息',
    detail: '四柱宫位配属（论六亲），各六亲星居何地论旺相休囚言吉凶',
  });
  out.push({
    item: '父母星居地',
    verdict: loc === '长生' || loc === '帝旺' || lmgr ? '坐长生旺库禄马贵人之地——父母富贵福寿荣耀' : kongHit ? '坐空亡交并之地——父母贫薄破伤刑夭（倾向注记，非诊断）' : '居地中性——不判吉凶',
    detail: `父母星（${yinGan}印）居地=${loc}${lmgr ? '+禄马贵人在案' : ''}${kongHit ? '+旬空在案' : ''}`,
  });

  return out;
}
