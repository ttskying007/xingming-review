/**
 * B1742 六合三合入命总断（《三命通会》论支元三合 @sanming_tonghui.txt L454）
 * 原文：「凡六合三合入命主人形容姿美神气安定好生恶死心地平直周旋方便聪慧疏通，
 * 如相生合者举事多遂更有福神来往则福愈厚一生平易多艺多才言和貌悦不较是非福祸」。
 * 口径（诚实登记，台账二百九十六）：
 * ①触发=四柱地支存在六合对（LIU_HE 单源）或三合局成局（三支齐）；
 * ②「相生合」=六合双方支本气五行相生（如寅亥水生木）；三合局成局以局五行自明，附加强句；
 * ③总断句为性情/举事断语（语证直引），不新增六亲/寿元判定。
 */
import { LIU_HE } from '../constants.ts';
import { SANHE_FULL } from './bazi_patterns.ts';
import type { BaziChart } from './bazi_engine.ts';

/** 支本气五行（内置小表：与主干 ZHI_CANG_GAN 首藏干口径一致） */
const BRANCH_ELEM: Record<string, string> = {
  子: '水', 亥: '水', 寅: '木', 卯: '木', 巳: '火', 午: '火',
  申: '金', 酉: '金', 辰: '土', 戌: '土', 丑: '土', 未: '土',
};

const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

export interface HejuXingqingResult {
  kind: '六合' | '三合';
  /** 具体合（如「子丑六合」/「申子辰三合水局」） */
  detail: string;
  /** 总断句（原文直引） */
  reading: string;
  /** 相生合加强句（非相生合为 null） */
  bonus: string | null;
}

function getAllBranches(chart: BaziChart): string[] {
  return [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
}

export function assessHejuXingqing(chart: BaziChart): HejuXingqingResult | null {
  const branches = getAllBranches(chart);

  // 三合局成局（优先：成局为重）
  for (const [elem, trio] of Object.entries(SANHE_FULL)) {
    if (trio.every((b) => branches.includes(b))) {
      return {
        kind: '三合',
        detail: `${trio.join('')}三合${elem}局`,
        reading: '主人形容姿美，神气安定，好生恶死，心地平直，周旋方便，聪慧疏通',
        bonus: '举事多遂，更有福神来往则福愈厚，一生平易多艺多才',
      };
    }
  }

  // 六合对（取先 found 的一对）
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      const a = branches[i];
      const b = branches[j];
      if (LIU_HE[a] === b) {
        const ea = BRANCH_ELEM[a];
        const eb = BRANCH_ELEM[b];
        const xiangsheng = SHENG[ea] === eb || SHENG[eb] === ea;
        return {
          kind: '六合',
          detail: `${a}${b}六合`,
          reading: '主人形容姿美，神气安定，好生恶死，心地平直，周旋方便，聪慧疏通',
          bonus: xiangsheng ? '相生合：举事多遂，更有福神来往则福愈厚，一生平易多艺多才' : null,
        };
      }
    }
  }
  return null;
}
