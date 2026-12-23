/**
 * B1738 化格配支分等（上/中/下三等）
 * 出处：《神峰通考·人元消息赋》L3026（daizhige 本，20261009 补齐原文）：
 * 「甲己寅未为上，丑酉为中，亥子为下。乙庚申卯为上，丑酉为中，午亥为下。
 *   丙辛巳寅为上，辰酉为中，亥子为下。戊癸子卯为上，巳寅为中，戌亥为下。
 *   甲己化土，辰戌丑未；乙庚化金，巳酉丑申；丙辛化水，亥子辰申；
 *   丁壬化木，亥卯未寅。戊癸化火，巳午戌寅。」
 * 口径：化格成立（日干月干五合）后以**月支**定级（与化格月令条件衔接）。
 * 诚实登记（台账二百九十二）：
 * ①丁壬化木分等原文即缺（原文丙辛组后直接接戊癸组）→ missingInSource=true；
 * ②月支不在任何等组→ grade=null（不臆断）；
 * ③化神地支表（甲己化土=辰戌丑未等五组）已在主干化格月令条件实装（bazi_patterns 化格 5 条），本模块不重复判定成化。
 */
import type { BaziChart } from './bazi_engine.ts';

export type HuageGrade = '上' | '中' | '下';

/** 分等表：原文仅四组（丁壬缺） */
const HUAGE_GRADE_TABLE: Record<string, { shang: string[]; zhong: string[]; xia: string[] }> = {
  '甲己': { shang: ['寅', '未'], zhong: ['丑', '酉'], xia: ['亥', '子'] },
  '乙庚': { shang: ['申', '卯'], zhong: ['丑', '酉'], xia: ['午', '亥'] },
  '丙辛': { shang: ['巳', '寅'], zhong: ['辰', '酉'], xia: ['亥', '子'] },
  '戊癸': { shang: ['子', '卯'], zhong: ['巳', '寅'], xia: ['戌', '亥'] },
};

const COMBO_NAMES: Record<string, string> = {
  '甲己': '甲己化土', '乙庚': '乙庚化金', '丙辛': '丙辛化水', '丁壬': '丁壬化木', '戊癸': '戊癸化火',
};

export interface HuageGradeResult {
  /** 五合组名（如「甲己化土」） */
  combo: string;
  /** 上/中/下；null=月支不在等组或原文缺 */
  grade: HuageGrade | null;
  /** 定级基准支（月支） */
  basisZhi: string;
  /** true=丁壬组原文缺分等 */
  missingInSource: boolean;
}

/** 日干+月干五合组 key（双序对称） */
function comboKey(a: string, b: string): string | null {
  if (COMBO_NAMES[a + b]) return a + b;
  if (COMBO_NAMES[b + a]) return b + a;
  return null;
}

export function assessHuageGrade(chart: BaziChart): HuageGradeResult | null {
  const key = comboKey(chart.day.gan, chart.month.gan);
  if (!key) return null;
  const basisZhi = chart.month.zhi;
  if (key === '丁壬') {
    return { combo: COMBO_NAMES[key], grade: null, basisZhi, missingInSource: true };
  }
  const row = HUAGE_GRADE_TABLE[key];
  const grade: HuageGrade | null =
    row.shang.includes(basisZhi) ? '上'
      : row.zhong.includes(basisZhi) ? '中'
        : row.xia.includes(basisZhi) ? '下'
          : null;
  return { combo: COMBO_NAMES[key], grade, basisZhi, missingInSource: false };
}
