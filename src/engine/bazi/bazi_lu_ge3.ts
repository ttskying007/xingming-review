// B1883 论十干禄细目补线三（卷三 论十干禄 L505-515 续）——
// bazi_lu_ge.ts 诚实登记四缺口的闭合批：
// ①禄值恶合（L505「甲禄寅得庚戌」义理例——禄支逢合走，
//   登记为 negative 判语）
// ②旬中禄（L510「甲申见庚寅、戊午见丁巳之类，主清华要职」
//   ——年柱旬空之位得禄：甲申旬空午未，庚寅柱禄在申…
//   按原文例实现为「年柱旬空地支恰为日/时干禄位」）
// ③天禄贵神（L511「丁人禄在午，遁至午上得丙，而丙贵在酉亥，
//   得辛酉辛亥，则辛贵复见于午…入格极品」——禄位遁干、
//   贵人复见机制）
// ④禄入禄堂（L514 李虚中「甲人得甲戌」——岁干甲遁至戌见甲
//   本位谓之禄堂；辛有辛卯辛丑、壬有壬寅壬子，五行无尅
//   诸位相助发福必大）
// ⑤建向近合四字（L515 沈芝「建不如向、近不如合」——甲禄寅：
//   寅为建、丑为向、卯为近、亥为合；四字得两字者贵）
// 年干轴（与 lu_ge2 同口径）。诚实登记：朝元夹合已在
// bazi_lu_ge.ts 实装（L513）不重复；「鬼在丑上则可畏」刑鬼
// 细目涉刑煞交互矩阵登记不实装。
import { XUN_KONGWANG, kongwangOfIdx60, JIAZI60_KW } from './bazi_kongwang.ts';
import type { BaziChart } from './bazi_engine.ts';

export interface LuGe3Result {
  grid: string;
  verdict: string;
  quote: string;
}

// 十干禄位（单源复用 lu_ge2 口径）
const LU_ZHI_LG3: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

// 六合（禄值恶合/建向近合四字·合）
const LIUHE_LG3: Record<string, string> = {
  子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯',
  辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午',
};

// 天乙贵人表（天禄贵神线：丙丁猪鸡位/甲戊庚牛羊…）
const TIANYI: Record<string, string[]> = {
  甲: ['丑', '未'], 戊: ['丑', '未'], 庚: ['丑', '未'],
  乙: ['子', '申'], 己: ['子', '申'],
  丙: ['亥', '酉'], 丁: ['亥', '酉'],
  壬: ['卯', '巳'], 癸: ['卯', '巳'],
  辛: ['午', '寅'],
};

// 五虎遁：年干→月干遁起点（甲己之年丙作首）
const WUHU_QI: Record<string, string> = {
  甲: '丙', 己: '丙', 乙: '戊', 庚: '戊', 丙: '庚',
  辛: '庚', 丁: '壬', 壬: '壬', 戊: '甲', 癸: '甲',
};

const GAN_LG3 = '甲乙丙丁戊己庚辛壬癸';
const ZHI_LG3 = '子丑寅卯辰巳午未申酉戌亥';

// 年干遁至某地支所得天干（五虎遁顺数：寅月起遁干，支序差×2）
function dunGanOf(yearGan: string, zhi: string): string | null {
  const qi = WUHU_QI[yearGan];
  const zIdx = ZHI_LG3.indexOf(zhi);
  if (zIdx < 2) return null; // 遁自寅起
  const off = zIdx - 2; // 寅=0（月干顺行每月进一位）
  const qiIdx = GAN_LG3.indexOf(qi);
  return GAN_LG3[(qiIdx + off) % 10];
}

// 日柱/时柱干支在六十甲子的序号
function jiaziIdx(gz: string): number {
  return JIAZI60_KW.indexOf(gz) >= 0 ? Math.floor(JIAZI60_KW.indexOf(gz) / 2) : -1;
}

