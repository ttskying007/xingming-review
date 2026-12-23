/**
 * B1909 富贵高低五等第（《三命通会》喜忌篇总论，语料 flat 361733~362250 语块）
 *
 * 语证原文（「贵有等降明轻重，富有高低分厚薄」双句总纲+五条细目）：
 * 【察格局体制如势意猛烈主本雄健贵气互换往来凶煞辅佐得所不致气满无去就第一义也
 *  二用神至切至清无破无坏格局斤两相等而顺三福神有情化象得体
 *  四本等财官有用运遇扶持不絶
 *  五所喜之物时上与运中扶持所恶之物时上与运中制驭凶处兼有徳神吉处每有焕发
 *  一大富不在财神之轻重大概亦有贵气俱全者不过防气厚气壮但中间欠清纯之象
 *  二精神有助闲神颇多日主有倚印食财神三者至切
 *  三禄马扶身日主受气胞胎絶处财宫有用或遇生气但流逺聚象之气不广
 *  四库财有拱或露则要气厚得冲得刑财印食神三位一位有用日辰但拘切自专贵气散漫详之各有高下明矣
 *  五带刑尅或尅我之物系财星生旺之气或财神禄马贵人之气】
 *
 * 语义重组（原文五条以「一…二…三…四…五…」行文，但按文义：
 *  「第一义也」领起 ①格局体制 ②用神至清+格局斤两+三福神+化象 ③本等财官
 *  富贵高低线：①大富贵气俱全欠清纯 ②精神有助闲神多 ③禄马扶身聚象不广
 *  ④库财拱露要气厚 ⑤带刑克系财星生旺/财神禄马贵人之气）
 *
 * 实装口径（诚实化：原文无硬性数量判据，取可判结构条件简化）：
 *  - 第一义（格局成势）：四柱三合/六合成局或贵气天干互换（互为贵星）→ 上等
 *  - 第二义（用神至清）：用神（正官/正财/食神）明透一位无破（无克我之干混杂）→ 上等
 *  - 第三义（本等财官）：财官俱有且日主通根有气（同五行支）→ 中上
 *  - 富格①：财星旺相而贵气欠清纯（柱中杂煞无制）→ 大富中贵
 *  - 富格③：禄马扶身（日禄/驿马在柱）而聚象不广（五行偏一二）→ 中富
 */
import { CLASH_MAP } from '../constants.ts';

const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
  己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const GAN_LU: Readonly<Record<string, string>> = {
  甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳',
  己: '午', 庚: '申', 辛: '酉', 壬: '亥', 癸: '子',
};

/** 驿马（年支或日支三合局冲位）简表：申子辰马在寅、寅午戌马在申、巳酉丑马在亥、亥卯未马在巳 */
const SANHE_MA: Readonly<Record<string, string>> = {
  子: '寅', 辰: '寅', 申: '寅',
  寅: '申', 午: '申', 戌: '申',
  巳: '亥', 酉: '亥', 丑: '亥',
  亥: '巳', 卯: '巳', 未: '巳',
};

const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const TIANGAN_IDX = (g: string) => TIANGAN.indexOf(g);

function shiShenOf(other: string, dayGan: string): string {
  const wo = GAN_WUXING[dayGan];
  const ta = GAN_WUXING[other];
  const sameYY = TIANGAN_IDX(other) % 2 === TIANGAN_IDX(dayGan) % 2;
  const KE: Readonly<Record<string, string>> = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  if (ta === wo) return sameYY ? '比肩' : '劫财';
  if (KE[ta] === wo) return sameYY ? '七杀' : '正官';
  if (KE[wo] === ta) return sameYY ? '偏财' : '正财';
  return sameYY ? '食神' : '伤官';
}

export interface DengDiHit {
  /** 等第：一…五（原文细目编号） */
  rank: string;
  /** 富/贵线别 */
  track: '贵' | '富';
  verdict: string;
  quote: string;
}

export interface DengDiReport {
  hits: DengDiHit[];
  summary: string | null;
}

const QUOTE_TOTAL = '贵有等降明轻重，富有高低分厚薄';

/**
 * 五等第评估：命中即登记（不评总分——原文「详之各有高下明矣」为定性框架）。
 * @param pillars 四柱 [{gan,zhi}]
 * @param dayGan 日干
 */
