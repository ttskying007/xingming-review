/**
 * B2496：《三命通会》论进交退伏（阎东叟说）四组进神+交退伏神实装
 *
 * 原文（sanming_tonghui.txt「论进交退伏」节）：
 *   「以十干为四，十五日为一候，十二日为进神，候外三日为交退伏神。
 *    甲子为第一进神，则丙子丁丑戊寅为交退伏神；
 *    己卯为第二进神，则辛卯壬辰癸巳为交退伏神；
 *    甲午为第三进神，则丙午丁未戊申为交退伏神；
 *    己酉为第四进神，则辛酉壬戌癸亥为交退伏神。
 *    值进神则发迹亨快，值交神则庶事不谐，值退神则官资降黜，值伏神则所作留滞。」
 *
 * 实装口径（诚实化）：
 *  - 主源=阎东叟四组列表（结构明确，干支直录）；壶中子顺逆说/广信集旬内说为异说，
 *    不混入（登记）。原文第一组后三日「丙子丁丑戊寅」跨支（子子寅）按原文直录。
 *  - 原文「巳卯/巳酉」按天干系统为己卯/己酉（十干无巳干；第二/四组进神己干）。
 *  - 命盘四柱任一干支命中即注记；进/交/退/伏四判词直录原文。
 */

export interface JinJiaoTuiFuResult {
  kind: '进神' | '交神' | '退神' | '伏神';
  ganzhi: string;
  verdict: string;
}

/** 四组：进神 + 各自交退伏三神（原文直录顺序=交/退/伏） */
const GROUPS: ReadonlyArray<{ jin: string; after: [string, string, string] }> = [
  { jin: '甲子', after: ['丙子', '丁丑', '戊寅'] },
  { jin: '己卯', after: ['辛卯', '壬辰', '癸巳'] },
  { jin: '甲午', after: ['丙午', '丁未', '戊申'] },
  { jin: '己酉', after: ['辛酉', '壬戌', '癸亥'] },
];

const VERDICT: Record<string, string> = {
  进神: '值进神则发迹亨快',
  交神: '值交神则庶事不谐',
  退神: '值退神则官资降黜',
  伏神: '值伏神则所作留滞',
};

export function assessJinJiaoTuiFu(
  pillars: Array<{ gan: string; zhi: string }>,
): JinJiaoTuiFuResult[] {
  const out: JinJiaoTuiFuResult[] = [];
  const seen = new Set<string>();
  for (const p of pillars) {
    const gz = p.gan + p.zhi;
    for (const g of GROUPS) {
      if (gz === g.jin) {
        if (!seen.has(gz)) { out.push({ kind: '进神', ganzhi: gz, verdict: VERDICT.进神 }); seen.add(gz); }
      } else if (g.after.includes(gz)) {
        if (!seen.has(gz)) {
          const idx = g.after.indexOf(gz);
          const kind = (idx === 0 ? '交神' : idx === 1 ? '退神' : '伏神') as JinJiaoTuiFuResult['kind'];
          out.push({ kind, ganzhi: gz, verdict: VERDICT[kind] });
          seen.add(gz);
        }
      }
    }
  }
  return out;
}
