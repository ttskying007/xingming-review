/**
 * 八宅派风水引擎
 *
 * 核心算法：
 * 1. 命卦：根据宅主出生年与性别计算（男：(100-后两位)%9，女：(后两位-4)%9）
 * 2. 宅卦：根据坐山归属东四宅/西四宅
 * 3. 游年九星翻卦：变爻法确定八宫游星分布
 * 4. 宅命匹配与门主灶关系判定
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult, BazhaiChart } from '../types';
import { EAST4_HOUSES, BAZHAI_STARS } from '../constants';
import { getJulianDayFromUtc, sunApparentLongitudeDeg } from '../../astro_ephemeris';

// ===== 常量 =====

/** 八卦 → 洛书数 */
const GUA_NUM: Record<string, number> = {
  '坎': 1, '坤': 2, '震': 3, '巽': 4, '乾': 6, '兑': 7, '艮': 8, '离': 9,
};

/**
 * B3902：卦 → 后天九宫方位（**唯一真源**）。查不到返回 `null`（不许兜底成'中宫'）。
 * 中宫不在本表内：八卦永远对应八个方位，落中宫一定意味着"表与卦名失配"。
 */
export function palaceDirForGua(gua: string): string | null {
  const num = GUA_NUM[gua];
  if (num === undefined) return null;
  const dir = PALACE_DIR[num];
  return dir ?? null;
}

/** 洛书数 → 八卦 */
export const NUM_GUA: Record<number, string> = {
  1: '坎', 2: '坤', 3: '震', 4: '巽', 6: '乾', 7: '兑', 8: '艮', 9: '离',
};

/** 二十四山 → 所属八卦 */
/** 二十四山 → 后天宅卦（B1383 导出供布局引擎命宅配合 token 使用） */
export const MOUNTAIN_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

/** 后天八卦九宫方位（不含中宫） */
const PALACE_DIR: Record<number, string> = {
  1: '北', 2: '西南', 3: '东', 4: '东南',
  6: '西北', 7: '西', 8: '东北', 9: '南',
};

/** 八卦三爻二进制编码（上/中/下 → bit2/bit1/bit0） */
const GUA_BIN: Record<string, number> = {
  '乾': 0b111, '兑': 0b110, '离': 0b101, '震': 0b100,
  '巽': 0b011, '坎': 0b010, '艮': 0b001, '坤': 0b000,
};

/** 二进制 → 八卦 */
const BIN_GUA: Record<number, string> = Object.fromEntries(
  Object.entries(GUA_BIN).map(([k, v]) => [v, k]),
);

/** 翻卦变爻顺序：上→中→下→中→上→中→下 */
const FLIP_MASKS = [0b100, 0b010, 0b001, 0b010, 0b100, 0b010, 0b001];

/** 翻卦产生的七星名称（第0个为伏位，不在数组中）
 * B502 逐字对拍《入地眼》游星歌修譲：原数组第1/2/5/6位星名错位（生气/五鬼与祸害/天医互换，
 * 吉凶全反——P0）。以乾起验：变上得巽=祸害（歌「乾六天五祸绝延生」巽字位=祸）非生气。
 */
const FLIP_STAR_NAMES = [
  '祸害', '天医', '延年', '六煞', '生气', '五鬼', '绝命',
];

// ===== 核心算法 =====

/**
 * 变爻法确定游年星
 * 根据坐卦与宫卦的二进制差异判定游年星名称
 */
function getYouNianStar(sittingGua: string, palaceGua: string): string {
  if (sittingGua === palaceGua) return '伏位';

  const s = GUA_BIN[sittingGua];
  const p = GUA_BIN[palaceGua];
  const diff = s ^ p;

  // 构建翻卦序列（从坐卦开始，依次变爻）
  const sequence = [s];
  let cur = s;
  for (const mask of FLIP_MASKS) {
    cur ^= mask;
    sequence.push(cur);
  }
  // sequence[0]=伏位, [1]=生气, [2]=五鬼, [3]=延年, [4]=六煞, [5]=祸害, [6]=天医, [7]=绝命

  const idx = sequence.indexOf(p);
  if (idx >= 1 && idx <= 7) return FLIP_STAR_NAMES[idx - 1];

  // 兜底：根据变爻位判定
  const topChanged = !!(diff & 0b100);
  const midChanged = !!(diff & 0b010);
  const botChanged = !!(diff & 0b001);
  const n = (topChanged ? 1 : 0) + (midChanged ? 1 : 0) + (botChanged ? 1 : 0);

  if (n === 1) {
    if (botChanged) return '生气';
    if (midChanged) return '绝命';
    return '祸害'; // topChanged（乾巽单上爻变=祸害，歌诀巽字位）
  }
  if (n === 2) {
    if (!botChanged) return '天医'; // 乾艮上中变=天医（歌「乾六天五祸…」艮字位=天）
    if (!midChanged) return '六煞'; // 乾坎上下变=六煞
    return '五鬼'; // 乾震中下变=五鬼
  }
  return '延年'; // n === 3 三爻全变（乾坤对=延年）
}