export function assessDengDi(
  pillars: Array<{ gan: string; zhi: string }>,
  dayGan: string,
): DengDiReport {
  const empty: DengDiReport = { hits: [], summary: null };
  if (pillars.length < 4 || !GAN_WUXING[dayGan]) return empty;

  const gans = pillars.map((p) => p.gan);
  const zhis = pillars.map((p) => p.zhi);
  const hits: DengDiHit[] = [];

  // ── 贵线第一义：格局成势（三合局/六合成局或天干贵气互换）──
  // 三合局：四柱支含三合局三字（简表：任一支组）
  const sanheSets: Array<[string, string, string]> = [
    ['申', '子', '辰'], ['寅', '午', '戌'], ['巳', '酉', '丑'], ['亥', '卯', '未'],
  ];
  const hasSanhe = sanheSets.some((set) => set.every((z) => zhis.includes(z)));
  // 天干贵气互换：官星与财星同透且相生（财生官）
  const guanGans = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === '正官');
  const pianCaiGans = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === '偏财');
  const qi互换 = guanGans.length > 0 && pianCaiGans.length > 0;
  if (hasSanhe || qi互换) {
    hits.push({
      rank: '第一义',
      track: '贵',
      verdict: hasSanhe
        ? '格局体制如势意猛烈主本雄健——四柱三合成局，贵气互换往来，凶煞辅佐得所，不致气满无去就，上等贵格'
        : '格局体制——财官互换往来（财生官），主本雄健贵气有去就，上等贵格',
      quote: QUOTE_TOTAL,
    });
  }

  // ── 贵线第二义：用神至切至清无破无坏 ──
  // 用神（正官或正财或食神）明透一位，柱中无七杀混杂（用神至清）
  const yongCandidates = ['正官', '正财', '食神'] as const;
  for (const yongName of yongCandidates) {
    const yongGans = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === yongName);
    if (yongGans.length === 1) {
      const shaGans = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === '七杀');
      const jieGans = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === '劫财');
      // 无破：无七杀混杂（官用）/无劫财争财（财用）
      const broken = yongName === '正官' ? shaGans.length > 0 : yongName === '正财' ? jieGans.length > 0 : false;
      if (!broken) {
        hits.push({
          rank: '第二义',
          track: '贵',
          verdict: `用神${yongName}至切至清一位明透无破无坏（${yongName === '正官' ? '无七杀混杂' : yongName === '正财' ? '无劫财争妬' : '食神纯粹'}），格局斤两相等而顺`,
          quote: QUOTE_TOTAL,
        });
        break;
      }
    }
  }

  // ── 贵线第三义：本等财官有用，运遇扶持不绝 ──
  // 财官俱透（正财或偏财+正官）且日主通根（四支含日主五行同气支）
  const wo = GAN_WUXING[dayGan];
  const caiGans = gans.filter((g) => g !== dayGan && (shiShenOf(g, dayGan) === '正财' || shiShenOf(g, dayGan) === '偏财'));
  const TONGGEN: Readonly<Record<string, string[]>> = {
    木: ['寅', '卯', '亥', '未'], 火: ['巳', '午', '寅', '戌'],
    土: ['午', '巳', '寅', '戌'], 金: ['申', '酉', '巳', '丑'],
    水: ['亥', '子', '申', '辰'],
  };
  const hasTonggen = (TONGGEN[wo] || []).some((z) => zhis.includes(z));
  if (caiGans.length > 0 && guanGans.length > 0 && hasTonggen) {
    hits.push({
      rank: '第三义',
      track: '贵',
      verdict: '本等财官有用（财官同透），日主通根有气，运遇扶持不绝——中等偏上贵格',
      quote: QUOTE_TOTAL,
    });
  }

  // ── 富线①：大富不在财神之轻重——贵气俱全而欠清纯（杂煞无制/闲神多）──
  const shaCount = gans.filter((g) => g !== dayGan && shiShenOf(g, dayGan) === '七杀').length;
  const hasQiSha = shaCount >= 1;
  const hasCai = caiGans.length > 0;
  if (hasCai && (hasQiSha || qi互换) && !(caiGans.length > 0 && guanGans.length > 0 && hasTonggen)) {
    hits.push({
      rank: '富一',
      track: '富',
      verdict: '大富不在财神之轻重——柱中财星旺相兼贵气（官煞）俱全，但中间欠清纯之象（煞混闲神多）——大富中贵之造',
      quote: QUOTE_TOTAL,
    });
  }

  // ── 富线③：禄马扶身而聚象不广 ──
  // 日禄或驿马在四柱支，且日主受气胞胎绝处（日主五行仅一处通根=聚象不广）
  const lu = GAN_LU[dayGan];
  const maByDay = SANHE_MA[zhis[2]] || SANHE_MA[zhis[0]];
  const hasLuMa = (lu && zhis.includes(lu)) || (maByDay && zhis.includes(maByDay));
  const tonggenCount = (TONGGEN[wo] || []).filter((z) => zhis.includes(z)).length;
  if (hasLuMa && hasCai && tonggenCount <= 1) {
    hits.push({
      rank: '富三',
      track: '富',
      verdict: '禄马扶身（' + [
        lu && zhis.includes(lu) ? `日禄${lu}在柱` : null,
        maByDay && zhis.includes(maByDay) ? `驿马${maByDay}在柱` : null,
      ].filter(Boolean).join('，') + `）而日主通根仅${tonggenCount}处——聚象之气不广，财宫有用或遇生气，中富之造`,
      quote: QUOTE_TOTAL,
    });
  }

  if (hits.length === 0) return empty;
  const summary = hits.some((h) => h.track === '贵')
    ? '贵有等降：格局体制/用神至清/本等财官有命中，详之各有高下'
    : '富有高低：财神轻重之外兼看贵气清纯，详之各有厚薄';
  return { hits, summary };
}