export function assessLuGe3(chart: BaziChart): LuGe3Result | null {
  const yearGan = chart.year.gan;
  const luZhi = LU_ZHI_LG3[yearGan];
  if (!luZhi) return null;
  const pillars = [chart.day, chart.hour];

  // ① 旬中禄：年柱旬空之位，日/时干禄恰坐该位
  //    （原文例：甲申旬空午未；戊午见丁巳——戊禄在巳，
  //    且巳在甲午旬空辰巳之位，例式为「旬空位得禄」）
  {
    const yIdx = jiaziIdx(chart.year.ganzhi);
    const kw = yIdx >= 0 ? kongwangOfIdx60(yIdx) : null;
    if (kw) {
      for (const p of pillars) {
        const pLu = LU_ZHI_LG3[p.gan];
        if (pLu && kw.includes(pLu)) {
          return {
            grid: '旬中禄',
            verdict: `${p.gan}禄在${pLu}，坐年柱旬空之位，主清华要职`,
            quote: '有旬中禄，甲申见庚寅戊午见丁巳之类，主清华要职',
          };
        }
      }
    }
  }

  // ② 天禄贵神：禄位遁干之贵人复见于禄位
  //    （原文例：丁禄午，遁至午得丙，丙贵在酉亥；得辛酉辛亥，
  //    辛贵在午寅复见于午——禄位遁干X，X 的贵人位有柱，
  //    柱干之贵复在禄位）
  {
    const dunGan = dunGanOf(yearGan, luZhi);
    if (dunGan) {
      const guiPos = TIANYI[dunGan];
      if (guiPos) {
        for (const p of pillars) {
          // 柱坐贵人位且柱干之贵人复见禄位
          const pLu = LU_ZHI_LG3[p.gan];
          if (guiPos.includes(p.zhi) && pLu && TIANYI[p.gan]?.includes(luZhi)) {
            return {
              grid: '天禄贵神',
              verdict: `${yearGan}禄在${luZhi}遁得${dunGan}，${dunGan}贵在${guiPos.join('')}，${p.ganzhi}贵复见于${luZhi}，入格极品`,
              quote: '有天禄贵神，如丁人禄在午遁至午上得丙字而丙贵在酉亥得辛酉辛亥则辛贵复见于午之类入格极品',
            };
          }
        }
      }
    }
  }

  // ③ 禄入禄堂：岁干遁至支见岁干本位（李虚中甲人得甲戌）
  //    辛壬有二位（辛卯辛丑/壬寅壬子），五行无尅诸位相助
  {
    for (const p of pillars) {
      if (p.gan === yearGan) {
        const dun = dunGanOf(yearGan, p.zhi);
        if (dun === yearGan) {
          return {
            grid: '禄入禄堂',
            verdict: `${yearGan}人得${p.ganzhi}，岁干遁至${p.zhi}见本位，谓之禄堂，发福必大`,
            quote: '禄入禄堂须大拜，李虚中以甲人得甲戌，以甲为岁干则甲之本位遁至戌谓之禄堂，辛壬有二位五行无尒诸位相助发福必大',
          };
        }
      }
    }
  }

  // ④ 禄值恶合（negative）：禄支被柱支合走
  {
    const heZhi = LIUHE_LG3[luZhi];
    for (const p of pillars) {
      if (p.zhi === heZhi) {
        return {
          grid: '禄值恶合',
          verdict: `${yearGan}禄在${luZhi}，${p.ganzhi}合走禄支，禄神被合减福`,
          quote: '禄值恶合，如甲禄寅得庚戌（原登记义理例，本批按六合实装）',
        };
      }
    }
  }

  // ⑤ 建向近合四字（沈芝：建不如向、近不如合，得两字者贵）
  {
    const xiang = ZHI_LG3[(ZHI_LG3.indexOf(luZhi) + 11) % 12]; // 禄前二辰=向（原文以寅建丑向）
    const jin = ZHI_LG3[(ZHI_LG3.indexOf(luZhi) + 1) % 12];    // 禄后一辰=近
    const he = LIUHE_LG3[luZhi];                                // 六合=合
    const zhiSet = new Set([chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]);
    const got: string[] = [];
    if (zhiSet.has(xiang)) got.push(`向(${xiang})`);
    if (zhiSet.has(jin)) got.push(`近(${jin})`);
    if (zhiSet.has(he)) got.push(`合(${he})`);
    if (got.length >= 2) {
      return {
        grid: '建向近合',
        verdict: `${yearGan}禄在${luZhi}，得${got.join('、')}（建不如向、近不如合，得两字者贵）`,
        quote: '沈芝取建向近合四字为贵，建不如向近不如合，四字中得两字者贵，如甲禄寅以寅为建丑为向卯为近亥为合',
      };
    }
  }

  return null;
}
