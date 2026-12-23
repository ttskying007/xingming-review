/**
 * B1661 四言独步（神峰通考 L1734 起）六则命局级结构化（仅强判据句）
 *
 * 1. 干支同损财妻（L1735）：日柱专禄（干支同气八柱）→ negative 财妻域。
 * 2. 月令建禄见财官（L1735）：月支=日干临官禄 → 无干财官 negative 祖业 / 有干财官 positive。
 * 3. 先印后财辱/先财后印福（L1736）：年月时干序列印先财后 → negative；财先印后 → positive。
 * 4. 时上偏财怕兄弟（L1736）：时干偏财+年/月干比劫 → negative 兄弟夺财。
 * 5. 天元一气地物同（L1737）：四干同字且四支同字 → positive 位列三公。
 * 6. 官杀重逢制杀有功（L1736）：干官+杀≥2 合计+干印/食现 → positive 制杀。
 *
 * 登记集：辰戌丑未人元三用透旺为真（人元用事两读）；寅申巳亥四生局用物身强遇之发福
 * （B1657 四生全三公重叠）；子午卯酉四败男兴衰女孤独（极端断语登记不评）；财官临库不冲不发
 * （冲库两读，B1659 同登记）；拱禄拱贵填实则凶（拱格两读）；金神带杀系列（金神格待后续批）；
 * 甲寅重寅/天干二丙等特例复合句；伤官用财子息句（与 B1605 伤官食论域重叠登记）。
 */
import { getTenGod } from './bazi_engine';
import type { BaziChart } from './bazi_engine';

export interface SiyanRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface SiyanDubuResult {
  ruleBasis: string;
  genderScoped: boolean;
  rules: SiyanRule[];
  coverageNote: string;
}

const GAN_TO_ELEMENT: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

// 专禄八柱：干支同气（干与支同）
const ZHUANLU_PAIRS = new Set([
  '甲寅', '乙卯', '丙午', '丁巳', '戊午', '己巳', '庚申', '辛酉', '壬子', '癸亥',
]);

// 干临官禄位（B1659 同源口径）
const LIN_GUAN: Record<string, string> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

export function assessSiyanDubu(chart: BaziChart): SiyanDubuResult {
  const dayGan = chart.day.gan;
  const gans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const godOf = (g: string) => getTenGod(dayGan, g);
  const gods = gans.map(godOf);
  const countGod = (names: string[]) => gods.filter((x) => x && names.includes(x)).length;
  const rules: SiyanRule[] = [];

  // 1. 干支同损财妻（专禄日柱）
  {
    const pair = `${dayGan}${chart.day.zhi}`;
    const hit = ZHUANLU_PAIRS.has(pair);
    rules.push({
      id: '干支同损财妻',
      hit,
      verdict: hit ? '干与支同（专禄），损财伤妻（negative）' : '不构成',
      reason: hit ? `日柱${pair}干支同气` : `日柱${pair}非专禄八柱`,
      citation: 'L1735',
    });
  }

  // 2. 月令建禄见财官（双分支）
  {
    const jianLu = chart.month.zhi === LIN_GUAN[dayGan];
    const caiGuan = countGod(['正财', '偏财', '正官', '七杀']) >= 1;
    if (jianLu) {
      rules.push({
        id: '月令建禄见财官',
        hit: true,
        verdict: caiGuan
          ? '月令建禄一见财官，自然成福（positive）'
          : '月令建禄多无祖屋（negative 祖业域）',
        reason: `月支${chart.month.zhi}=日干禄位；干财官现=${caiGuan}`,
        citation: 'L1735',
      });
    } else {
      rules.push({
        id: '月令建禄见财官',
        hit: false,
        verdict: '不构成',
        reason: `月支${chart.month.zhi}≠日干禄位${LIN_GUAN[dayGan]}（建禄格归 geju 主干，此处仅四言结构分支）`,
        citation: 'L1735',
      });
    }
  }

  // 3. 先印后财辱/先财后印福（年月时干序列）
  {
    const yinIdx = gods.findIndex((g) => g === '正印' || g === '偏印');
    const caiIdx = gods.findIndex((g) => g === '正财' || g === '偏财');
    if (yinIdx >= 0 && caiIdx >= 0 && yinIdx !== caiIdx) {
      const yinFirst = yinIdx < caiIdx;
      rules.push({
        id: '印财先后',
        hit: true,
        verdict: yinFirst ? '先印后财，自成其辱（negative）' : '先财后印，反成其福（positive）',
        reason: `干序列印@${yinIdx} 财@${caiIdx}（年月时序）`,
        citation: 'L1736',
      });
    } else {
      rules.push({
        id: '印财先后',
        hit: false,
        verdict: '不构成',
        reason: '天干印财不同时两现（藏干财印不计「先后」柱位口径）',
        citation: 'L1736',
      });
    }
  }

  // 4. 时上偏财怕兄弟
  {
    const shiPianCai = godOf(chart.hour.gan) === '偏财';
    const biJie = countGod(['比肩', '劫财']);
    const hit = shiPianCai && biJie >= 1;
    rules.push({
      id: '时上偏财怕兄弟',
      hit,
      verdict: hit ? '时上偏财怕逢兄弟，比肩夺福（negative）' : '不构成',
      reason: hit
        ? `时干偏财+年/月干比劫${biJie}位`
        : shiPianCai ? '时干偏财但无比劫透干' : '时干非偏财',
      citation: 'L1736',
    });
  }

  // 5. 天元一气地物同
  {
    const fourGans = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
    const fourZhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    const hit = fourGans.every((g) => g === fourGans[0]) && fourZhis.every((z) => z === fourZhis[0]);
    rules.push({
      id: '天元一气地物同',
      hit,
      verdict: hit ? '天元一气地物相同，位列三公（positive）' : '不构成',
      reason: hit
        ? `四柱同为${fourGans[0]}${fourZhis[0]}`
        : '四干或四支不同字（纯一气格归 geju 主干）',
      citation: 'L1737',
    });
  }

  // 6. 官杀重逢制杀有功
  {
    const guanSha = countGod(['正官', '七杀']);
    const zhiSha = countGod(['食神', '伤官']);
    const hit = guanSha >= 2 && zhiSha >= 1;
    rules.push({
      id: '官杀重逢制杀有功',
      hit,
      verdict: hit ? '官杀重逢制杀有功（positive）' : '不构成',
      reason: hit
        ? `干官杀${guanSha}位+食伤制神${zhiSha}位`
        : `官杀须≥2（现${guanSha}）或食伤制神不现（${zhiSha}）`,
      citation: 'L1736',
    });
  }

  return {
    ruleBasis: '神峰通考·四言独步',
    genderScoped: false,
    rules,
    coverageNote:
      '辰戌丑未人元用事两读；寅申巳亥四生局（B1657 重叠）；子午卯酉四败极端断语不评；财官临库冲发两读（B1659 同登记）；拱禄拱贵填实两读；金神带杀系列待后续批；甲寅重寅/二丙全寅等特例复合句；伤官用财子息句（B1605 重叠）。',
  };
}
