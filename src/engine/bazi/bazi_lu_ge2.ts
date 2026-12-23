// B1873 论十干禄细目补线（卷三 论十干禄 L74600 起）——
// B1746（食神合禄/干支合禄/互换贵禄/朝元禄）与 B1745（禄位
// 变体）之外的新格线：拱禄（虚/实）/禄头财絪缛煞/禄头鬼赤口
// 煞/进退真禄八组/生成禄/库禄（禄之聚）。年干轴判定。
// B1746 诚实登记「L502-514 格级判定另行分批」——本批闭合其
// 中：生成禄/禄头财鬼；真禄以五虎遁干实装；进退真禄/拱禄/
// 库禄为语料明文新格。

export interface LuGe2PillarLite { gan: string; zhi: string }
export interface LuGe2Result {
  grid: string;
  verdict: string;
  quote: string;
}

// 十干禄位（禄随旺行；戊寄巳/己寄午=火旺之乡子随母得禄）
const LU_ZHI_LG2: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

const GAN10_LG2 = '甲乙丙丁戊己庚辛壬癸';
const ZHI12_LG2 = '子丑寅卯辰巳午未申酉戌亥';

// 五虎遁：年干 → 寅月首干
const WUHUDUN_LG2: Record<string, string> = {
  甲: '丙', 乙: '戊', 丙: '庚', 丁: '壬', 戊: '庚',
  己: '丙', 庚: '戊', 辛: '庚', 壬: '壬', 癸: '甲',
};
const ZHI_OFF_LG2: Record<string, number> = {
  寅: 0, 卯: 1, 巳: 2, 午: 3, 申: 4, 酉: 5, 亥: 6, 子: 7,
};

// 库禄（禄之聚）：甲乙未/丙丁戌/戊己壬癸辰/庚辛丑
const KU_LU_LG2: Record<string, string> = {
  甲: '未', 乙: '未', 丙: '戌', 丁: '戌',
  戊: '辰', 己: '辰', 壬: '辰', 癸: '辰', 庚: '丑', 辛: '丑',
};

// 进退真禄八组（语料直转录）：日柱→见他柱
const JINTUI_LG2: Array<[string, string]> = [
  ['戊辰', '丁巳'], ['戊午', '丁巳'],
  ['丙辰', '癸巳'], ['丙午', '癸巳'],
  ['癸亥', '甲子'], ['癸丑', '甲子'],
  ['壬戌', '癸亥'], ['壬子', '癸亥'],
];

