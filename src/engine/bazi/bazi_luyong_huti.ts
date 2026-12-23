/**
 * B1905 禄用互替·闲神窃本（《三命通会》喜忌篇总论，语料 382766~383400 语块）
 *
 * 语证主线：
 *  - 「伤尽官星方知用禄，冲破禄位始得用官」——柱内伤官克尽官星而日禄无破→用禄稳当
 *    （不致两用不归一）；禄位被冲破→反用官星为定体。贵用一端最妙，多则散了精神。
 *  - 「一神闲停左右伤官窃本以待时」——闲停之神在月时岁干多是不取用，一向差慢；
 *    至停囚长智、养病防身，或系伤官之神无气；忽岁运助起此等之神，耗我之气、伤我之用，
 *    半真半假，实则得势小人逢宠有权，留此祸根岂可忽哉。
 *  - 「用象契合要防妬争，贵气交通切观分夺」——用神与日干作合有情，而明暗中有比肩
 *    一争一妬，遇而不遇；凡贵气专用则可，两处三处分用便是众人之物，平生多起分争，
 *    自家财产亦为比肩所擘，彼重我轻。
 *
 * 禄位表与 shensha_calc.calcShensha lu 表同源口径（甲寅乙卯丙戊巳丁己午庚申辛酉壬亥；
 * 癸禄在子——通会喜忌篇禄表缺癸，按十干禄全表补：癸禄子，语证《论十干禄》癸禄在子）。
 */

import { CLASH_MAP } from '../constants.ts';

/** 十干禄位（含癸子补全） */
const GAN_LU: Readonly<Record<string, string>> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

/** 十干五行 */
const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

/** 五行相克：克者 → 被克者 */
const KE: Readonly<Record<string, string>> = {
  木: '土', 土: '水', 水: '火', 火: '金', 金: '木',
};

export interface LuYongHuTiHit {
  kind: '用禄' | '用官';
  verdict: string;
  quote: string;
}

export interface XianShenQieBenHit {
  gan: string;
  pillar: string;
  verdict: string;
  quote: string;
}

export interface DuZhengFenDuoHit {
  gan: string;
  verdict: string;
  quote: string;
}

export interface LuYongReport {
  luHuTi: LuYongHuTiHit | null;
  xianShen: XianShenQieBenHit[];
  fenDuo: DuZhengFenDuoHit | null;
}

/**
 * 日主十神：与日干同五行阴阳同=比肩、阴阳异=劫财；
 * 我生=食神/伤官（阴阳异=伤官）；我克=正财/偏财；
 * 克我=正官/七杀（阴阳异=正官）。
 */
function shiShenOf(other: string, dayGan: string): string {
  const wo = GAN_WUXING[dayGan];
  const ta = GAN_WUXING[other];
  const yinYangSame = (TIANGAN_IDX(other) % 2) === (TIANGAN_IDX(dayGan) % 2);
  if (ta === wo) return yinYangSame ? '比肩' : '劫财';
  if (KE[ta] === wo) return yinYangSame ? '七杀' : '正官';
  if (KE[wo] === ta) return yinYangSame ? '偏财' : '正财';
  return yinYangSame ? '食神' : '伤官';
}

const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
function TIANGAN_IDX(g: string): number {
  return TIANGAN.indexOf(g);
}

/**
 * 主判：禄用互替 + 闲神窃本 + 妬争分夺（喜忌总论三线）。
 * @param pillars 四柱 [{gan,zhi}]
 * @param dayGan 日干
 */