/** 命卦计算 */
/**
 * B5573 —— 命卦的「年」以**立春**为界（外部 golden：1990-01-20 女命按 1989 计）。
 * 用太阳黄经精确判：1–2 月且黄经 ∈ [270,315) ⇒ 仍属上一公历年。
 */
export function mingGuaYear(y: number, month?: number, day?: number): number {
  if (!month || !day) return y;
  const jd = getJulianDayFromUtc(new Date(Date.UTC(y, month - 1, day, 4, 0)));   // 12:00 CST
  const sun = sunApparentLongitudeDeg(jd);
  if (month <= 2 && sun >= 270 && sun < 315) return y - 1;
  return y;
}

export function calculateMingGua(birthYear: number, gender: 'male' | 'female'): number {
  const y = birthYear % 100;
  let n: number;
  if (gender === 'male') {
    n = (100 - y) % 9;
  } else {
    n = ((y - 4) % 9 + 9) % 9;
  }
  if (n === 0) n = 9;
  // 中宫5：男寄坤2，女寄艮8
  if (n === 5) n = gender === 'male' ? 2 : 8;
  return n;
}

/** 判定宅卦类型 */
/**
 * B3859：与 B3858 同族（卦数/山名 → 卦）的兜底**全部留痕**。
 * 这些值直接决定宅卦/命卦与东西四宅判定（一错全错），所以不再允许"静默落坎"。
 */
export const bazhaiGuaFallbacks: string[] = [];
const tracedGua = (kind: string, key: unknown, fallback: string): string => {
  bazhaiGuaFallbacks.push(`${kind}:${String(key)}→${fallback}`);
  return fallback;
};

function getHouseType(sitting: string): 'east4' | 'west4' {
  const gua = MOUNTAIN_TO_GUA[sitting] ?? tracedGua('sitting', sitting, '坎'); // B3859 留痕
  return (EAST4_HOUSES as readonly string[]).includes(gua) ? 'east4' : 'west4';
}

/** 判定命卦类型 */
function getOwnerType(mingGua: number): 'east4' | 'west4' {
  const gua = NUM_GUA[mingGua] ?? tracedGua('mingGuaNum', mingGua, '坎'); // B3859 留痕
  return (EAST4_HOUSES as readonly string[]).includes(gua) ? 'east4' : 'west4';
}