export function assessLuXiangLu(
  ps: LuGe2PillarLite[],
  nianGan: string,
): LuGe2Result | null {
  if (!nianGan) return null;
  const luZhi = LU_ZHI_LG2[nianGan];
  if (!luZhi) return null;
  const zhiList = ps.map((p) => p.zhi);
  const nonYear = ps.slice(1);

  // ①拱禄（拱实不若拱虚主大富贵）——虚拱优先
  const lIdx = ZHI12_LG2.indexOf(luZhi);
  const prev = ZHI12_LG2[(lIdx + 11) % 12];
  const next = ZHI12_LG2[(lIdx + 1) % 12];
  const hasPrev = zhiList.includes(prev);
  const hasNext = zhiList.includes(next);
  const hasLu = zhiList.includes(luZhi);
  if (!hasLu && hasPrev && hasNext) {
    return {
      grid: '拱禄（虚拱）',
      verdict: nianGan + '禄在' + luZhi + '不见' + luZhi + '而' + prev + next + '两傍拱之谓之虚拱——拱实不若拱虚主大富贵',
      quote: '拱者禄之尊如甲禄居寅不见寅而见丑卯在两傍拱之谓之虚拱如甲人见寅又见丑卯在两傍谓之实拱然拱实不若拱虚主大富贵',
    };
  }
  if (hasLu && hasPrev && hasNext) {
    return {
      grid: '拱禄（实拱）',
      verdict: nianGan + '禄在' + luZhi + '又见' + prev + next + '两傍谓之实拱——主富贵（拱实不若拱虚）',
      quote: '如甲人见寅又见丑卯在两傍谓之实拱然拱实不若拱虚主大富贵',
    };
  }

  // ②禄头财（絪缛煞）/禄头鬼（赤口煞）——年干轴禄位柱干
  const pianCai = GAN10_LG2[(GAN10_LG2.indexOf(nianGan) + 4) % 10];
  const qiSha = GAN10_LG2[(GAN10_LG2.indexOf(nianGan) + 6) % 10];
  for (const p of nonYear) {
    if (p.zhi !== luZhi) continue;
    if (p.gan === pianCai) {
      return {
        grid: '禄头财（絪缛煞）',
        verdict: nianGan + '人禄位' + luZhi + '上见' + pianCai + '为絪缛煞——主人富有声望',
        quote: '有禄头财为絪缛煞甲人见戊寅乙人见己卯之类主人富有声望',
      };
    }
    if (p.gan === qiSha) {
      return {
        grid: '禄头鬼（赤口煞）',
        verdict: nianGan + '人禄位' + luZhi + '上见' + qiSha + '为赤口煞——主口舌刑责',
        quote: '有禄头鬼为赤口煞甲人见庚寅乙人见辛卯之类主口舌刑责',
      };
    }
  }

  // ③进退真禄八组（日柱见他柱；进则平易退则艰难怕重见）
  const dayGz = (ps[2]?.gan ?? '') + (ps[2]?.zhi ?? '');
  for (const [day, see] of JINTUI_LG2) {
    if (dayGz === day && ps.some((q, i) => i !== 2 && q.gan + q.zhi === see)) {
      return {
        grid: '进退真禄',
        verdict: day + '日见' + see + '——进则平易退则艰难更带福神可作贵命怕重见',
        quote: '有进退眞禄戊辰见丁巳戊午见丁巳丙辰见癸巳丙午见癸巳癸亥见甲子癸丑见甲子壬戌见癸亥壬子见癸亥进则平易退则艰难更带福神可作贵命怕重见',
      };
    }
  }

  // ④真禄（五虎遁至禄支之干）
  const off = ZHI_OFF_LG2[luZhi];
  const base = GAN10_LG2.indexOf(WUHUDUN_LG2[nianGan] ?? '');
  if (off !== undefined && base >= 0) {
    const zlg = GAN10_LG2[(base + off) % 10];
    if (nonYear.some((p) => p.zhi === luZhi && p.gan === zlg)) {
      return {
        grid: '真禄',
        verdict: nianGan + '人见' + zlg + luZhi + '——眞禄皆为贵格（五虎遁至禄位得' + zlg + '）',
        quote: '有眞禄甲人见丙或己乙人见己或午之类皆为贵格有名位禄甲人见丙寅之类',
      };
    }
  }

  // ⑤生成禄（年干本位得禄：甲人得甲寅——干支同气坐禄位）
  if (nonYear.some((p) => p.gan === nianGan && p.zhi === luZhi)) {
    return {
      grid: '生成禄',
      verdict: nianGan + '人得' + nianGan + luZhi + '——生成禄（禄干与年干同气坐禄位）',
      quote: '有生成禄甲乙人得甲寅乙卯之类',
    };
  }

  // ⑥库禄（禄之聚）：语料前提「甲乙亥多而得未乃禄厚丰足」
  // 诚实简化：本气长生支（甲乙亥/丙丁寅/戊己寅/庚辛巳/壬癸申）
  // 柱见≥2 且库支在 → 禄厚丰足（不放宽为单见）
  const ku = KU_LU_LG2[nianGan];
  const benQi: Record<string, string> = {
    甲: '亥', 乙: '亥', 丙: '寅', 丁: '寅', 戊: '寅',
    己: '寅', 庚: '巳', 辛: '巳', 壬: '申', 癸: '申',
  };
  const bq = benQi[nianGan];
  if (ku && bq && zhiList.filter((z) => z === bq).length >= 2 && zhiList.includes(ku)) {
    return {
      grid: '库禄',
      verdict: '库者禄之聚——' + nianGan + '（' + bq + '多）得' + ku + '乃禄厚丰足之人',
      quote: '又曰库者禄之聚如甲乙在未丙丁在戌戊己壬癸在辰庚辛在丑如甲乙亥多而得未乃禄厚丰足之人',
    };
  }

  return null;
}