export function assessLuYongHuTi(
  pillars: Array<{ gan: string; zhi: string }>,
  dayGan: string,
): LuYongReport {
  const empty: LuYongReport = { luHuTi: null, xianShen: [], fenDuo: null };
  if (pillars.length < 4 || !GAN_LU[dayGan]) return empty;

  const lu = GAN_LU[dayGan];
  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);

  // ── 线一：伤尽官星方知用禄 / 冲破禄位始得用官 ──
  // 官星 = 克我之干（正官/七杀）
  const wo = GAN_WUXING[dayGan];
  const guanGans = gans.filter((g) => g !== dayGan && GAN_WUXING[g] && KE[GAN_WUXING[g]] === wo);
  const shangGuanGans = gans.filter((g) => shiShenOf(g, dayGan) === '伤官');
  // 日禄支所在柱（日禄在四柱支中即「日禄归时/归年」等，此处按四柱含禄支论）
  const hasLu = zhis.includes(lu);
  // 禄位被冲：四柱支中含禄位之冲支
  const luChong = (CLASH_MAP as Record<string, string>)[lu];
  const luBroken = luChong ? zhis.includes(luChong) : false;
  // 「伤尽」：柱内伤官明透且官星被克尽（官干与伤官干同柱贴克简化为：官星干为伤官干所克五行之干——
  // 语证「官星明被克害」；官干存在且伤官干存在即判克害（伤官必克正官，同我五行所生阴阳异）
  const hasShangGuan = shangGuanGans.length >= 1;
  const hasGuan = guanGans.length >= 1;

  if (hasShangGuan && hasGuan && hasLu && !luBroken) {
    return {
      luHuTi: {
        kind: '用禄',
        verdict: '柱内伤官克害官星，官星被伤尽，却得日禄在柱无破——用禄稳当，不致两用不归一；贵用一端最妙',
        quote: '伤尽官星方知用禄，冲破禄位始得用官',
      },
      xianShen: scanXianShen(pillars, dayGan),
      fenDuo: scanFenDuo(pillars, dayGan),
    };
  }
  if (luBroken && hasGuan && !hasShangGuan) {
    return {
      luHuTi: {
        kind: '用官',
        verdict: '禄位被冲破坏，反以官星为定体；盖贵用一端最妙，多则散了精神',
        quote: '伤尽官星方知用禄，冲破禄位始得用官',
      },
      xianShen: scanXianShen(pillars, dayGan),
      fenDuo: scanFenDuo(pillars, dayGan),
    };
  }
  // ── 线二/三独立产出（即使线一未命中） ──
  const xianShen = scanXianShen(pillars, dayGan);
  const fenDuo = scanFenDuo(pillars, dayGan);
  if (xianShen.length > 0 || fenDuo) {
    return { luHuTi: null, xianShen, fenDuo };
  }
  return empty;
}

/**
 * 线二：闲神窃本待时——月时干中不取用之闲神（比肩/劫财/闲停食神等），
 * 语证「闲停之神在左右者即月时岁干多是不取用故一向差慢……忽岁运助起此等之神耗我之气伤我之用」。
 * 简化口径：月干/时干为比肩或劫财（非用神位闲停），登记「窃本待时」。
 */
function scanXianShen(
  pillars: Array<{ gan: string; zhi: string }>,
  dayGan: string,
): XianShenQieBenHit[] {
  const hits: XianShenQieBenHit[] = [];
  const candidates: Array<{ idx: number; label: string }> = [
    { idx: 1, label: '月干' },
    { idx: 3, label: '时干' },
  ];
  for (const { idx, label } of candidates) {
    const g = pillars[idx]?.gan;
    if (!g) continue;
    const ss = shiShenOf(g, dayGan);
    if (ss === '比肩' || ss === '劫财') {
      hits.push({
        gan: g,
        pillar: label,
        verdict: `${label}${g}为${ss}闲停不取用，一向差慢；忽岁运助起则耗我之气伤我之用，半真半假——小人逢宠有权，留此祸根`,
        quote: '一神闲停左右伤官窃本以待时……忽岁运助起此等之神耗我之气伤我之用',
      });
    }
  }
  return hits;
}

/**
 * 线三：妬争分夺——用神（官/财）明透而比肩同现争妬；
 * 语证「用神本与日干作合有情……或其明暗中有比肩一争一妬遇而不遇……
 * 两处三处分用便是众人之物，自家财产亦为比肩所擘」。
 * 简化口径：正官或正财明透（用神）且比肩明透 → 分夺。
 */
function scanFenDuo(
  pillars: Array<{ gan: string; zhi: string }>,
  dayGan: string,
): DuZhengFenDuoHit | null {
  // 比肩 = 非日柱位置上与日干同字之干（同我阴阳同；日干本体柱不计）
  const biJian = pillars.find((p, i) => i !== 2 && p.gan === dayGan)?.gan;
  if (!biJian) return null;
  const gans = pillars.map((p) => p.gan);
  const yong = gans.find((g) => {
    const ss = shiShenOf(g, dayGan);
    return g !== dayGan && (ss === '正官' || ss === '正财');
  });
  if (!yong) return null;
  const ss = shiShenOf(yong, dayGan);
  return {
    gan: biJian,
    verdict: `用神${yong}（${ss}）明透而比肩${biJian}同透一争一妬——遇而不遇；贵气两处分用便是众人之物，财产为比肩所擘，彼重我轻`,
    quote: '用象契合要防妬争，贵气交通切观分夺',
  };
}
