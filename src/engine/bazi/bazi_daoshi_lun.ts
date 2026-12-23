// B2275 三命通会·卷五 论倒食 实装
// 语料：docs/gj/txt/sanming_tonghui.txt @168556~171477（论倒食全段，一名吞啗煞/退神）。
// 判据：①倒食有制（日干×偏印柱对制合表，17 对照录）→「不能为食害」；②倒食无制（偏印柱+柱含食神）→「福薄夀夭」凶注。
// 诚实不装：行运/赋文细则（万祺赋/元理赋等引文为论）、命例引证、暗合伤官生财细则。

export type PillarLite = { gan: string; zhi: string };

/** 十干偏印（同性生我） */
const PIAN_YIN: Record<string, string> = {
  甲: '壬', 乙: '癸', 丙: '甲', 丁: '乙', 戊: '丙',
  己: '丁', 庚: '戊', 辛: '己', 壬: '庚', 癸: '辛',
};

/** 十干食神（同性所生） */
const SHI_SHEN: Record<string, string> = {
  甲: '丙', 乙: '丁', 丙: '戊', 丁: '己', 戊: '庚',
  己: '辛', 庚: '壬', 辛: '癸', 壬: '甲', 癸: '乙',
};

/** 制合柱对表（照录原文；制合理由为语料原文节录） */
export const DAOZHI_ZHIHE: Record<string, Array<{ gz: string; why: string }>> = {
  甲: [{ gz: '壬辰', why: '辰中有土制' }, { gz: '壬戌', why: '戌中有土制' }],
  乙: [{ gz: '癸未', why: '未中有制' }, { gz: '癸丑', why: '丑中有制' }],
  丙: [{ gz: '甲申', why: '申中庚制' }],
  丁: [{ gz: '乙巳', why: '巳中制' }, { gz: '乙酉', why: '酉中制' }],
  戊: [{ gz: '丙子', why: '子中制' }, { gz: '丙申', why: '申中制' }, { gz: '丙辰', why: '辰中制' }],
  己: [{ gz: '丁亥', why: '亥中制' }],
  庚: [{ gz: '戊寅', why: '寅中制' }, { gz: '戊辰', why: '辰中制' }],
  辛: [{ gz: '己卯', why: '卯中制' }, { gz: '己亥', why: '亥中制' }],
  壬: [{ gz: '庚午', why: '午中制' }, { gz: '庚戌', why: '戌中制' }],
  癸: [{ gz: '辛巳', why: '巳中制' }, { gz: '辛未', why: '未中制' }],
};

export interface DaoshiNote {
  kind: 'constrained' | 'unconstrained';
  yinZhu: string;
  verdict: string;
  quote: string;
  why?: string;
}

const Q_CONSTRAINED = '此等偏印不能为食害有尅制故也';
const Q_UNCONSTRAINED = '凡命带倒食福薄夀夭';

export function assessDaoshi(pillars: string[], dayGan: string): DaoshiNote | null {
  const pianYin = PIAN_YIN[dayGan];
  const shiShen = SHI_SHEN[dayGan];
  if (!pianYin) return null;
  const zhihe = DAOZHI_ZHIHE[dayGan] ?? [];
  // ①有制：柱中含制合柱对
  for (const { gz, why } of zhihe) {
    if (pillars.includes(gz)) {
      return { kind: 'constrained', yinZhu: gz, verdict: `倒食有制，不能为食害（${dayGan}日见${gz}）`, quote: Q_CONSTRAINED, why };
    }
  }
  // ②无制凶：偏印柱存在（非制合对）且柱中含食神被枭
  const hasShishen = pillars.some((p) => p[0] === shiShen);
  if (hasShishen) {
    const yz = pillars.find((p) => p[0] === pianYin && !zhihe.some((z) => z.gz === p));
    if (yz) {
      return { kind: 'unconstrained', yinZhu: yz, verdict: `${dayGan}日见${yz}倒食无制，枭夺${shiShen}食，福薄寿夭之象（凡命带倒食，做事进退有始无终）`, quote: Q_UNCONSTRAINED };
    }
  }
  return null;
}