/** 构建八宅盘 */
function buildBazhaiChart(sitting: string, mingGua: number): BazhaiChart {
  const houseType = getHouseType(sitting);
  const ownerType = getOwnerType(mingGua);
  /**
   * B5615 —— **坐山未解析时，整盘游年九星是「按坎宅推演」的**（不是"未知宅"）。
   *
   * 旧写法 `MOUNTAIN_TO_GUA[sitting] || '坎'` 是 B3859 明令禁止的**静默兜底**：
   * `getHouseType` 已留痕，这里却漏了，于是同一份报告里
   *   - `details.houseGua` 显示「未知」（外层 `|| '未知'`），
   *   - 而 `chart.stars`（八个方位的游年星）与 `isMatch`（宅命相配 ±20/-15 分）
   *     全是**按坎宅**算出来的。
   * 现在：兜底留痕 + `houseGuaProvenance` 透出 + 评分文案标注推定（不改判据，B4075 口径）。
   */
  const houseGuaKnown = Boolean(MOUNTAIN_TO_GUA[sitting]);
  const houseGua = MOUNTAIN_TO_GUA[sitting] ?? tracedGua('houseGua', sitting, '坎');

  const stars: Record<string, string> = {};
  const auspicious: string[] = [];
  const inauspicious: string[] = [];

  const allGua = ['坎', '坤', '震', '巽', '乾', '兑', '艮', '离'];
  // B3902：宫位查不到 ⇒ **跳过并记名**，不许落'中宫'（中宫不是可开门的方位；
  // 旧写法会让 `stars['中宫']` 参与"找生气方"⇒ 建议里出现"大门宜开中宫方"）
  const unresolvedPalaces: string[] = [];
  for (const gua of allGua) {
    const dir = palaceDirForGua(gua);
    if (!dir) {
      unresolvedPalaces.push(gua);
      continue;
    }
    const star = getYouNianStar(houseGua, gua);
    stars[dir] = star;

    const info = Object.values(BAZHAI_STARS).find(s => s.name === star);
    if (info?.type === 'auspicious') {
      auspicious.push(dir);
    } else if (info?.type === 'inauspicious') {
      inauspicious.push(dir);
    }
  }

  // B2742：命卦游年星分布（《八宅明镜》以命为主口径）——旧仅宅卦单口径，
  // 门主灶建议对命宅不配者不可信；双口径并陈后建议文案标注两口径
  const mingGuaStr = NUM_GUA[mingGua] ?? tracedGua('mingGuaStr', mingGua, '坎'); // B3859 留痕
  const mingGuaStars: Record<string, string> = {};
  for (const gua of allGua) {
    const dir = palaceDirForGua(gua);
    if (!dir) {
      if (!unresolvedPalaces.includes(gua)) unresolvedPalaces.push(gua);
      continue;
    }
    mingGuaStars[dir] = getYouNianStar(mingGuaStr, gua);
  }
  const mingGuaName = mingGuaStr;

  return {
    houseType,
    ownerType,
    isMatch: houseType === ownerType,
    stars,
    auspicious,
    inauspicious,
    mingGuaStars,
    mingGuaName,
    // B3902：非空说明"八卦→宫位"表与卦名失配（正常应为空数组）
    unresolvedPalaces,
  };
}

// ===== 评分 =====

function scoreBazhai(
  chart: BazhaiChart,
  opts: { houseGuaAssumed?: boolean } = {},
): { score: number; recommendations: string[] } {
  const recs: string[] = [];
  let s = 50;

  // B5615：坐山未解析 ⇒ 宅卦按坎推演，相配结论必须标「推定」，不能当事实陈述
  const assumed = opts.houseGuaAssumed === true;
  const assumedNote = assumed ? '（坐山未解析，宅卦按坎宅推演）' : '';

  if (chart.isMatch) {
    s += 20;
    recs.push(`宅命相配（东四命配东四宅/西四命配西四宅），基础格局良好${assumedNote}`);
  } else {
    s -= 15;
    recs.push(`宅命不配，建议通过调整卧室或灶位至吉方以化解${assumedNote}`);
  }

  s += chart.auspicious.length * 3;
  s -= chart.inauspicious.length * 2;

  // 门主灶建议（B2742：宅卦+命卦双口径并陈——宅卦生气为门吉方，命卦生气为《八宅明镜》以命为主口径；
  // 两者同方则强建议，异方则两说并陈并提示优先取命卦同方）
  const shengqi = Object.entries(chart.stars).find(([, v]) => v === '生气');
  const sqMing = Object.entries(chart.mingGuaStars ?? {}).find(([, v]) => v === '生气');
  if (shengqi) {
    if (sqMing && sqMing[0] !== shengqi[0]) {
      recs.push(`大门宜开${shengqi[0]}方（宅卦生气位）或${sqMing[0]}方（命卦${chart.mingGuaName ?? ''}生气位，《八宅明镜》以命为主），主旺财丁；两说异方时优先取命卦同方`);
    } else {
      recs.push(`大门宜开${shengqi[0]}方（生气位${sqMing ? '，宅命两口径同方' : ''}），主旺财丁`);
    }
  }
  const tianyi = Object.entries(chart.stars).find(([, v]) => v === '天医');
  const tyMing = Object.entries(chart.mingGuaStars ?? {}).find(([, v]) => v === '天医');
  if (tianyi) {
    if (tyMing && tyMing[0] !== tianyi[0]) {
      recs.push(`灶位宜设${tianyi[0]}方（宅卦天医位）或${tyMing[0]}方（命卦天医位），主健康`);
    } else {
      recs.push(`灶位宜设${tianyi[0]}方（天医位），主健康`);
    }
  }
  const yannian = Object.entries(chart.stars).find(([, v]) => v === '延年');
  const ynMing = Object.entries(chart.mingGuaStars ?? {}).find(([, v]) => v === '延年');
  if (yannian) {
    if (ynMing && ynMing[0] !== yannian[0]) {
      recs.push(`主卧宜在${yannian[0]}方（宅卦延年位）或${ynMing[0]}方（命卦延年位），主婚姻和睦`);
    } else {
      recs.push(`主卧宜在${yannian[0]}方（延年位），主婚姻和睦`);
    }
  }

  return { score: Math.max(0, Math.min(100, s)), recommendations: recs };
}

