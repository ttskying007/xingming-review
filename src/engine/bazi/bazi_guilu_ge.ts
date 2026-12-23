/**
 * B1673 归禄格（神峰通考 L1826-1828「日禄居时没官星，号青云得路」）
 *
 * 判据：日干禄位=时支 AND 四柱天干透无官杀（克我者）→positive「归禄格·青云得路」；
 * 干透官杀→不构成（negative 提示「官星羁绊」）。古籍例：张统领 甲子丙子癸丑壬子
 * （癸禄子）、蔡文辉 甲子丁丑乙丑己卯（乙禄卯），两例干均无官杀。
 *
 * 重叠登记：归禄六变体（聚福归禄/冲禄/拱禄等，L1827「归禄有六」）仅登记主判据；
 * 支藏官杀从宽不计（「无一点官星」严口径两读登记）；最喜日干生旺+食伤运，运级不判。
 * 壬骑龙背/六乙鼠贵/井栏叉 bazi_patterns 已有（grep 3/4/4 处），不重复实装；
 * 印绶格月生日干（L1821-1824）主干重叠登记，高和尚例随印绶格存档。
 */
import { GAN_MAP } from './shensha_calc';
import { getTenGod } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface GuiluRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface GuiluResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: GuiluRule[];
  coverageNote: string;
}

const GUAN_SHA = ['正官', '七杀'];

export function assessGuiluGe(chart: BaziChart): GuiluResult {
  const dayGan = chart.day.gan;
  const luZhi = (GAN_MAP.lu?.[dayGan] ?? [])[0];
  const gans = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  const guanShaGans = gans.filter((g) => GUAN_SHA.includes(getTenGod(dayGan, g)));

  if (chart.hour.zhi === luZhi && guanShaGans.length === 0) {
    return {
      ruleBasis: '神峰通考·喜忌篇续',
      genderScoped: false,
      rules: [{
        id: '归禄格',
        hit: true,
        verdict: '日禄居时没官星，号青云得路（positive）',
        reason: `日干${dayGan}禄在${luZhi}，时支逢之，干透无官杀`,
        citation: 'L1826-1827',
      }],
      coverageNote:
        '归禄六变体仅登记；支藏官杀严宽两读登记；喜行食伤运级不判；壬骑龙背/六乙鼠贵/井栏叉/印绶格重叠登记不重复实装。',
    };
  }
  if (chart.hour.zhi === luZhi) {
    return {
      ruleBasis: '神峰通考·喜忌篇续',
      genderScoped: false,
      rules: [{
        id: '归禄格',
        hit: true,
        verdict: '禄居时而官星羁绊，青云得路减分（negative）',
        reason: `时支${luZhi}逢禄但干透官杀${guanShaGans.join('')}`,
        citation: 'L1826-1827',
      }],
      coverageNote: '同上。',
    };
  }
  return {
    ruleBasis: '神峰通考·喜忌篇续',
    genderScoped: false,
    rules: [{
      id: '归禄格',
      hit: false,
      verdict: '不构成',
      reason: `时支${chart.hour.zhi}非日干禄位（禄=${luZhi}）`,
      citation: 'L1826-1827',
    }],
    coverageNote: '同上。',
  };
}