// ===== 插件导出 =====

export const bazhaiPlugin: FengshuiSchoolPlugin = {
  school: 'bazhai',
  name: '八宅派',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    /**
     * B4080 — **命卦是八宅整套游年九星的根**，不能悄悄按「1990·男」代。
     *
     * 原实现：`ownerBirthYear || 1990` / `gender || 'male'` —— 用户没填出生年/性别时按「1990 男」算命卦，
     * 而 `buildBazhaiChart(sitting, mingGua)` 的**全部游年吉凶**都挂在这个命卦上。
     *
     * 处置（B4075 口径）：**不改判据**（保留原计算，否则会打断既有调用与大量测试），
     * 但把"这是推定"透出 ⇒ 面板「宅盘速览」显示「命卦 坎（推定）」。
     */
    const birthYearAssumed = !yangInput.ownerBirthYear;
    const genderAssumed = !yangInput.gender;
    const birthYear = yangInput.ownerBirthYear || 1990;
    const gender: 'male' | 'female' = yangInput.gender || 'male';

    const mingGua = calculateMingGua(mingGuaYear(birthYear, yangInput.ownerBirthMonth, yangInput.ownerBirthDay), gender);
    const chart = buildBazhaiChart(yangInput.sitting, mingGua);
    const houseGuaAssumed = !MOUNTAIN_TO_GUA[yangInput.sitting];
    const { score, recommendations } = scoreBazhai(chart, { houseGuaAssumed });

    // B3859 留痕：展示位兜底为「未知」；记录一下，便于发现"命卦数算歪了"
    const mingGuaName = NUM_GUA[mingGua] ?? tracedGua('mingGuaDisplay', mingGua, '未知');

    return {
      school: 'bazhai',
      schoolName: '八宅派',
      score,
      details: {
        chart,
        mingGua: mingGuaName,
        // B5619 guarded：展示位「未知」是诚实缺省（计算侧兜底由 B5615 的 houseGuaProvenance 标注）
        houseGua: MOUNTAIN_TO_GUA[yangInput.sitting] || '未知',
        /**
         * B5615：宅卦来源（`input` = 坐山是 24 山之一；`assumed` = 未解析，游年盘按坎宅推演）。
         * 与 `mingGuaProvenance`（B4080）同构：**推定值必须让读者看见**。
         */
        houseGuaProvenance: {
          source: houseGuaAssumed ? 'assumed' : 'input',
          assumed: houseGuaAssumed,
          assumedSitting: houseGuaAssumed,
        },
        birthYear,
        gender,
        /**
         * B4080：命卦来源（`input` = 用户给了出生年+性别；否则至少一项是推定）。
         * `assumedBirthYear` / `assumedGender` 分开记，面板就能精确说"缺哪一项"。
         */
        mingGuaProvenance: {
          source: birthYearAssumed || genderAssumed ? 'assumed' : 'input',
          assumedBirthYear: birthYearAssumed,
          assumedGender: genderAssumed,
        },
        // B4072：八宅「门主灶」三要位置（用户填了才透出；未填 → 面板显示"未采集"，不静默）
        ...(yangInput.doorDirection ? { doorDirection: yangInput.doorDirection } : {}),
        ...(yangInput.masterDirection ? { masterDirection: yangInput.masterDirection } : {}),
        ...(yangInput.stoveDirection ? { stoveDirection: yangInput.stoveDirection } : {}),
      },
      auspicious: chart.auspicious,
      inauspicious: chart.inauspicious,
      recommendations,
      passages: [
        '八宅明镜·卷上·东西四宅',
        '阳宅三要·卷一·门主灶',
      ],
      sourceVerification: 'paraphrased',
    };
  },
};
